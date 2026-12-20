from django.db.models import Q
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import IsCoordinatorOrAdmin
from apps.teams.models import RescueTeam
from apps.teams.serializers import RescueTeamSerializer


class TeamListView(APIView):
    permission_classes = [IsCoordinatorOrAdmin]

    def get(self, request):
        qs = RescueTeam.objects.select_related("zone").filter(is_active=True)
        user = request.user
        if user.role_code == Role.COORDINATOR and user.zone_id:
            qs = qs.filter(Q(zone_id=user.zone_id) | Q(zone__isnull=True))
        if request.query_params.get("status"):
            qs = qs.filter(internal_status=request.query_params["status"])
        if request.query_params.get("team_type"):
            qs = qs.filter(team_type=request.query_params["team_type"])
        return Response(RescueTeamSerializer(qs, many=True).data)
