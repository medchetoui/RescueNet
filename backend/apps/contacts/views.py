from django.db.models import Q
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.contacts.models import IncidentContact, ServiceProvider
from apps.incidents.models import Incident


class ServiceProviderSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(
        source="get_service_category_display", read_only=True
    )
    zone_name = serializers.CharField(source="zone.name", read_only=True, default=None)
    display_contact = serializers.CharField(
        source="display_contact_label", read_only=True
    )
    # Ne exposer phone_number que si le contact est réellement vérifié
    verified_phone_number = serializers.SerializerMethodField()

    class Meta:
        model = ServiceProvider
        fields = (
            "id",
            "service_category",
            "category_label",
            "zone_id",
            "zone_name",
            "display_name",
            "verified_phone_number",
            "display_contact",
            "verification_source",
            "last_verified_at",
            "verification_status",
            "notes",
        )

    def get_verified_phone_number(self, obj: ServiceProvider):
        if obj.verification_status == ServiceProvider.STATUS_VERIFIED and obj.phone_number:
            return obj.phone_number
        return None


class IncidentContactCreateSerializer(serializers.Serializer):
    service_provider_id = serializers.UUIDField(required=False, allow_null=True)
    channel = serializers.ChoiceField(choices=IncidentContact.CHANNEL_CHOICES)
    action_status = serializers.ChoiceField(choices=IncidentContact.ACTION_CHOICES)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    tracking_secret = serializers.CharField(required=False, allow_blank=True, default="")


class ContactDirectoryListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        qs = ServiceProvider.objects.select_related("zone").filter(is_active=True)
        cat = request.query_params.get("service_category")
        if cat:
            qs = qs.filter(service_category=cat)
        zone_id = request.query_params.get("zone_id")
        if zone_id:
            qs = qs.filter(Q(zone_id=zone_id) | Q(zone__isnull=True))
        if request.query_params.get("verified_only") in ("true", "1"):
            qs = qs.filter(verification_status=ServiceProvider.STATUS_VERIFIED)
        return Response(ServiceProviderSerializer(qs, many=True).data)


class IncidentContactLogView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        incident = Incident.objects.filter(id=pk).first()
        if not incident:
            return Response(
                {"error": {"code": "not_found", "message": "Dossier introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = IncidentContactCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        authorized = False
        actor = None
        if isinstance(request.user, User) and request.user.is_authenticated:
            actor = request.user
            authorized = (
                incident.author_id == request.user.id
                or request.user.role_code == "coordinator"
            )
        else:
            proof = getattr(incident, "guest_proof", None)
            secret = request.headers.get("X-Tracking-Secret") or d.get("tracking_secret") or ""
            authorized = bool(proof and proof.verify(secret))

        if not authorized:
            return Response(
                {"error": {"code": "forbidden", "message": "Non autorisé à enregistrer une trace de contact."}},
                status=status.HTTP_403_FORBIDDEN,
            )

        provider = None
        if d.get("service_provider_id"):
            provider = ServiceProvider.objects.filter(id=d["service_provider_id"]).first()

        entry = IncidentContact.objects.create(
            incident=incident,
            service_provider=provider,
            actor=actor,
            channel=d["channel"],
            action_status=d["action_status"],
            note=d.get("note", "").strip(),
        )
        return Response(
            {
                "id": str(entry.id),
                "channel": entry.channel,
                "action_status": entry.action_status,
                "action_status_label": entry.get_action_status_display(),
                "created_at": entry.created_at,
            },
            status=status.HTTP_201_CREATED,
        )
