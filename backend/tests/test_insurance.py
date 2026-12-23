import pytest

from apps.accounts.models import Role, User
from apps.insurance.models import InsuranceClaim

URL = "/api/v1/insurance/claims/"


@pytest.fixture
def insurers(ref_data):
    role = ref_data["roles"][Role.INSURER]
    return [
        User.objects.create_user(email=f"assur{i}@test.ma", password="StrongTestPass123!", role=role)
        for i in (1, 2)
    ]


def create_incident(api_client, ref_data, incident_type="circulation"):
    api_client.force_authenticate(user=None)
    response = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": incident_type,
            "description": "Collision de test.",
            "location": {"landmark": "Pont A", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY=f"idem-insurance-{incident_type}",
    )
    assert response.status_code == 201
    return response.data["id"]


def transfer(api_client, user, incident_id, insurer_email="assur1@test.ma"):
    api_client.force_authenticate(user=user)
    return api_client.post(
        URL,
        {"incident": incident_id, "company_name": "Assurance Démo", "insurer_email": insurer_email},
        format="json",
    )


@pytest.mark.django_db
def test_full_claim_lifecycle(api_client, demo_users, ref_data, insurers):
    incident_id = create_incident(api_client, ref_data)
    created = transfer(api_client, demo_users["coord1"], incident_id)
    assert created.status_code == 201
    assert created.data["status"] == "pending"
    assert transfer(api_client, demo_users["coord1"], incident_id).status_code == 409

    detail = f"{URL}{created.data['id']}/"
    api_client.force_authenticate(user=insurers[0])
    # Pas de constatateur ou étape sautée : refusé
    assert api_client.patch(detail, {"status": "dispatched"}, format="json").status_code == 400
    assert api_client.patch(detail, {"status": "closed"}, format="json").status_code == 400

    first = api_client.patch(
        detail, {"constatateur_name": "M. Test", "status": "dispatched"}, format="json"
    )
    assert first.status_code == 200
    assert api_client.patch(detail, {"status": "constat_done", "notes": "Réf. 1"}, format="json").status_code == 200
    assert api_client.patch(detail, {"status": "closed"}, format="json").status_code == 200
    assert api_client.patch(detail, {"notes": "trop tard"}, format="json").status_code == 400
    assert InsuranceClaim.objects.get().status == "closed"


@pytest.mark.django_db
def test_claim_privacy_and_permissions(api_client, demo_users, ref_data, insurers):
    incident_id = create_incident(api_client, ref_data)
    created = transfer(api_client, demo_users["coord1"], incident_id)
    detail = f"{URL}{created.data['id']}/"

    api_client.force_authenticate(user=insurers[0])
    assert api_client.get(URL).data["count"] == 1

    api_client.force_authenticate(user=insurers[1])
    assert api_client.get(URL).data["count"] == 0
    assert api_client.patch(detail, {"notes": "intrusion"}, format="json").status_code == 404

    api_client.force_authenticate(user=demo_users["citizen1"])
    assert api_client.get(URL).status_code == 403
    assert api_client.patch(detail, {"notes": "intrusion"}, format="json").status_code == 403
    assert transfer(api_client, insurers[0], incident_id).status_code == 403


@pytest.mark.django_db
def test_only_road_accidents_can_be_transferred(api_client, demo_users, ref_data, insurers):
    incident_id = create_incident(api_client, ref_data, incident_type="incendie")
    assert transfer(api_client, demo_users["coord1"], incident_id).status_code == 400


@pytest.mark.django_db
def test_citizen_insurance_choice_is_stored(api_client, demo_users, ref_data):
    for incident_type, expected in (("circulation", True), ("incendie", False)):
        api_client.force_authenticate(user=None)
        response = api_client.post(
            "/api/v1/incidents/",
            {
                "reporting_capacity": "victime",
                "incident_type": incident_type,
                "location": {"landmark": "Pont A", "zone_id": ref_data["zone_anfa"].id},
                "needs_insurance": True,
                "insurance_company": "Assurance Démo",
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY=f"idem-choice-{incident_type}",
        )
        assert response.status_code == 201
        api_client.force_authenticate(user=demo_users["coord1"])
        detail = api_client.get(f"/api/v1/incidents/{response.data['id']}/").data
        assert detail["needs_insurance"] is expected
        assert detail["insurance_company"] == ("Assurance Démo" if expected else "")
