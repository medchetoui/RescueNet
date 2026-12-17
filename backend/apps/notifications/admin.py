from django.contrib import admin
from apps.notifications.models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("recipient", "incident", "event_type", "title", "is_read", "created_at")
    list_filter = ("event_type", "is_read", "channel")
    readonly_fields = ("id", "created_at", "read_at")
