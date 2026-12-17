import uuid
from django.conf import settings
from django.db import models


class Notification(models.Model):
    CHANNEL_INTERNAL = "internal"
    CHANNEL_CHOICES = [(CHANNEL_INTERNAL, "Interne (in-app)")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    incident = models.ForeignKey(
        "incidents.Incident",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    event_type = models.CharField(max_length=64)
    title = models.CharField(max_length=150)
    message = models.TextField()
    channel = models.CharField(
        max_length=24, choices=CHANNEL_CHOICES, default=CHANNEL_INTERNAL
    )
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "Notification interne"
        verbose_name_plural = "Notifications internes"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.recipient.email} — {self.title}"
