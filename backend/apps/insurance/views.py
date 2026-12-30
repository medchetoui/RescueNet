from django.db import transaction
from rest_framework import status
from rest_framework.generics import ListAPIView, get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.audit.services import log_audit_event
from apps.incidents.models import Incident
from apps.insurance.models import InsuranceClaim
from apps.insurance.permissions import IsCoordinatorOrInsurer
from apps.insurance.serializers import (
    InsuranceClaimCreateSerializer,
    InsuranceClaimSerializer,
    InsuranceClaimUpdateSerializer,
)


def visible_claims(user):
    """Le coordinateur voit tout ; l'assurance ne voit que ses dossiers."""
    claims = InsuranceClaim.objects.select_related("incident", "insurer_user")
    if user.role_code == Role.INSURER:
        claims = claims.filter(insurer_user=user)
    return claims


def error_response(code, message, http_status):
    return Response({"error": {"code": code, "message": message}}, status=http_status)


class InsuranceClaimListCreateView(ListAPIView):
    permission_classes = [IsCoordinatorOrInsurer]
    serializer_class = InsuranceClaimSerializer
    filter_backends = []

    def get_queryset(self):
        claims = visible_claims(self.request.user)
        incident_id = self.request.query_params.get("incident")
        if incident_id:
            claims = claims.filter(incident__id=incident_id)
        return claims

    @transaction.atomic
    def post(self, request):
        user = request.user
        if user.role_code != Role.COORDINATOR:
            return error_response(
                "forbidden", "Seul un coordinateur peut transférer un dossier.",
                status.HTTP_403_FORBIDDEN,
            )
        serializer = InsuranceClaimCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # Verrou sur l'incident : évite deux transferts simultanés.
        incident = Incident.objects.select_for_update().get(pk=data["incident"].pk)
        location = getattr(incident, "location", None)
        if user.zone_id and location and location.zone_id not in (None, user.zone_id):
            return error_response(
                "forbidden", "Hors de votre zone autorisée.", status.HTTP_403_FORBIDDEN
            )
        if incident.insurance_claims.exclude(status=InsuranceClaim.STATUS_CLOSED).exists():
            return error_response(
                "conflict", "Un dossier d'assurance est déjà ouvert pour cet incident.",
                status.HTTP_409_CONFLICT,
            )

        claim = InsuranceClaim.objects.create(
            incident=incident,
            company_name=data["company_name"],
            insurer_user=data["insurer_email"],
        )
        log_audit_event(
            action="insurance_claim_created",
            target_type="InsuranceClaim",
            target_id=str(claim.id),
            actor=user,
            request=request,
        )
        return Response(InsuranceClaimSerializer(claim).data, status=status.HTTP_201_CREATED)


class InsuranceClaimDetailView(APIView):
    permission_classes = [IsCoordinatorOrInsurer]

    @transaction.atomic
    def patch(self, request, pk):
        # Un dossier d'une autre assurance répond 404 : son existence reste privée.
        claim = get_object_or_404(visible_claims(request.user), pk=pk)
        claim = InsuranceClaim.objects.select_for_update().get(pk=claim.pk)
        serializer = InsuranceClaimUpdateSerializer(claim, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        claim = serializer.save()
        log_audit_event(
            action="insurance_claim_updated",
            target_type="InsuranceClaim",
            target_id=str(claim.id),
            actor=request.user,
            request=request,
        )
        return Response(InsuranceClaimSerializer(claim).data)
