import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from apps.incidents.models import Incident, IncidentHistory
from tests.conftest import make_test_image_bytes


@pytest.mark.django_db
def test_t01_guest_tracking_and_restricted_view(api_client, ref_data):
    resp = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "circulation",
            "description": "Deux véhicules bloquent la voie",
            "injuries": "inconnu",
            "location": {"latitude": "33.591200", "longitude": "-7.638900", "source": "gps", "is_confirmed": True},
            "tracking_secret": "my-random-guest-proof-123456",
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-guest-0001",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    ref = resp.data["reference"]
    assert resp.data["injuries"] == "inconnu"
    assert resp.data["people_count"] is None

    # Preuve erronée refusée (T01)
    bad = api_client.post(
        "/api/v1/tracking/",
        {"reference": ref, "tracking_secret": "wrong-secret-000000"},
        format="json",
    )
    assert bad.status_code == status.HTTP_403_FORBIDDEN

    # Preuve valide : renvoie uniquement l'état public réduit
    ok = api_client.post(
        "/api/v1/tracking/",
        {"reference": ref, "tracking_secret": "my-random-guest-proof-123456"},
        format="json",
    )
    assert ok.status_code == status.HTTP_200_OK
    assert ok.data["reference"] == ref
    assert "description" not in ok.data
    assert "location" not in ok.data


@pytest.mark.django_db
def test_t02_third_party_no_gps_landmark_appears_unlocated(api_client, demo_users, ref_data):
    resp = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "tiers",
            "incident_type": "inondation",
            "description": "Eau dans la trémie",
            "location": {"landmark": "Trémie Oulmès", "source": "text_only", "is_confirmed": True},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t02-third-party-001",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    inc = Incident.objects.get(id=resp.data["id"])
    assert inc.injuries == Incident.INJURIES_INCONNU
    assert inc.people_count is None

    api_client.force_authenticate(user=demo_users["coord1"])
    unlocated = api_client.get("/api/v1/incidents/?unlocated=true")
    assert unlocated.status_code == status.HTTP_200_OK
    refs = [r["reference"] for r in unlocated.data["results"]]
    assert inc.reference in refs


@pytest.mark.django_db
def test_t04_idempotency_retry_and_conflict(api_client, ref_data):
    payload = {
        "reporting_capacity": "temoin",
        "incident_type": "circulation",
        "description": "Collision carrefour",
        "location": {"landmark": "Carrefour A", "source": "text_only", "is_confirmed": True},
    }
    r1 = api_client.post(
        "/api/v1/incidents/",
        payload,
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t04-stable-key-999",
    )
    assert r1.status_code == status.HTTP_201_CREATED

    # Répétition identique -> 200 OK, même référence, 1 seul dossier et 1 seul historique initial
    r2 = api_client.post(
        "/api/v1/incidents/",
        payload,
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t04-stable-key-999",
    )
    assert r2.status_code == status.HTTP_200_OK
    assert r2.data["id"] == r1.data["id"]
    assert r2.data["reference"] == r1.data["reference"]
    assert Incident.objects.filter(idempotency_key="idem-t04-stable-key-999").count() == 1
    assert IncidentHistory.objects.filter(incident_id=r1.data["id"]).count() == 1

    # Contenu différent avec même clé -> 409 Conflict (Section 5.4)
    diff_payload = {**payload, "description": "Autre texte différent"}
    r3 = api_client.post(
        "/api/v1/incidents/",
        diff_payload,
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t04-stable-key-999",
    )
    assert r3.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
def test_media_upload_validation_reencoding_and_privacy(api_client, demo_users, ref_data, settings, tmp_path):
    settings.PRIVATE_MEDIA_ROOT = tmp_path
    api_client.force_authenticate(user=demo_users["citizen1"])
    r_inc = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "victime",
            "incident_type": "incendie",
            "description": "Fumée garage",
            "location": {"landmark": "Garage Démo", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-media-test-001",
    )
    inc_id = r_inc.data["id"]

    # Fichier non-image -> 415 Unsupported Media Type (Section 6.5)
    bad_file = SimpleUploadedFile("malicious.txt", b"not an image", content_type="text/plain")
    r_bad = api_client.post(
        f"/api/v1/incidents/{inc_id}/media/",
        {"file": bad_file},
        HTTP_UPLOAD_IDEMPOTENCY_KEY="up-bad-1",
    )
    assert r_bad.status_code == status.HTTP_415_UNSUPPORTED_MEDIA_TYPE

    # Image JPEG valide + réessai idempotent
    img_bytes = make_test_image_bytes("JPEG")
    good_file = SimpleUploadedFile("photo.jpg", img_bytes, content_type="image/jpeg")
    r_ok = api_client.post(
        f"/api/v1/incidents/{inc_id}/media/",
        {"file": good_file},
        HTTP_UPLOAD_IDEMPOTENCY_KEY="up-good-1",
    )
    assert r_ok.status_code == status.HTTP_201_CREATED
    media_id = r_ok.data["id"]

    good_file_retry = SimpleUploadedFile("photo.jpg", img_bytes, content_type="image/jpeg")
    r_retry = api_client.post(
        f"/api/v1/incidents/{inc_id}/media/",
        {"file": good_file_retry},
        HTTP_UPLOAD_IDEMPOTENCY_KEY="up-good-1",
    )
    assert r_retry.status_code == status.HTTP_200_OK
    assert r_retry.data["id"] == media_id

    # L'auteur peut télécharger sa photo
    dl_own = api_client.get(f"/api/v1/incidents/{inc_id}/media/{media_id}/file/")
    assert dl_own.status_code == status.HTTP_200_OK

    # Un autre citoyen NE PEUT PAS télécharger la photo (T01 / ENF-02)
    api_client.force_authenticate(user=demo_users["citizen2"])
    dl_other = api_client.get(f"/api/v1/incidents/{inc_id}/media/{media_id}/file/")
    assert dl_other.status_code == status.HTTP_403_FORBIDDEN

    # L'administrateur NE PEUT PAS lire les photos privées (Section 2.2)
    api_client.force_authenticate(user=demo_users["admin"])
    dl_admin = api_client.get(f"/api/v1/incidents/{inc_id}/media/{media_id}/file/")
    assert dl_admin.status_code == status.HTTP_403_FORBIDDEN
