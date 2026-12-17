import uuid
from django.conf import settings
from django.db import models


class ServiceProvider(models.Model):
    CAT_SECOURS = "secours_competents"
    CAT_POLICE = "police_gendarmerie"
    CAT_PROTECTION = "protection_civile"
    CAT_ASSURANCE = "assurance"
    CAT_ASSISTANCE_AUTO = "assistance_automobile"
    CAT_DEPANNAGE = "depannage"

    CATEGORY_CHOICES = [
        (CAT_SECOURS, "Secours compétents"),
        (CAT_POLICE, "Police / Gendarmerie Royale"),
        (CAT_PROTECTION, "Protection Civile"),
        (CAT_ASSURANCE, "Assurance"),
        (CAT_ASSISTANCE_AUTO, "Assistance automobile"),
        (CAT_DEPANNAGE, "Dépannage"),
    ]

    STATUS_VERIFIED = "verified"
    STATUS_UNVERIFIED = "unverified"
    VERIFICATION_CHOICES = [
        (STATUS_VERIFIED, "Vérifié"),
        (STATUS_UNVERIFIED, "Non vérifié"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service_category = models.CharField(max_length=40, choices=CATEGORY_CHOICES, db_index=True)
    zone = models.ForeignKey(
        "accounts.Zone",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="service_providers",
    )
    display_name = models.CharField(max_length=150)
    # Ne jamais inventer de numéro : vide si non vérifié.
    phone_number = models.CharField(max_length=32, blank=True, default="")
    verification_source = models.CharField(max_length=200, blank=True, default="")
    last_verified_at = models.DateField(null=True, blank=True)
    verification_status = models.CharField(
        max_length=20, choices=VERIFICATION_CHOICES, default=STATUS_UNVERIFIED
    )
    notes = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Contact d'annuaire"
        verbose_name_plural = "Annuaire des contacts"
        ordering = ["service_category", "display_name"]

    @property
    def display_contact_label(self) -> str:
        if self.verification_status == self.STATUS_VERIFIED and self.phone_number:
            return self.phone_number
        return "Contact non vérifié"

    def __str__(self) -> str:
        return f"{self.display_name} ({self.get_service_category_display()})"


class IncidentContact(models.Model):
    CHANNEL_DIALER = "dialer"
    CHANNEL_SHARE = "share"
    CHANNEL_CHOICES = [
        (CHANNEL_DIALER, "Composeur téléphonique"),
        (CHANNEL_SHARE, "Partage manuel"),
    ]

    ACTION_DIALER_OPENED = "composeur_ouvert"
    ACTION_SHARE_LAUNCHED = "partage_lance"
    ACTION_USER_CONFIRMED = "contact_confirme"

    ACTION_CHOICES = [
        (ACTION_DIALER_OPENED, "Composeur ouvert"),
        (ACTION_SHARE_LAUNCHED, "Partage lancé"),
        (ACTION_USER_CONFIRMED, "Contact confirmé par l'utilisateur"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(
        "incidents.Incident", on_delete=models.CASCADE, related_name="contacts"
    )
    service_provider = models.ForeignKey(
        ServiceProvider,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="incident_contacts",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="incident_contacts",
    )
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES)
    action_status = models.CharField(max_length=32, choices=ACTION_CHOICES)
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Trace de contact"
        verbose_name_plural = "Traces de contacts"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.incident.reference} — {self.action_status}"
