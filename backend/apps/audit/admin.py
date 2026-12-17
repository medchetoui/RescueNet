from datetime import timedelta
from django.contrib import admin, messages
from django.utils import timezone
from apps.audit.models import AuditLog


@admin.action(description="Purger les journaux de plus de 14 jours")
def purge_old_audit_logs(modeladmin, request, queryset):
    cutoff = timezone.now() - timedelta(days=14)
    deleted, _ = queryset.filter(created_at__lt=cutoff).delete()
    modeladmin.message_user(request, f"{deleted} entrée(s) d'audit purgée(s).", messages.SUCCESS)


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "action", "actor_role", "target_type", "target_id", "result")
    list_filter = ("result", "actor_role", "target_type")
    search_fields = ("action", "target_id")
    readonly_fields = ("actor", "actor_role", "action", "target_type", "target_id", "result", "ip_address", "details", "created_at")
    actions = [purge_old_audit_logs]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
