import uuid
from typing import TYPE_CHECKING
from django.conf import settings
from django.db import models
from django.db.models import Q


class Intervention(models.Model):
    STATUS_REQUESTED = "requested"
    STATUS_ASSIGNED = "assigned"
    STATUS_ACCEPTED = "accepted"
    STATUS_EN_ROUTE = "en_route"
    STATUS_ON_SCENE = "on_scene"
    STATUS_TRANSPORTING = "transporting"
    # Kept for clients using the original, less detailed mission workflow.
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_COMPLETED = "completed"
    STATUS_CANCELLED = "cancelled"

    STATUS_CHOICES = [
        (STATUS_REQUESTED, "Intervention demandée"),
        (STATUS_ASSIGNED, "Équipe affectée"),
        (STATUS_ACCEPTED, "Prise en charge acceptée"),
        (STATUS_EN_ROUTE, "Équipe en route"),
        (STATUS_ON_SCENE, "Équipe arrivée sur place"),
        (STATUS_TRANSPORTING, "Transport vers l’hôpital"),
        (STATUS_IN_PROGRESS, "Intervention en cours"),
        (STATUS_COMPLETED, "Intervention terminée"),
        (STATUS_CANCELLED, "Annulée"),
    ]

    ASSIGNED_STATUSES = [
        STATUS_ASSIGNED,
        STATUS_ACCEPTED,
        STATUS_EN_ROUTE,
        STATUS_ON_SCENE,
        STATUS_TRANSPORTING,
        STATUS_IN_PROGRESS,
    ]
    ACTIVE_STATUSES = [STATUS_REQUESTED, *ASSIGNED_STATUSES]
    NEXT_STATUS = {
        STATUS_ASSIGNED: STATUS_ACCEPTED,
        STATUS_ACCEPTED: STATUS_EN_ROUTE,
        STATUS_EN_ROUTE: STATUS_ON_SCENE,
        STATUS_ON_SCENE: STATUS_TRANSPORTING,
        STATUS_TRANSPORTING: STATUS_COMPLETED,
    }

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(
        "incidents.Incident", on_delete=models.CASCADE, related_name="interventions"
    )
    team = models.ForeignKey(
        "teams.RescueTeam",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="missions",
    )
    status = models.CharField(
        max_length=24, choices=STATUS_CHOICES, default=STATUS_REQUESTED, db_index=True
    )
    instructions = models.TextField(blank=True, default="")
    final_observations = models.TextField(blank=True, default="")
    requested_at = models.DateTimeField(auto_now_add=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    version = models.PositiveIntegerField(default=1)

    if TYPE_CHECKING:
        incident_id: uuid.UUID
        team_id: uuid.UUID | None
        events: models.Manager["MissionEvent"]

    class Meta:
        verbose_name = "Intervention / Mission"
        verbose_name_plural = "Interventions / Missions"
        ordering = ["-requested_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["incident"],
                condition=Q(
                    status__in=[
                        "requested",
                        "assigned",
                        "accepted",
                        "en_route",
                        "on_scene",
                        "transporting",
                        "in_progress",
                    ]
                ),
                name="unique_active_mission_per_incident",
            ),
            models.UniqueConstraint(
                fields=["team"],
                condition=Q(
                    team__isnull=False,
                    status__in=[
                        "requested",
                        "assigned",
                        "accepted",
                        "en_route",
                        "on_scene",
                        "transporting",
                        "in_progress",
                    ],
                ),
                name="unique_active_mission_per_team",
            ),
        ]

    def __str__(self) -> str:
        team_name = self.team.name if self.team else "Non affectée"
        return f"Mission {self.incident.reference} — {team_name} ({self.status})"


class MissionEvent(models.Model):
    TYPE_REQUESTED = "requested"
    TYPE_ASSIGNED = "assigned"
    TYPE_ACCEPTED = "accepted"
    TYPE_EN_ROUTE = "en_route"
    TYPE_ON_SCENE = "on_scene"
    TYPE_TRANSPORTING = "transporting"
    TYPE_OBSERVATION = "observation"
    TYPE_COMPLETED = "completed"
    TYPE_COORDINATOR_RECORDED = "coordinator_recorded"
    TYPE_CANCELLED = "cancelled"

    TYPE_CHOICES = [
        (TYPE_REQUESTED, "Demande d'intervention"),
        (TYPE_ASSIGNED, "Affectation d'équipe"),
        (TYPE_ACCEPTED, "Prise en charge acceptée"),
        (TYPE_EN_ROUTE, "Équipe en route"),
        (TYPE_ON_SCENE, "Équipe arrivée sur place"),
        (TYPE_TRANSPORTING, "Transport vers l’hôpital"),
        (TYPE_OBSERVATION, "Observation"),
        (TYPE_COMPLETED, "Fin confirmée"),
        (TYPE_COORDINATOR_RECORDED, "Consigné par coordinateur"),
        (TYPE_CANCELLED, "Annulée"),
    ]

    SOURCE_TEAM = "team"
    SOURCE_COORDINATOR = "coordinator"
    SOURCE_SYSTEM = "system"

    SOURCE_CHOICES = [
        (SOURCE_TEAM, "Équipe"),
        (SOURCE_COORDINATOR, "Coordinateur"),
        (SOURCE_SYSTEM, "Système"),
    ]

    intervention = models.ForeignKey(
        Intervention, on_delete=models.CASCADE, related_name="events"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="mission_events",
    )
    event_type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    note = models.TextField(blank=True, default="")
    source = models.CharField(
        max_length=24, choices=SOURCE_CHOICES, default=SOURCE_TEAM
    )
    server_timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    if TYPE_CHECKING:
        intervention_id: uuid.UUID

    class Meta:
        verbose_name = "Événement de mission"
        verbose_name_plural = "Événements de mission"
        ordering = ["server_timestamp", "id"]

    def __str__(self) -> str:
        return f"{self.intervention_id} — {self.event_type}"
