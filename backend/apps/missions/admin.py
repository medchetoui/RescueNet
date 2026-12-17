from django.contrib import admin
from apps.missions.models import Intervention, MissionEvent


@admin.register(Intervention)
class InterventionAdmin(admin.ModelAdmin):
    list_display = ("incident", "team", "status", "requested_at", "assigned_at", "accepted_at", "completed_at")
    list_filter = ("status", "team")
    readonly_fields = ("id", "requested_at", "assigned_at", "accepted_at", "completed_at", "version")


@admin.register(MissionEvent)
class MissionEventAdmin(admin.ModelAdmin):
    list_display = ("intervention", "event_type", "source", "author", "server_timestamp")
    list_filter = ("event_type", "source")
    readonly_fields = ("intervention", "author", "event_type", "source", "server_timestamp")
