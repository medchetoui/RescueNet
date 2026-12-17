import pytest
from rest_framework import status

from apps.accounts.models import Role, User


@pytest.mark.django_db
def test_t01_registration_and_cross_citizen_isolation(api_client, demo_users, ref_data):
    # Inscription citoyenne : refuse les champs privilégiés (ENF-03 / EF-01)
    resp_priv = api_client.post(
        "/api/v1/accounts/",
        {
            "email": "attacker@test.ma",
            "password": "StrongPassword123!",
            "password_confirm": "StrongPassword123!",
            "role": "admin",
        },
        format="json",
    )
    assert resp_priv.status_code == status.HTTP_400_BAD_REQUEST

    # Inscription légitime avec normalisation de courriel
    resp_reg = api_client.post(
        "/api/v1/accounts/",
        {
            "email": "  New.User@Test.MA ",
            "password": "StrongPassword123!",
            "password_confirm": "StrongPassword123!",
            "display_name": "Nouvel Utilisateur",
        },
        format="json",
    )
    assert resp_reg.status_code == status.HTTP_201_CREATED
    assert resp_reg.data["email"] == "new.user@test.ma"
    assert resp_reg.data["role"] == Role.CITIZEN

    # Citoyen 1 crée un incident
    api_client.force_authenticate(user=demo_users["citizen1"])
    resp_inc = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "victime",
            "incident_type": "circulation",
            "description": "Accident privé citoyen 1",
            "location": {"landmark": "Rue Test 1", "zone_id": ref_data["zone_anfa"].id},
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-t01-citizen1-001",
    )
    assert resp_inc.status_code == status.HTTP_201_CREATED
    inc_id = resp_inc.data["id"]

    # Citoyen 2 tente d'accéder au dossier de Citoyen 1 -> 403 (T01)
    api_client.force_authenticate(user=demo_users["citizen2"])
    resp_other = api_client.get(f"/api/v1/incidents/{inc_id}/")
    assert resp_other.status_code == status.HTTP_403_FORBIDDEN

    resp_list = api_client.get("/api/v1/incidents/")
    assert resp_list.status_code == status.HTTP_200_OK
    assert resp_list.data["count"] == 0


@pytest.mark.django_db
def test_session_login_revocation_and_suspension(api_client, demo_users):
    login_resp = api_client.post(
        "/api/v1/sessions/",
        {"email": "c1@test.ma", "password": demo_users["password"]},
        format="json",
    )
    assert login_resp.status_code == status.HTTP_200_OK
    access = login_resp.data["access"]
    refresh = login_resp.data["refresh"]

    # Requête authentifiée réussit
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    assert api_client.get("/api/v1/me/").status_code == status.HTTP_200_OK

    # Révocation (déconnexion EF-04)
    logout_resp = api_client.delete(
        "/api/v1/sessions/current/",
        {"refresh": refresh},
        format="json",
    )
    assert logout_resp.status_code == status.HTTP_200_OK

    # Le même jeton doit désormais être rejeté (ENF-01)
    assert api_client.get("/api/v1/me/").status_code == status.HTTP_401_UNAUTHORIZED

    # Suspension immédiate (EF-05)
    login2 = api_client.post(
        "/api/v1/sessions/",
        {"email": "c2@test.ma", "password": demo_users["password"]},
        format="json",
    )
    token2 = login2.data["access"]
    c2 = User.objects.get(email="c2@test.ma")
    c2.is_suspended = True
    c2.save()
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token2}")
    assert api_client.get("/api/v1/me/").status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_profile_update_requires_current_password_for_email_or_pw(api_client, demo_users):
    api_client.force_authenticate(user=demo_users["citizen1"])
    # Changement de nom sans mot de passe actuel -> OK
    r1 = api_client.patch("/api/v1/me/", {"display_name": "Salma Modifiée"}, format="json")
    assert r1.status_code == status.HTTP_200_OK
    assert r1.data["display_name"] == "Salma Modifiée"

    # Changement de courriel sans mot de passe actuel -> 400 (EF-03)
    r2 = api_client.patch("/api/v1/me/", {"email": "newc1@test.ma"}, format="json")
    assert r2.status_code == status.HTTP_400_BAD_REQUEST

    # Avec mot de passe actuel -> OK
    r3 = api_client.patch(
        "/api/v1/me/",
        {"email": "newc1@test.ma", "current_password": demo_users["password"]},
        format="json",
    )
    assert r3.status_code == status.HTTP_200_OK
    assert r3.data["email"] == "newc1@test.ma"
