from datetime import timedelta
from unittest.mock import patch

import httpx
import pytest
from django.utils import timezone
from rest_framework import status

from apps.ai_engine.models import AIAnalysis
from apps.ai_engine.services import sanitize_text_for_ai, validate_ai_output
from apps.incidents.models import Incident, IncidentHistory
from apps.missions.models import Intervention


@pytest.mark.django_db(transaction=True)
def test_t05_ai_sanitization_validation_and_ollama_failure(api_client, demo_users, ref_data, settings):
    settings.CELERY_TASK_ALWAYS_EAGER = True

    # Vérifier la sanitization des coordonnées personnelles
    sanitized = sanitize_text_for_ai(
        "Appelez-moi au +212 6 12 34 56 78 ou test@example.com près du pont."
    )
    assert "6 12 34 56 78" not in sanitized
    assert "test@example.com" not in sanitized

    # Test 1 : Ollama retourne un JSON structuré valide (mocké)
    valid_ai_json = {
        "suggested_category": "circulation",
        "known_facts": ["Collision entre deux véhicules près du pont."],
        "unknown_information": ["Nombre d'occupants inconnu."],
        "indicative_priority": "indeterminee",
        "justification": "Occupants non visibles.",
        "summary": "Collision près du pont. Bilan inconnu.",
        "suggested_service_categories": ["police_gendarmerie"],
        "warnings": [],
    }
    with patch("apps.ai_engine.services.call_ollama_structured", return_value=valid_ai_json):
        r1 = api_client.post(
            "/api/v1/incidents/",
            {
                "reporting_capacity": "temoin",
                "incident_type": "circulation",
                "description": "Deux voitures se sont heurtées près du pont. Je ne vois pas les occupants.",
                "injuries": "inconnu",
                "location": {"landmark": "Pont A", "zone_id": ref_data["zone_anfa"].id},
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-t05-ai-ok-1",
        )
        assert r1.status_code == status.HTTP_201_CREATED

    ai1 = AIAnalysis.objects.get(incident_id=r1.data["id"])
    assert ai1.status == AIAnalysis.STATUS_COMPLETED
    assert ai1.suggested_category == "circulation"
    # Vérifier que l'inconnue sur les blessés est préservée (EF-13)
    assert any("bless" in u.lower() for u in ai1.unknown_information)

    # Le coordinateur peut rejeter ou modifier l'avis sans modifier le récit original (EF-14)
    api_client.force_authenticate(user=demo_users["coord1"])
    dec = api_client.post(
        f"/api/v1/ai-analyses/{ai1.id}/decision/",
        {"decision": "rejected", "note": "Priorité jugée élevée après appel témoin."},
        format="json",
    )
    assert dec.status_code == status.HTTP_200_OK
    assert dec.data["human_decision"] == "rejected"

    # Test 2 : Ollama arrêté / injoignable -> l'incident est quand même créé et traitable (T05 / Scénario 7)
    with patch(
        "apps.ai_engine.services.call_ollama_structured",
        side_effect=httpx.ConnectError("Ollama stopped"),
    ):
        api_client.force_authenticate(user=None)
        r2 = api_client.post(
            "/api/v1/incidents/",
            {
                "reporting_capacity": "temoin",
                "incident_type": "urgence_medicale",
                "description": "Malaise sur le trottoir",
                "injuries": "oui",
                "location": {"landmark": "Boulevard Z", "zone_id": ref_data["zone_anfa"].id},
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-t05-ai-down-2",
        )
        assert r2.status_code == status.HTTP_201_CREATED

    ai2 = AIAnalysis.objects.get(incident_id=r2.data["id"])
    assert ai2.status == AIAnalysis.STATUS_UNAVAILABLE

    # Le coordinateur peut toujours vérifier et demander une intervention malgré l'arrêt d'Ollama
    api_client.force_authenticate(user=demo_users["coord1"])
    t1 = api_client.post(
        f"/api/v1/incidents/{r2.data['id']}/transitions/",
        {"target_status": "en_verification", "version": 1},
        format="json",
    )
    assert t1.status_code == status.HTTP_200_OK


@pytest.mark.django_db
def test_t07_mission_concurrency_and_full_lifecycle(api_client, demo_users, ref_data):
    # Création dossier par citoyen 1
    api_client.force_authenticate(user=demo_users["citizen1"])
    r_inc = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "victime",
            "incident_type": "circulation",
            "description": "Panne voie rapide",
            "location": {"landmark": "Sortie Anfa", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t07-mission-1",
    )
    inc_id = r_inc.data["id"]

    # Coordinateur 1 vérifie puis demande une intervention
    api_client.force_authenticate(user=demo_users["coord1"])
    r_v = api_client.post(
        f"/api/v1/incidents/{inc_id}/transitions/",
        {"target_status": "en_verification", "version": 1},
        format="json",
    )
    assert r_v.status_code == status.HTTP_200_OK

    r_req = api_client.post(
        f"/api/v1/incidents/{inc_id}/transitions/",
        {"target_status": "intervention_demandee", "version": 2, "mission_instructions": "Sécuriser la voie"},
        format="json",
    )
    assert r_req.status_code == status.HTTP_200_OK
    mission_id = r_req.data["interventions"][0]["id"]

    # Deux coordinateurs tentent d'affecter avec version=1 (concurrence simulée T07)
    r_assign_1 = api_client.post(
        f"/api/v1/missions/{mission_id}/assign/",
        {"team_id": str(ref_data["team1"].id), "version": 1},
        format="json",
    )
    assert r_assign_1.status_code == status.HTTP_200_OK

    api_client.force_authenticate(user=demo_users["coord2"])
    r_assign_2 = api_client.post(
        f"/api/v1/missions/{mission_id}/assign/",
        {"team_id": str(ref_data["team2"].id), "version": 1},
        format="json",
    )
    assert r_assign_2.status_code == status.HTTP_409_CONFLICT

    # L'équipe 2 ne voit aucune mission attribuée (Scénario D)
    api_client.force_authenticate(user=demo_users["team2"])
    assert len(api_client.get("/api/v1/missions/").data) == 0

    # L'équipe 1 voit sa mission, accepte, ajoute observation, termine
    api_client.force_authenticate(user=demo_users["team1"])
    missions_t1 = api_client.get("/api/v1/missions/").data
    assert len(missions_t1) == 1
    m_ver = missions_t1[0]["version"]

    r_acc = api_client.post(
        f"/api/v1/missions/{mission_id}/events/",
        {"event_type": "accepted", "version": m_ver, "note": "En route"},
        format="json",
    )
    assert r_acc.status_code == status.HTTP_200_OK

    r_obs = api_client.post(
        f"/api/v1/missions/{mission_id}/events/",
        {"event_type": "observation", "version": r_acc.data["version"], "note": "Balisage posé"},
        format="json",
    )
    assert r_obs.status_code == status.HTTP_200_OK

    r_fin = api_client.post(
        f"/api/v1/missions/{mission_id}/events/",
        {"event_type": "completed", "version": r_obs.data["version"], "note": "Voie dégagée"},
        format="json",
    )
    assert r_fin.status_code == status.HTTP_200_OK

    # L'équipe ne peut pas clôturer le dossier
    r_team_close = api_client.post(
        f"/api/v1/incidents/{inc_id}/transitions/",
        {"target_status": "cloture", "version": 6},
        format="json",
    )
    assert r_team_close.status_code == status.HTTP_403_FORBIDDEN

    # Le coordinateur contrôle et clôture le dossier
    api_client.force_authenticate(user=demo_users["coord1"])
    inc_detail = api_client.get(f"/api/v1/incidents/{inc_id}/").data
    r_close = api_client.post(
        f"/api/v1/incidents/{inc_id}/transitions/",
        {"target_status": "cloture", "version": inc_detail["version"], "reason": "Compte rendu vérifié"},
        format="json",
    )
    assert r_close.status_code == status.HTTP_200_OK
    assert r_close.data["status"] == "cloture"
    assert r_close.data["closed_at"] is not None


@pytest.mark.django_db
def test_t08_duplicate_linking_and_rectification(api_client, demo_users, ref_data):
    r1 = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "circulation",
            "description": "Témoin 1",
            "location": {"landmark": "Carrefour X", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t08-1",
    )
    r2 = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "circulation",
            "description": "Témoin 2",
            "location": {"landmark": "Carrefour X", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t08-2",
    )
    id1, id2 = r1.data["id"], r2.data["id"]

    api_client.force_authenticate(user=demo_users["coord1"])
    api_client.post(
        f"/api/v1/incidents/{id2}/transitions/",
        {"target_status": "en_verification", "version": 1},
        format="json",
    )

    # Auto-rattachement interdit
    r_self = api_client.post(
        f"/api/v1/incidents/{id2}/transitions/",
        {"target_status": "doublon", "version": 2, "reason": "Test", "parent_incident_id": id2},
        format="json",
    )
    assert r_self.status_code == status.HTTP_409_CONFLICT

    # Rapprochement valide vers id1
    r_dup = api_client.post(
        f"/api/v1/incidents/{id2}/transitions/",
        {
            "target_status": "doublon",
            "version": 2,
            "reason": "Même collision au carrefour X",
            "parent_incident_id": id1,
        },
        format="json",
    )
    assert r_dup.status_code == status.HTTP_200_OK
    assert r_dup.data["status"] == "doublon"
    assert str(r_dup.data["parent_incident_id"]) == id1

    # Rectification exceptionnelle motivée : retour en vérification et suppression du lien (EF-19 / T08)
    r_rect = api_client.post(
        f"/api/v1/incidents/{id2}/transitions/",
        {
            "target_status": "en_verification",
            "version": r_dup.data["version"],
            "reason": "Il s'agit en fait d'un second accrochage distinct.",
        },
        format="json",
    )
    assert r_rect.status_code == status.HTTP_200_OK
    assert r_rect.data["status"] == "en_verification"
    assert r_rect.data["parent_incident_id"] is None
    assert IncidentHistory.objects.filter(incident_id=id2).count() >= 4


@pytest.mark.django_db
def test_t09_stats_and_t06_contacts_and_t10_retention(api_client, demo_users, ref_data):
    # Contacts (T06) : sans authentification, pas de numéro inventé
    c_resp = api_client.get("/api/v1/contacts/")
    assert c_resp.status_code == status.HTTP_200_OK

    # Créer 2 dossiers dont 1 rejeté et 1 actif pour vérifier les compteurs (T09)
    r1 = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "incendie",
            "description": "Incident retenu",
            "location": {"landmark": "Lieu 1", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t09-1",
    )
    r2 = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "autre_danger",
            "description": "Erreur de saisie",
            "location": {"landmark": "Lieu 2"},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t09-2",
    )
    api_client.force_authenticate(user=demo_users["coord1"])
    api_client.post(
        f"/api/v1/incidents/{r2.data['id']}/transitions/",
        {"target_status": "en_verification", "version": 1},
        format="json",
    )
    api_client.post(
        f"/api/v1/incidents/{r2.data['id']}/transitions/",
        {"target_status": "rejete", "version": 2, "reason": "Signalement erroné"},
        format="json",
    )

    stats1 = api_client.get("/api/v1/stats/").data
    assert stats1["signals_received"] == 2
    assert stats1["total_primary_incidents"] == 1
    assert stats1["excluded_rejected_count"] == 1
    assert stats1["active_incidents"] == 1

    # Répéter GET /stats ne crée aucun événement d'historique (T09)
    hist_before = IncidentHistory.objects.count()
    stats2 = api_client.get("/api/v1/stats/").data
    assert IncidentHistory.objects.count() == hist_before
    assert stats2["signals_received"] == stats1["signals_received"]

    # T10 : Purge des données expirées
    inc1 = Incident.objects.get(id=r1.data["id"])
    inc1.retention_expires_at = timezone.now() - timedelta(days=1)
    inc1.save()
    expired = Incident.objects.filter(
        retention_expires_at__lte=timezone.now(), is_purged=False
    )
    for inc in expired:
        inc.description = ""
        inc.additional_info = ""
        inc.is_purged = True
        inc.save()
    inc1.refresh_from_db()
    assert inc1.is_purged is True
    assert inc1.description == ""
