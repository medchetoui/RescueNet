from django.contrib import admin
from apps.teams.models import RescueTeam


@admin.register(RescueTeam)
class RescueTeamAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "zone", "internal_status", "is_active", "updated_at")
    list_filter = ("zone", "internal_status", "is_active")
    search_fields = ("code", "name")
