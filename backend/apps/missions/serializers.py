from rest_framework import serializers
from apps.incidents.serializers import MissionEventBriefSerializer
from apps.missions.models import Intervention, MissionEvent


class MissionSerializer(serializers.ModelSerializer):
    incident_reference = serializers.CharField(source="incident.reference", read_only=True)
    incident_status = serializers.CharField(source="incident.status", read_only=True)
    incident_type_code = serializers.CharField(
        source="incident.effective_incident_type.code", read_only=True
    )
    incident_type_label = serializers.CharField(
        source="incident.effective_incident_type.label", read_only=True
    )
    danger_level = serializers.CharField(source="incident.danger_level", read_only=True)
    danger_level_label = serializers.CharField(
        source="incident.get_danger_level_display", read_only=True
    )
    injuries = serializers.CharField(source="incident.injuries", read_only=True)
    injuries_label = serializers.CharField(
        source="incident.get_injuries_display", read_only=True
    )
    people_count = serializers.IntegerField(source="incident.people_count", read_only=True)
    location_summary = serializers.SerializerMethodField()
    team_name = serializers.CharField(source="team.name", read_only=True, default=None)
    team_code = serializers.CharField(source="team.code", read_only=True, default=None)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    events = MissionEventBriefSerializer(many=True, read_only=True)

    class Meta:
        model = Intervention
        fields = (
            "id",
            "incident_id",
            "incident_reference",
            "incident_status",
            "incident_type_code",
            "incident_type_label",
            "danger_level",
            "danger_level_label",
            "injuries",
            "injuries_label",
            "people_count",
            "location_summary",
            "team_id",
            "team_name",
            "team_code",
            "status",
            "status_label",
            "instructions",
            "final_observations",
            "requested_at",
            "assigned_at",
            "accepted_at",
            "completed_at",
            "version",
            "events",
        )

    def get_location_summary(self, obj: Intervention):
        loc = getattr(obj.incident, "location", None)
        if not loc:
            return None
        # Ne pas exposer d'identité privée du déclarant (EF-20)
        return {
            "latitude": loc.latitude,
            "longitude": loc.longitude,
            "landmark": loc.landmark,
            "zone_name": loc.zone.name if loc.zone_id else None,
            "has_coordinates": loc.has_coordinates,
        }


class MissionAssignSerializer(serializers.Serializer):
    team_id = serializers.UUIDField()
    version = serializers.IntegerField(min_value=1)


class MissionEventCreateSerializer(serializers.Serializer):
    event_type = serializers.ChoiceField(
        choices=[
            (MissionEvent.TYPE_ACCEPTED, "Acceptation"),
            (MissionEvent.TYPE_OBSERVATION, "Observation"),
            (MissionEvent.TYPE_COMPLETED, "Fin confirmée"),
        ]
    )
    version = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=1500, required=False, allow_blank=True, default="")
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class MissionStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            (Intervention.STATUS_ACCEPTED, "Prise en charge acceptée"),
            (Intervention.STATUS_EN_ROUTE, "Équipe en route"),
            (Intervention.STATUS_ON_SCENE, "Équipe arrivée sur place"),
            (Intervention.STATUS_TRANSPORTING, "Transport vers l’hôpital"),
            (Intervention.STATUS_COMPLETED, "Intervention terminée"),
        ]
    )
    version = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=1500, required=False, allow_blank=True, default="")
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
