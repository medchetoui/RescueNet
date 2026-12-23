import uuid

from django.conf import settings
from django.db import models


class InsuranceClaim(models.Model):
    """Dossier d'assurance fictif lié à un accident de circulation."""

    STATUS_PENDING = "pending"
    STATUS_DISPATCHED = "dispatched"
    STATUS_CONSTAT_DONE = "constat_done"
    STATUS_CLOSED = "closed"

    STATUS_CHOICES = [
        (STATUS_PENDING, "En attente"),
        (STATUS_DISPATCHED, "Constatateur envoyé"),
        (STATUS_CONSTAT_DONE, "Constat effectué"),
        (STATUS_CLOSED, "Dossier clôturé"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(
        "incidents.Incident",
        on_delete=models.CASCADE,
        related_name="insurance_claims",
    )
    company_name = models.CharField(max_length=120)
    insurer_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="insurance_claims",
    )
    constatateur_name = models.CharField(max_length=120, blank=True, default="")
    status = models.CharField(
        max_length=16, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True
    )
    notes = models.TextField(max_length=2000, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Dossier d'assurance"
        verbose_name_plural = "Dossiers d'assurance"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.company_name} - {self.get_status_display()}"
