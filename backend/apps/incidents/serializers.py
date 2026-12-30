from decimal import Decimal
from rest_framework import serializers

from apps.accounts.models import Zone
from apps.ai_engine.models import AIAnalysis
from apps.incidents.models import (
    Incident,
    IncidentHistory,
    IncidentMedia,
    IncidentType,
    Location,
)
from apps.missions.models import Intervention, MissionEvent

FORBIDDEN_INCIDENT_FIELDS = {
    "id",
    "reference",
    "status",
    "version",
    "author",
    "author_id",
    "parent_incident",
    "parent_incident_id",
    "validated_incident_type",
    "received_at",
    "closed_at",
}


class IncidentTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = IncidentType
        fields = ("id", "code", "label")


class LocationInputSerializer(serializers.Serializer):
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    source = serializers.ChoiceField(  # type: ignore[assignment]
        choices=[
            Location.SOURCE_GPS,
            Location.SOURCE_MAP_MANUAL,
            Location.SOURCE_TEXT_ONLY,
        ],
        default=Location.SOURCE_TEXT_ONLY,
    )
    accuracy_meters = serializers.FloatField(required=False, allow_null=True, min_value=0)
    landmark = serializers.CharField(
        max_length=255, required=False, allow_blank=True, default=""
    )
    zone_id = serializers.IntegerField(required=False, allow_null=True)
    is_confirmed = serializers.BooleanField(default=False)

    def validate(self, attrs):
        lat = attrs.get("latitude")
        lon = attrs.get("longitude")
        landmark = (attrs.get("landmark") or "").strip()

        if (lat is None) != (lon is None):
            raise serializers.ValidationError(
                "La latitude et la longitude doivent être fournies ensemble."
            )
        if lat is not None and (lat < Decimal("-90") or lat > Decimal("90")):
            raise serializers.ValidationError({"latitude": "Latitude invalide."})
        if lon is not None and (lon < Decimal("-180") or lon > Decimal("180")):
            raise serializers.ValidationError({"longitude": "Longitude invalide."})

        if lat is None and not landmark:
            raise serializers.ValidationError(
                "Veuillez indiquer soit un point sur la carte, soit un repère textuel."
            )
        attrs["landmark"] = landmark
        return attrs


class IncidentCreateSerializer(serializers.Serializer):
    reporting_capacity = serializers.ChoiceField(choices=Incident.CAPACITY_CHOICES)
    incident_type = serializers.SlugRelatedField(
        slug_field="code",
        queryset=IncidentType.objects.filter(is_active=True),
    )
    description = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, default=""
    )
    additional_info = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default=""
    )
    people_count = serializers.IntegerField(
        required=False, allow_null=True, min_value=0, default=None
    )
    injuries = serializers.ChoiceField(
        choices=Incident.INJURIES_CHOICES,
        required=False,
        default=Incident.INJURIES_INCONNU,
    )
    danger_level = serializers.ChoiceField(
        choices=Incident.DANGER_CHOICES,
        required=False,
        default=Incident.DANGER_INCONNU,
    )
    location = LocationInputSerializer()
    client_created_at = serializers.DateTimeField(required=False, allow_null=True)
    needs_insurance = serializers.BooleanField(required=False, default=False)
    insurance_company = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default=""
    )
    tracking_secret = serializers.CharField(
        required=False, allow_blank=True, min_length=16, max_length=128
    )

    def validate(self, attrs):
        raw = getattr(self, "initial_data", {}) or {}
        forbidden = FORBIDDEN_INCIDENT_FIELDS.intersection(raw.keys())
        if forbidden:
            raise serializers.ValidationError(
                {f: "Champ non autorisé lors de la création." for f in sorted(forbidden)}
            )
        # Convert SlugRelatedField object back to code string for service layer
        attrs["incident_type"] = attrs["incident_type"].code
        # La demande d'assurance ne concerne que les accidents de circulation
        if attrs["incident_type"] != IncidentType.CIRCULATION:
            attrs["needs_insurance"] = False
        if not attrs["needs_insurance"]:
            attrs["insurance_company"] = ""
        return attrs


class LocationReadSerializer(serializers.ModelSerializer):
    zone_name = serializers.CharField(source="zone.name", read_only=True, default=None)
    has_coordinates = serializers.BooleanField(read_only=True)

    class Meta:
        model = Location
        fields = (
            "latitude",
            "longitude",
            "source",
            "accuracy_meters",
            "landmark",
            "zone_id",
            "zone_name",
            "is_confirmed",
            "has_coordinates",
            "initial_snapshot",
            "updated_at",
        )


class IncidentMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = IncidentMedia
        fields = ("id", "image_format", "size_bytes", "uploaded_at")


class IncidentHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = IncidentHistory
        fields = (
            "id",
            "action",
            "actor_label",
            "previous_values",
            "new_values",
            "reason",
            "server_timestamp",
        )


class AIAnalysisReadSerializer(serializers.ModelSerializer):
    is_outdated = serializers.SerializerMethodField()

    class Meta:
        model = AIAnalysis
        fields = (
            "id",
            "model_name",
            "source_description_version",
            "status",
            "is_outdated",
            "suggested_category",
            "known_facts",
            "unknown_information",
            "indicative_priority",
            "justification",
            "summary",
            "suggested_service_categories",
            "warnings",
            "error_reason",
            "attempt_count",
            "human_decision",
            "human_decision_note",
            "human_modified_payload",
            "human_decided_at",
            "created_at",
            "completed_at",
        )

    def get_is_outdated(self, obj: AIAnalysis) -> bool:
        return (
            obj.status == AIAnalysis.STATUS_OBSOLETE
            or obj.source_description_version < obj.incident.description_version
        )


class MissionEventBriefSerializer(serializers.ModelSerializer):
    author_label = serializers.SerializerMethodField()

    class Meta:
        model = MissionEvent
        fields = ("id", "event_type", "note", "source", "author_label", "server_timestamp")

    def get_author_label(self, obj):
        if obj.author:
            return obj.author.display_name or obj.author.email
        return "Système"


class InterventionBriefSerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source="team.name", read_only=True, default=None)
    team_code = serializers.CharField(source="team.code", read_only=True, default=None)
    events = MissionEventBriefSerializer(many=True, read_only=True)

    class Meta:
        model = Intervention
        fields = (
            "id",
            "team_id",
            "team_name",
            "team_code",
            "status",
            "instructions",
            "final_observations",
            "requested_at",
            "assigned_at",
            "accepted_at",
            "completed_at",
            "version",
            "events",
        )


class IncidentListSerializer(serializers.ModelSerializer):
    incident_type_code = serializers.CharField(source="incident_type.code", read_only=True)
    incident_type_label = serializers.CharField(source="incident_type.label", read_only=True)
    effective_type_code = serializers.CharField(
        source="effective_incident_type.code", read_only=True
    )
    effective_type_label = serializers.CharField(
        source="effective_incident_type.label", read_only=True
    )
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    injuries_label = serializers.CharField(source="get_injuries_display", read_only=True)
    danger_level_label = serializers.CharField(source="get_danger_level_display", read_only=True)
    location = LocationReadSerializer(read_only=True)
    media_count = serializers.IntegerField(source="media_items.count", read_only=True)

    class Meta:
        model = Incident
        fields = (
            "id",
            "reference",
            "reporting_capacity",
            "incident_type_code",
            "incident_type_label",
            "effective_type_code",
            "effective_type_label",
            "status",
            "status_label",
            "injuries",
            "injuries_label",
            "danger_level",
            "danger_level_label",
            "people_count",
            "version",
            "received_at",
            "updated_at",
            "closed_at",
            "location",
            "media_count",
            "parent_incident_id",
        )


class CitizenIncidentDetailSerializer(IncidentListSerializer):
    """Vue détaillée filtrée pour le citoyen déclarant (sans notes internes ni avis IA internes)."""
    media_items = IncidentMediaSerializer(many=True, read_only=True)
    history_events = serializers.SerializerMethodField()

    class Meta(IncidentListSerializer.Meta):
        fields = IncidentListSerializer.Meta.fields + (
            "description",
            "additional_info",
            "client_created_at",
            "intervention_requested_at",
            "team_assigned_at",
            "mission_accepted_at",
            "intervention_completed_at",
            "media_items",
            "history_events",
        )

    def get_history_events(self, obj: Incident):
        # Uniquement les jalons communicables au citoyen (EF-16, scénario D)
        communicable_prefixes = ("signalement_recu", "transition_", "correction_")
        qs = obj.history_events.filter(action__startswith=communicable_prefixes)
        return [
            {
                "id": ev.id,
                "action": ev.action,
                "new_values": ev.new_values,
                "server_timestamp": ev.server_timestamp,
            }
            for ev in qs
        ]


class CoordinatorIncidentDetailSerializer(IncidentListSerializer):
    """Vue complète pour le coordinateur : récit original + analyse IA côte à côte + missions + historique."""
    author_email = serializers.EmailField(source="author.email", read_only=True, default=None)
    author_name = serializers.CharField(source="author.display_name", read_only=True, default=None)
    media_items = IncidentMediaSerializer(many=True, read_only=True)
    history_events = IncidentHistorySerializer(many=True, read_only=True)
    ai_analyses = AIAnalysisReadSerializer(many=True, read_only=True)
    interventions = InterventionBriefSerializer(many=True, read_only=True)
    duplicate_children_refs = serializers.SerializerMethodField()
    parent_reference = serializers.CharField(
        source="parent_incident.reference", read_only=True, default=None
    )

    class Meta(IncidentListSerializer.Meta):
        fields = IncidentListSerializer.Meta.fields + (
            "author_email",
            "author_name",
            "description",
            "additional_info",
            "needs_insurance",
            "insurance_company",
            "description_version",
            "client_created_at",
            "intervention_requested_at",
            "team_assigned_at",
            "mission_accepted_at",
            "intervention_completed_at",
            "parent_reference",
            "duplicate_children_refs",
            "media_items",
            "history_events",
            "ai_analyses",
            "interventions",
        )

    def get_duplicate_children_refs(self, obj: Incident):
        return [
            {"id": str(c.id), "reference": c.reference, "received_at": c.received_at}
            for c in obj.duplicate_children.all()
        ]


class GuestTrackingRequestSerializer(serializers.Serializer):
    reference = serializers.CharField(max_length=32)
    tracking_secret = serializers.CharField(max_length=128)


class IncidentTransitionSerializer(serializers.Serializer):
    target_status = serializers.ChoiceField(choices=Incident.STATUS_CHOICES)
    version = serializers.IntegerField(min_value=1)
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    parent_incident_id = serializers.UUIDField(required=False, allow_null=True)
    mission_instructions = serializers.CharField(
        max_length=1000, required=False, allow_blank=True, default=""
    )


class IncidentCorrectionSerializer(serializers.Serializer):
    version = serializers.IntegerField(min_value=1)
    reason = serializers.CharField(max_length=1000, allow_blank=False)
    validated_incident_type = serializers.SlugRelatedField(
        slug_field="code",
        queryset=IncidentType.objects.filter(is_active=True),
        required=False,
    )
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    additional_info = serializers.CharField(max_length=500, required=False, allow_blank=True)
    people_count = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    injuries = serializers.ChoiceField(choices=Incident.INJURIES_CHOICES, required=False)
    danger_level = serializers.ChoiceField(choices=Incident.DANGER_CHOICES, required=False)
    location = serializers.DictField(required=False)
