from django.db.models import Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import IsActiveAccount, IsCoordinator
from apps.missions.models import Intervention
from apps.missions.serializers import (
    MissionAssignSerializer,
    MissionEventCreateSerializer,
    MissionSerializer,
    MissionStatusUpdateSerializer,
)
from apps.missions.services import (
    assign_mission_atomic,
    record_mission_event_atomic,
    update_mission_status_atomic,
)


def _can_update_mission(user, mission):
    if user.role_code == Role.TEAM_MEMBER and user.team_id:
        return mission.team_id == user.team_id
    if user.role_code == Role.COORDINATOR:
        loc = getattr(mission.incident, "location", None)
        return not (user.zone_id and loc and loc.zone_id and loc.zone_id != user.zone_id)
    return False


class MissionListView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        user = request.user
        qs = (
            Intervention.objects.select_related(
                "incident",
                "incident__incident_type",
                "incident__validated_incident_type",
                "incident__location",
                "incident__location__zone",
                "team",
            )
            .prefetch_related("events__author")
            .order_by("-requested_at")
        )

        if user.role_code == Role.TEAM_MEMBER:
            if not user.team_id:
                return Response([])
            qs = qs.filter(team_id=user.team_id)
        elif user.role_code == Role.COORDINATOR:
            if user.zone_id:
                qs = qs.filter(
                    Q(incident__location__zone_id=user.zone_id)
                    | Q(incident__location__zone__isnull=True)
                )
        else:
            return Response(
                {"error": {"code": "forbidden", "message": "Accès réservé aux équipes et coordinateurs."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(MissionSerializer(qs, many=True).data)


class MissionDetailView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request, pk):
        mission = (
            Intervention.objects.select_related(
                "incident",
                "incident__incident_type",
                "incident__validated_incident_type",
                "incident__location",
                "incident__location__zone",
                "team",
            )
            .prefetch_related("events__author")
            .filter(id=pk)
            .first()
        )
        if not mission:
            return Response(
                {"error": {"code": "not_found", "message": "Mission introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        if user.role_code == Role.TEAM_MEMBER:
            if mission.team_id != user.team_id:
                return Response(
                    {"error": {"code": "forbidden", "message": "Mission non attribuée à votre équipe."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
        elif user.role_code == Role.COORDINATOR:
            loc = getattr(mission.incident, "location", None)
            if user.zone_id and loc and loc.zone_id and loc.zone_id != user.zone_id:
                return Response(
                    {"error": {"code": "forbidden", "message": "Mission hors de votre zone."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            return Response(
                {"error": {"code": "forbidden", "message": "Accès refusé."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(MissionSerializer(mission).data)


class MissionAssignView(APIView):
    permission_classes = [IsCoordinator]

    def post(self, request, pk):
        serializer = MissionAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        mission_check = Intervention.objects.select_related("incident__location").filter(id=pk).first()
        if not mission_check:
            return Response(
                {"error": {"code": "not_found", "message": "Mission introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        loc = getattr(mission_check.incident, "location", None)
        if request.user.zone_id and loc and loc.zone_id and loc.zone_id != request.user.zone_id:
            return Response(
                {"error": {"code": "forbidden", "message": "Mission hors de votre zone."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            mission = assign_mission_atomic(
                mission_id=pk,
                team_id=d["team_id"],
                expected_version=d["version"],
                actor=request.user,
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": {"code": "validation_error", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(MissionSerializer(mission).data)


class MissionEventsView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request, pk):
        mission_check = Intervention.objects.select_related("incident__location").filter(id=pk).first()
        if not mission_check:
            return Response(
                {"error": {"code": "not_found", "message": "Mission introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        if not _can_update_mission(user, mission_check):
            return Response(
                {"error": {"code": "forbidden", "message": "Non autorisé à agir sur cette mission."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = MissionEventCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        try:
            mission = record_mission_event_atomic(
                mission_id=pk,
                event_type=d["event_type"],
                expected_version=d["version"],
                actor=user,
                note=d.get("note", ""),
                reason=d.get("reason", ""),
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": {"code": "validation_error", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(MissionSerializer(mission).data)


class MissionStatusView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request, pk):
        mission_check = Intervention.objects.select_related(
            "incident__location"
        ).filter(id=pk).first()
        if not mission_check:
            return Response(
                {"error": {"code": "not_found", "message": "Mission introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        if not _can_update_mission(user, mission_check):
            return Response(
                {"error": {"code": "forbidden", "message": "Non autorisé à agir sur cette mission."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = MissionStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            mission = update_mission_status_atomic(
                mission_id=pk,
                target_status=data["status"],
                expected_version=data["version"],
                actor=user,
                note=data.get("note", ""),
                reason=data.get("reason", ""),
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": {"code": "validation_error", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(MissionSerializer(mission).data)
