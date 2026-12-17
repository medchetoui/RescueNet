import io
import pytest
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.management.commands.seed_demo import ensure_reference_data
from apps.accounts.models import Role, User, Zone
from apps.teams.models import RescueTeam


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def ref_data(db):
    roles, inc_types = ensure_reference_data()
    zone_anfa = Zone.objects.create(code="ANFA", name="Casablanca-Anfa", city="Casablanca")
    zone_maarif = Zone.objects.create(code="MAARIF", name="Maârif", city="Casablanca")
    team1 = RescueTeam.objects.create(
        code="T1", name="Équipe Test 1", zone=zone_anfa, internal_status=RescueTeam.STATUS_AVAILABLE
    )
    team2 = RescueTeam.objects.create(
        code="T2", name="Équipe Test 2", zone=zone_anfa, internal_status=RescueTeam.STATUS_AVAILABLE
    )
    return {
        "roles": roles,
        "inc_types": inc_types,
        "zone_anfa": zone_anfa,
        "zone_maarif": zone_maarif,
        "team1": team1,
        "team2": team2,
    }


@pytest.fixture
def demo_users(ref_data):
    roles = ref_data["roles"]
    pw = "StrongTestPass123!"
    citizen1 = User.objects.create_user(
        email="c1@test.ma", password=pw, display_name="Citoyen 1", role=roles[Role.CITIZEN]
    )
    citizen2 = User.objects.create_user(
        email="c2@test.ma", password=pw, display_name="Citoyen 2", role=roles[Role.CITIZEN]
    )
    coord1 = User.objects.create_user(
        email="coord1@test.ma",
        password=pw,
        display_name="Coord 1",
        role=roles[Role.COORDINATOR],
        zone=ref_data["zone_anfa"],
    )
    coord2 = User.objects.create_user(
        email="coord2@test.ma",
        password=pw,
        display_name="Coord 2",
        role=roles[Role.COORDINATOR],
        zone=ref_data["zone_anfa"],
    )
    team_u1 = User.objects.create_user(
        email="team1@test.ma",
        password=pw,
        display_name="Équipe 1",
        role=roles[Role.TEAM_MEMBER],
        zone=ref_data["zone_anfa"],
        team=ref_data["team1"],
    )
    team_u2 = User.objects.create_user(
        email="team2@test.ma",
        password=pw,
        display_name="Équipe 2",
        role=roles[Role.TEAM_MEMBER],
        zone=ref_data["zone_anfa"],
        team=ref_data["team2"],
    )
    admin_u = User.objects.create_superuser(email="admin@test.ma", password=pw)
    return {
        "password": pw,
        "citizen1": citizen1,
        "citizen2": citizen2,
        "coord1": coord1,
        "coord2": coord2,
        "team1": team_u1,
        "team2": team_u2,
        "admin": admin_u,
    }


def make_test_image_bytes(fmt="JPEG", size=(64, 64)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(200, 30, 30))
    img.save(buf, format=fmt)
    return buf.getvalue()
