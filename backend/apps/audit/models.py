from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    RESULT_SUCCESS = "success"
    RESULT_DENIED = "denied"
    RESULT_CONFLICT = "conflict"
    RESULT_ERROR = "error"

    RESULT_CHOICES = [
        (RESULT_SUCCESS, "Succès"),
        (RESULT_DENIED, "Refusé"),
        (RESULT_CONFLICT, "Conflit"),
        (RESULT_ERROR, "Erreur"),
    ]

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_logs",
    )
    actor_role = models.CharField(max_length=32, blank=True)
    action = models.CharField(max_length=80, db_index=True)
    target_type = models.CharField(max_length=64)
    target_id = models.CharField(max_length=64, blank=True)
    result = models.CharField(max_length=24, choices=RESULT_CHOICES, default=RESULT_SUCCESS)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "Journal d'audit"
        verbose_name_plural = "Journaux d'audit"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.created_at}] {self.action} ({self.result})"
