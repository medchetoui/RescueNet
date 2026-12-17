from pathlib import Path
from typing import Any
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.http import FileResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle, ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import Role, User, Zone
from apps.accounts.permissions import IsActiveAccount, IsCoordinator
from apps.ai_engine.models import AIAnalysis
from apps.audit.models import AuditLog
from apps.audit.services import log_audit_event
from apps.incidents.models import (
    Incident,
    IncidentHistory,
    IncidentMedia,
    IncidentType,
    Location,
)
from apps.incidents.serializers import (
    CitizenIncidentDetailSerializer,
    CoordinatorIncidentDetailSerializer,
    GuestTrackingRequestSerializer,
    IncidentCorrectionSerializer,
    IncidentCreateSerializer,
    IncidentListSerializer,
    IncidentMediaSerializer,
    IncidentTransitionSerializer,
    IncidentTypeSerializer,
)
from apps.incidents.services import (
    ConflictError,
    create_incident_atomic,
    sanitize_and_store_image,
    transition_incident,
)
from apps.missions.models import Intervention


def _can_coordinator_access_incident(user, incident: Incident) -> bool:
    if user.role_code != Role.COORDINATOR:
        return False
    if not user.zone_id:
        return True
    loc = getattr(incident, "location", None)
    if loc is None or loc.zone_id is None:
        return True  # Dossiers sans zone visibles (« À localiser »)
    return loc.zone_id == user.zone_id


class IncidentTypeListView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        types = IncidentType.objects.filter(is_active=True)
        return Response(IncidentTypeSerializer(types, many=True).data)


class IncidentListCreateView(generics.ListAPIView):

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.AllowAny()]
        return [IsActiveAccount()]

    def get_throttles(self) -> list[BaseThrottle]:
        if self.request.method == "POST":
            self.throttle_scope = "incident_submit"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_serializer_class(self):
        return IncidentListSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Incident.objects.none()
        user = self.request.user
        if not isinstance(user, User):
            return Incident.objects.none()
        qs = Incident.objects.select_related(
            "incident_type",
            "validated_incident_type",
            "location",
            "location__zone",
            "author",
            "parent_incident",
        ).prefetch_related("media_items")

        role = user.role_code
        if role == Role.CITIZEN:
            qs = qs.filter(author=user)
        elif role == Role.COORDINATOR:
            if user.zone_id:
                qs = qs.filter(
                    Q(location__zone_id=user.zone_id) | Q(location__zone__isnull=True)
                )
        elif role == Role.TEAM_MEMBER:
            if not user.team_id:
                return Incident.objects.none()
            qs = qs.filter(interventions__team_id=user.team_id).distinct()
        else:
            # Admin : pas de lecture systématique des dossiers bruts via l'API liste
            return Incident.objects.none()

        params = self.request.query_params
        if params.get("status"):
            statuses = [s.strip() for s in params["status"].split(",") if s.strip()]
            qs = qs.filter(status__in=statuses)
        if params.get("incident_type"):
            qs = qs.filter(
                Q(validated_incident_type__code=params["incident_type"])
                | Q(validated_incident_type__isnull=True, incident_type__code=params["incident_type"])
            )
        if params.get("zone"):
            if params["zone"] == "unknown":
                qs = qs.filter(location__zone__isnull=True)
            else:
                qs = qs.filter(location__zone_id=params["zone"])
        if params.get("unlocated") in ("true", "1"):
            qs = qs.filter(
                Q(location__latitude__isnull=True) | Q(location__longitude__isnull=True)
            )
        if params.get("date_from"):
            qs = qs.filter(received_at__gte=params["date_from"])
        if params.get("date_to"):
            qs = qs.filter(received_at__lt=params["date_to"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(Q(reference__icontains=q) | Q(location__landmark__icontains=q))
        return qs

    def list(self, request, *args, **kwargs):
        if request.user.role_code == Role.ADMIN:
            return Response(
                {"error": {"code": "forbidden", "message": "Utilisez /api/v1/stats/ pour les agrégats."}},
                status=status.HTTP_403_FORBIDDEN,
            )
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def post(self, request):
        # Si un token est fourni mais invalide/suspendu, DRF authentication lève déjà 401.
        idempotency_key = (
            request.headers.get("Idempotency-Key")
            or request.data.get("idempotency_key")
            or ""
        ).strip()
        if not idempotency_key or len(idempotency_key) < 8:
            return Response(
                {
                    "error": {
                        "code": "missing_idempotency_key",
                        "message": "L'en-tête Idempotency-Key (min. 8 caractères) est obligatoire.",
                    }
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = IncidentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        tracking_secret = data.pop("tracking_secret", None) or None

        incident, created, generated_secret = create_incident_atomic(
            validated_data=data,
            idempotency_key=idempotency_key,
            user=request.user if request.user.is_authenticated else None,
            tracking_secret=tracking_secret,
            request=request,
        )

        response_payload = {
            "id": str(incident.id),
            "reference": incident.reference,
            "status": incident.status,
            "status_label": incident.get_status_display(),
            "version": incident.version,
            "received_at": incident.received_at,
            "injuries": incident.injuries,
            "danger_level": incident.danger_level,
            "people_count": incident.people_count,
            "created": created,
        }
        if created and generated_secret is not None and not incident.author_id:
            response_payload["tracking_secret"] = generated_secret

        return Response(
            response_payload,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class IncidentDetailView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request, pk):
        incident = (
            Incident.objects.select_related(
                "incident_type",
                "validated_incident_type",
                "location",
                "location__zone",
                "author",
                "parent_incident",
            )
            .prefetch_related(
                "media_items",
                "history_events",
                "ai_analyses",
                "interventions__team",
                "interventions__events__author",
                "duplicate_children",
            )
            .filter(id=pk)
            .first()
        )
        if not incident:
            return Response(
                {"error": {"code": "not_found", "message": "Dossier introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        role = user.role_code

        if role == Role.CITIZEN:
            if incident.author_id != user.id:
                log_audit_event(
                    action="incident_access_denied",
                    target_type="Incident",
                    target_id=str(incident.id),
                    result=AuditLog.RESULT_DENIED,
                    actor=user,
                    request=request,
                )
                return Response(
                    {"error": {"code": "forbidden", "message": "Accès refusé à ce dossier."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(CitizenIncidentDetailSerializer(incident).data)

        if role == Role.COORDINATOR:
            if not _can_coordinator_access_incident(user, incident):
                log_audit_event(
                    action="incident_zone_access_denied",
                    target_type="Incident",
                    target_id=str(incident.id),
                    result=AuditLog.RESULT_DENIED,
                    actor=user,
                    request=request,
                )
                return Response(
                    {"error": {"code": "forbidden", "message": "Hors de votre zone autorisée."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(CoordinatorIncidentDetailSerializer(incident).data)

        if role == Role.TEAM_MEMBER:
            has_mission = incident.interventions.filter(team_id=user.team_id).exists()
            if not has_mission:
                return Response(
                    {"error": {"code": "forbidden", "message": "Mission non attribuée à votre équipe."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            # Masquer les données privées du déclarant pour l'équipe (EF-20)
            data = CitizenIncidentDetailSerializer(incident).data
            data["interventions"] = CoordinatorIncidentDetailSerializer(incident).data["interventions"]
            return Response(data)

        log_audit_event(
            action="incident_admin_read_denied",
            target_type="Incident",
            target_id=str(incident.id),
            result=AuditLog.RESULT_DENIED,
            actor=user,
            request=request,
        )
        return Response(
            {
                "error": {
                    "code": "forbidden",
                    "message": "L'administrateur ne consulte pas les récits individuels.",
                }
            },
            status=status.HTTP_403_FORBIDDEN,
        )


class GuestTrackingView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "guest_tracking"

    def post(self, request):
        serializer = GuestTrackingRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reference = serializer.validated_data["reference"].strip().upper()
        secret = serializer.validated_data["tracking_secret"]

        incident = (
            Incident.objects.select_related("incident_type", "validated_incident_type")
            .prefetch_related("history_events")
            .filter(reference=reference)
            .first()
        )
        proof = getattr(incident, "guest_proof", None) if incident else None
        if not incident or not proof or not proof.verify(secret):
            log_audit_event(
                action="guest_tracking_failed",
                target_type="Incident",
                target_id=reference,
                result=AuditLog.RESULT_DENIED,
                request=request,
            )
            return Response(
                {
                    "error": {
                        "code": "tracking_denied",
                        "message": "Référence ou preuve de suivi invalide.",
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        public_events = [
            {
                "action": ev.action,
                "status": ev.new_values.get("status"),
                "server_timestamp": ev.server_timestamp,
            }
            for ev in incident.history_events.all()
            if ev.action == "signalement_recu" or ev.action.startswith("transition_")
        ]
        return Response(
            {
                "reference": incident.reference,
                "incident_type": incident.effective_incident_type.code,
                "incident_type_label": incident.effective_incident_type.label,
                "status": incident.status,
                "status_label": incident.get_status_display(),
                "received_at": incident.received_at,
                "updated_at": incident.updated_at,
                "closed_at": incident.closed_at,
                "public_timeline": public_events,
            }
        )


class IncidentMediaUploadView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        incident = Incident.objects.filter(id=pk).first()
        if not incident:
            return Response(
                {"error": {"code": "not_found", "message": "Incident introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Autorisation : auteur connecté OU preuve secrète d'invité
        authorized = False
        if request.user and request.user.is_authenticated:
            if request.user.is_active and not request.user.is_suspended:
                authorized = incident.author_id == request.user.id
        else:
            tracking_secret = (
                request.headers.get("X-Tracking-Secret")
                or request.data.get("tracking_secret")
                or ""
            )
            proof = getattr(incident, "guest_proof", None)
            authorized = bool(proof and proof.verify(tracking_secret))

        if not authorized:
            log_audit_event(
                action="media_upload_denied",
                target_type="Incident",
                target_id=str(incident.id),
                result=AuditLog.RESULT_DENIED,
                actor=request.user if request.user.is_authenticated else None,
                request=request,
            )
            return Response(
                {"error": {"code": "forbidden", "message": "Non autorisé à joindre une pièce à ce dossier."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        upload_key = (
            request.headers.get("Upload-Idempotency-Key")
            or request.headers.get("Idempotency-Key")
            or request.data.get("upload_idempotency_key")
            or ""
        ).strip()
        if not upload_key:
            return Response(
                {"error": {"code": "missing_upload_key", "message": "Clé de dépôt requise."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        uploaded_file = request.FILES.get("file")
        if not uploaded_file:
            return Response(
                {"error": {"code": "missing_file", "message": "Aucun fichier fourni."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        media, created = sanitize_and_store_image(
            incident=incident,
            uploaded_file=uploaded_file,
            upload_key=upload_key,
        )
        return Response(
            IncidentMediaSerializer(media).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class IncidentMediaDownloadView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request, pk, media_id):
        media = (
            IncidentMedia.objects.select_related("incident", "incident__location")
            .filter(id=media_id, incident_id=pk)
            .first()
        )
        if not media:
            return Response(
                {"error": {"code": "not_found", "message": "Pièce jointe introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        role = user.role_code
        incident = media.incident
        allowed = False
        if role == Role.CITIZEN:
            allowed = incident.author_id == user.id
        elif role == Role.COORDINATOR:
            allowed = _can_coordinator_access_incident(user, incident)
        elif role == Role.TEAM_MEMBER and user.team_id:
            allowed = incident.interventions.filter(team_id=user.team_id).exists()

        if not allowed:
            log_audit_event(
                action="media_download_denied",
                target_type="IncidentMedia",
                target_id=str(media.id),
                result=AuditLog.RESULT_DENIED,
                actor=user,
                request=request,
            )
            return Response(
                {"error": {"code": "forbidden", "message": "Accès refusé à cette image."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        abs_path = Path(settings.PRIVATE_MEDIA_ROOT) / media.private_storage_key
        if not abs_path.exists():
            return Response(
                {"error": {"code": "not_found", "message": "Fichier absent du stockage."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        content_type = "image/jpeg" if media.image_format == "JPEG" else "image/png"
        return FileResponse(open(abs_path, "rb"), content_type=content_type)


class IncidentTransitionView(APIView):
    permission_classes = [IsCoordinator]

    def post(self, request, pk):
        incident = Incident.objects.select_related("location").filter(id=pk).first()
        if not incident:
            return Response(
                {"error": {"code": "not_found", "message": "Incident introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if not _can_coordinator_access_incident(request.user, incident):
            return Response(
                {"error": {"code": "forbidden", "message": "Hors de votre zone autorisée."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = IncidentTransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        try:
            updated = transition_incident(
                incident_id=incident.id,
                target_status=d["target_status"],
                expected_version=d["version"],
                actor=request.user,
                reason=d.get("reason", ""),
                parent_incident_id=d.get("parent_incident_id"),
                mission_instructions=d.get("mission_instructions", ""),
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": {"code": "validation_error", "message": str(exc)}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(CoordinatorIncidentDetailSerializer(updated).data)


class IncidentCorrectionView(APIView):
    permission_classes = [IsCoordinator]

    def patch(self, request, pk):
        serializer = IncidentCorrectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        with transaction.atomic():
            incident = (
                Incident.objects.select_for_update()
                .select_related("location", "incident_type", "validated_incident_type")
                .filter(id=pk)
                .first()
            )
            if not incident:
                return Response(
                    {"error": {"code": "not_found", "message": "Incident introuvable."}},
                    status=status.HTTP_404_NOT_FOUND,
                )
            if not _can_coordinator_access_incident(request.user, incident):
                return Response(
                    {"error": {"code": "forbidden", "message": "Hors de votre zone autorisée."}},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if incident.version != d["version"]:
                raise ConflictError("Version obsolète. Veuillez recharger le dossier.")

            prev_vals: dict[str, Any] = {}
            new_vals: dict[str, Any] = {}
            description_changed = False

            if "validated_incident_type" in d:
                prev_vals["validated_incident_type"] = (
                    incident.validated_incident_type.code
                    if incident.validated_incident_type
                    else None
                )
                incident.validated_incident_type = d["validated_incident_type"]
                new_vals["validated_incident_type"] = d["validated_incident_type"].code

            for field in ("description", "additional_info", "people_count", "injuries", "danger_level"):
                if field in d and getattr(incident, field) != d[field]:
                    prev_vals[field] = getattr(incident, field)
                    setattr(incident, field, d[field])
                    new_vals[field] = d[field]
                    if field == "description":
                        description_changed = True

            if description_changed:
                incident.description_version += 1
                AIAnalysis.objects.filter(
                    incident=incident,
                    source_description_version__lt=incident.description_version,
                ).exclude(status=AIAnalysis.STATUS_NOT_APPLICABLE).update(
                    status=AIAnalysis.STATUS_OBSOLETE
                )

            if "location" in d:
                loc_in = d["location"]
                loc = incident.location
                if loc.initial_snapshot is None:
                    loc.initial_snapshot = {
                        "latitude": str(loc.latitude) if loc.latitude is not None else None,
                        "longitude": str(loc.longitude) if loc.longitude is not None else None,
                        "source": loc.source,
                        "landmark": loc.landmark,
                        "zone_id": loc.zone_id,
                    }
                prev_vals["location"] = {
                    "latitude": str(loc.latitude) if loc.latitude is not None else None,
                    "longitude": str(loc.longitude) if loc.longitude is not None else None,
                    "landmark": loc.landmark,
                    "zone_id": loc.zone_id,
                }
                if "latitude" in loc_in:
                    loc.latitude = loc_in["latitude"]
                if "longitude" in loc_in:
                    loc.longitude = loc_in["longitude"]
                if "landmark" in loc_in:
                    loc.landmark = (loc_in["landmark"] or "").strip()
                if "zone_id" in loc_in:
                    loc.zone = (
                        Zone.objects.filter(id=loc_in["zone_id"]).first()
                        if loc_in["zone_id"]
                        else None
                    )
                loc.source = Location.SOURCE_COORDINATOR_CORRECTED
                loc.is_confirmed = True
                loc.save()
                new_vals["location"] = {
                    "latitude": str(loc.latitude) if loc.latitude is not None else None,
                    "longitude": str(loc.longitude) if loc.longitude is not None else None,
                    "landmark": loc.landmark,
                    "zone_id": loc.zone_id,
                }

            incident.version += 1
            incident.save()

            IncidentHistory.objects.create(
                incident=incident,
                actor=request.user,
                actor_label=request.user.display_name or request.user.email,
                action="correction_coordinateur",
                previous_values=prev_vals,
                new_values=new_vals,
                reason=d["reason"].strip(),
            )
            log_audit_event(
                action="incident_corrected",
                target_type="Incident",
                target_id=str(incident.id),
                result=AuditLog.RESULT_SUCCESS,
                actor=request.user,
                request=request,
            )

        return Response(CoordinatorIncidentDetailSerializer(incident).data)
