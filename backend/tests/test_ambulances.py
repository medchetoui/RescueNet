import pytest
from rest_framework import status

from apps.incidents.models import Incident
from apps.missions.models import Intervention, MissionEvent
from apps.teams.models import RescueTeam


def create_assigned_mission(api_client, demo_users, ref_data):
    api_client.force_authenticate(user=demo_users["citizen1"])
    incident_response = api_client.post(
        "/api/v1/incidents/",
        {
            "reporting_capacity": "temoin",
            "incident_type": "circulation",
            "description": "Une personne blessée près de la sortie Anfa.",
            "location": {
                "landmark": "Sortie Anfa",
                "zone_id": ref_data["zone_anfa"].id,
            },
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="idem-ambulance-mission",
    )
    assert incident_response.status_code == status.HTTP_201_CREATED
    incident_id = incident_response.data["id"]

    api_client.force_authenticate(user=demo_users["coord1"])
    verification_response = api_client.post(
        f"/api/v1/incidents/{incident_id}/transitions/",
        {"target_status": "en_verification", "version": 1},
        format="json",
    )
    assert verification_response.status_code == status.HTTP_200_OK

    request_response = api_client.post(
        f"/api/v1/incidents/{incident_id}/transitions/",
        {
            "target_status": "intervention_demandee",
            "version": verification_response.data["version"],
            "mission_instructions": "Prendre en charge la personne blessée.",
        },
        format="json",
    )
    assert request_response.status_code == status.HTTP_200_OK
    mission_id = request_response.data["interventions"][0]["id"]

    assignment_response = api_client.post(
        f"/api/v1/missions/{mission_id}/assign/",
        {"team_id": str(ref_data["team1"].id), "version": 1},
        format="json",
    )
    assert assignment_response.status_code == status.HTTP_200_OK
    return mission_id, assignment_response.data


@pytest.mark.django_db
def test_team_list_filters_by_type_and_availability(api_client, demo_users, ref_data):
    ambulance = ref_data["team1"]
    ambulance.team_type = RescueTeam.TEAM_TYPE_AMBULANCE
    ambulance.save(update_fields=["team_type"])

    fire_team = ref_data["team2"]
    fire_team.team_type = RescueTeam.TEAM_TYPE_FIRE
    fire_team.save(update_fields=["team_type"])

    api_client.force_authenticate(user=demo_users["coord1"])
    response = api_client.get(
        "/api/v1/teams/?team_type=ambulance&status=available"
    )

    assert response.status_code == status.HTTP_200_OK
    assert [item["id"] for item in response.data] == [str(ambulance.id)]
    assert response.data[0]["team_type"] == RescueTeam.TEAM_TYPE_AMBULANCE


@pytest.mark.django_db
def test_mission_status_endpoint_records_each_step_and_releases_team(
    api_client, demo_users, ref_data
):
    mission_id, mission = create_assigned_mission(api_client, demo_users, ref_data)
    team = ref_data["team1"]
    team.refresh_from_db()
    assert team.internal_status == RescueTeam.STATUS_BUSY

    api_client.force_authenticate(user=demo_users["team1"])
    steps = [
        Intervention.STATUS_ACCEPTED,
        Intervention.STATUS_EN_ROUTE,
        Intervention.STATUS_ON_SCENE,
        Intervention.STATUS_TRANSPORTING,
        Intervention.STATUS_COMPLETED,
    ]

    for next_status in steps:
        response = api_client.post(
            f"/api/v1/missions/{mission_id}/status/",
            {
                "status": next_status,
                "version": mission["version"],
                "note": f"Étape de démonstration : {next_status}",
            },
            format="json",
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.data["status"] == next_status
        mission = response.data

    assert mission["accepted_at"] is not None
    assert mission["completed_at"] is not None
    assert [event["event_type"] for event in mission["events"]][-5:] == steps
    assert all(event["server_timestamp"] for event in mission["events"][-5:])

    team.refresh_from_db()
    assert team.internal_status == RescueTeam.STATUS_AVAILABLE
    assert Incident.objects.get(id=mission["incident_id"]).status == Incident.STATUS_INTERVENTION_TERMINEE


@pytest.mark.django_db
def test_mission_status_endpoint_rejects_skipped_steps_and_other_teams(
    api_client, demo_users, ref_data
):
    mission_id, mission = create_assigned_mission(api_client, demo_users, ref_data)

    api_client.force_authenticate(user=demo_users["team2"])
    forbidden = api_client.post(
        f"/api/v1/missions/{mission_id}/status/",
        {"status": Intervention.STATUS_ACCEPTED, "version": mission["version"]},
        format="json",
    )
    assert forbidden.status_code == status.HTTP_403_FORBIDDEN

    api_client.force_authenticate(user=demo_users["team1"])
    skipped = api_client.post(
        f"/api/v1/missions/{mission_id}/status/",
        {"status": Intervention.STATUS_ON_SCENE, "version": mission["version"]},
        format="json",
    )
    assert skipped.status_code == status.HTTP_409_CONFLICT
    assert MissionEvent.objects.filter(
        intervention_id=mission_id,
        event_type=Intervention.STATUS_ON_SCENE,
    ).count() == 0
