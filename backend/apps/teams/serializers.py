from rest_framework import serializers
from apps.teams.models import RescueTeam


class RescueTeamSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default=None)
    status_label = serializers.CharField(source="get_internal_status_display", read_only=True)

    class Meta:
        model = RescueTeam
        fields = (
            "id",
            "code",
            "name",
            "team_type",
            "zone_id",
            "zone_name",
            "internal_status",
            "status_label",
            "is_active",
        )
