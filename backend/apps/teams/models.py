import uuid
from django.db import models


class RescueTeam(models.Model):
    TEAM_TYPE_AMBULANCE = "ambulance"
    TEAM_TYPE_FIRE = "fire"
    TEAM_TYPE_RESCUE = "rescue"

    TEAM_TYPE_CHOICES = [
        (TEAM_TYPE_AMBULANCE, "Ambulance"),
        (TEAM_TYPE_FIRE, "Incendie"),
        (TEAM_TYPE_RESCUE, "Secours"),
    ]

    STATUS_AVAILABLE = "available"
    STATUS_BUSY = "busy"
    STATUS_UNAVAILABLE = "unavailable"

    STATUS_CHOICES = [
        (STATUS_AVAILABLE, "Disponible"),
        (STATUS_BUSY, "En mission"),
        (STATUS_UNAVAILABLE, "Indisponible"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    team_type = models.CharField(
        max_length=16,
        choices=TEAM_TYPE_CHOICES,
        default=TEAM_TYPE_RESCUE,
    )
    zone = models.ForeignKey(
        "accounts.Zone",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="teams",
    )
    internal_status = models.CharField(
        max_length=24, choices=STATUS_CHOICES, default=STATUS_AVAILABLE
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Équipe d'intervention"
        verbose_name_plural = "Équipes d'intervention"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.get_internal_status_display()})"
