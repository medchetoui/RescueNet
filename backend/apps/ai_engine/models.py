import uuid
from django.conf import settings
from django.db import models


class AIAnalysis(models.Model):
    STATUS_PENDING = "pending"
    STATUS_COMPLETED = "completed"
    STATUS_UNAVAILABLE = "unavailable"
    STATUS_NOT_APPLICABLE = "not_applicable"
    STATUS_OBSOLETE = "obsolete"

    STATUS_CHOICES = [
        (STATUS_PENDING, "En attente"),
        (STATUS_COMPLETED, "Disponible"),
        (STATUS_UNAVAILABLE, "Avis indisponible"),
        (STATUS_NOT_APPLICABLE, "Analyse non applicable"),
        (STATUS_OBSOLETE, "Avis obsolète"),
    ]

    HUMAN_PENDING = "pending"
    HUMAN_ACCEPTED = "accepted"
    HUMAN_MODIFIED = "modified"
    HUMAN_REJECTED = "rejected"

    HUMAN_DECISION_CHOICES = [
        (HUMAN_PENDING, "En attente de revue"),
        (HUMAN_ACCEPTED, "Accepté"),
        (HUMAN_MODIFIED, "Modifié"),
        (HUMAN_REJECTED, "Rejeté"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(
        "incidents.Incident", on_delete=models.CASCADE, related_name="ai_analyses"
    )
    model_name = models.CharField(max_length=120)
    source_description_version = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=24, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True
    )
    suggested_category = models.CharField(max_length=64, blank=True, default="")
    known_facts = models.JSONField(default=list, blank=True)
    unknown_information = models.JSONField(default=list, blank=True)
    indicative_priority = models.CharField(max_length=32, blank=True, default="")
    justification = models.TextField(blank=True, default="")
    summary = models.TextField(blank=True, default="")
    suggested_service_categories = models.JSONField(default=list, blank=True)
    warnings = models.JSONField(default=list, blank=True)
    raw_validated_json = models.JSONField(null=True, blank=True)
    error_reason = models.CharField(max_length=255, blank=True, default="")
    attempt_count = models.PositiveIntegerField(default=0)
    human_decision = models.CharField(
        max_length=24, choices=HUMAN_DECISION_CHOICES, default=HUMAN_PENDING
    )
    human_decision_note = models.TextField(blank=True, default="")
    human_modified_payload = models.JSONField(null=True, blank=True)
    human_decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="ai_decisions",
    )
    human_decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Analyse IA"
        verbose_name_plural = "Analyses IA"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Analyse {self.incident.reference} ({self.status})"
