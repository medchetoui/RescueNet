from django.contrib import admin, messages
from django.utils import timezone
from apps.incidents.models import (
    GuestTrackingProof,
    Incident,
    IncidentHistory,
    IncidentMedia,
    IncidentType,
    Location,
)


@admin.register(IncidentType)
class IncidentTypeAdmin(admin.ModelAdmin):
    list_display = ("code", "label", "is_active")
    list_filter = ("is_active",)


@admin.action(description="Purger les dossiers expirés (rétention)")
def purge_expired_incidents(modeladmin, request, queryset):
    now = timezone.now()
    expired = queryset.filter(retention_expires_at__isnull=False, retention_expires_at__lte=now, is_purged=False)
    count = 0
    for inc in expired:
        inc.description = ""
        inc.additional_info = ""
        inc.is_purged = True
        inc.save(update_fields=["description", "additional_info", "is_purged"])
        inc.media_items.all().delete()
        count += 1
    modeladmin.message_user(request, f"{count} dossier(s) expiré(s) purgé(s).", messages.SUCCESS)


@admin.register(Incident)
class IncidentAdmin(admin.ModelAdmin):
    """
    Vue administrateur restreinte (section 2.2) :
    pas de lecture systématique des récits privés, photos ou positions précises.
    """
    list_display = (
        "reference",
        "reporting_capacity",
        "incident_type",
        "validated_incident_type",
        "status",
        "injuries",
        "danger_level",
        "received_at",
        "closed_at",
        "is_purged",
    )
    list_filter = ("status", "incident_type", "injuries", "danger_level", "is_purged")
    search_fields = ("reference",)
    exclude = ("description", "additional_info", "payload_hash", "idempotency_key")
    readonly_fields = (
        "id",
        "reference",
        "reporting_capacity",
        "incident_type",
        "validated_incident_type",
        "author",
        "parent_incident",
        "description_version",
        "people_count",
        "injuries",
        "danger_level",
        "status",
        "version",
        "client_created_at",
        "received_at",
        "intervention_requested_at",
        "team_assigned_at",
        "mission_accepted_at",
        "intervention_completed_at",
        "closed_at",
        "is_purged",
    )
    actions = [purge_expired_incidents]

    def has_add_permission(self, request):
        return False


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ("incident", "zone", "source", "is_confirmed", "updated_at")
    list_filter = ("zone", "source", "is_confirmed")
    exclude = ("latitude", "longitude", "landmark", "initial_snapshot")
    readonly_fields = ("incident", "zone", "source", "accuracy_meters", "is_confirmed", "updated_at")

    def has_add_permission(self, request):
        return False


@admin.register(IncidentMedia)
class IncidentMediaAdmin(admin.ModelAdmin):
    list_display = ("incident", "image_format", "size_bytes", "uploaded_at")
    list_filter = ("image_format",)
    exclude = ("private_storage_key",)
    readonly_fields = ("id", "incident", "image_format", "size_bytes", "sha256_checksum", "uploaded_at")

    def has_add_permission(self, request):
        return False


@admin.register(IncidentHistory)
class IncidentHistoryAdmin(admin.ModelAdmin):
    list_display = ("incident", "action", "actor_label", "server_timestamp")
    list_filter = ("action",)
    readonly_fields = ("incident", "actor", "actor_label", "action", "previous_values", "new_values", "reason", "server_timestamp")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(GuestTrackingProof)
class GuestTrackingProofAdmin(admin.ModelAdmin):
    list_display = ("incident", "created_at")
    exclude = ("salt", "proof_hash")
    readonly_fields = ("incident", "created_at")

    def has_add_permission(self, request):
        return False
