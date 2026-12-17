from django.contrib import admin
from apps.contacts.models import IncidentContact, ServiceProvider


@admin.register(ServiceProvider)
class ServiceProviderAdmin(admin.ModelAdmin):
    list_display = (
        "display_name",
        "service_category",
        "zone",
        "verification_status",
        "phone_number",
        "last_verified_at",
        "is_active",
    )
    list_filter = ("service_category", "verification_status", "zone", "is_active")
    search_fields = ("display_name", "verification_source")


@admin.register(IncidentContact)
class IncidentContactAdmin(admin.ModelAdmin):
    list_display = ("incident", "service_provider", "channel", "action_status", "created_at")
    list_filter = ("channel", "action_status")
    readonly_fields = ("id", "created_at")
