import hashlib
import hmac
import secrets
import uuid
from typing import TYPE_CHECKING, Any
from django.conf import settings
from django.db import models
from django.db.models import Q

if TYPE_CHECKING:
    from apps.ai_engine.models import AIAnalysis
    from apps.missions.models import Intervention


class IncidentType(models.Model):
    CIRCULATION = "circulation"
    INCENDIE = "incendie"
    INONDATION = "inondation"
    ACCIDENT_DOMESTIQUE = "accident_domestique"
    URGENCE_MEDICALE = "urgence_medicale"
    AUTRE_DANGER = "autre_danger"

    CODE_CHOICES = [
        (CIRCULATION, "Circulation"),
        (INCENDIE, "Incendie"),
        (INONDATION, "Inondation"),
        (ACCIDENT_DOMESTIQUE, "Accident domestique"),
        (URGENCE_MEDICALE, "Urgence médicale"),
        (AUTRE_DANGER, "Autre danger"),
    ]

    code = models.CharField(max_length=32, unique=True, choices=CODE_CHOICES)
    label = models.CharField(max_length=80)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Catégorie d'incident"
        verbose_name_plural = "Catégories d'incident"
        ordering = ["id"]

    def __str__(self) -> str:
        return self.label


class Incident(models.Model):
    CAPACITY_VICTIME = "victime"
    CAPACITY_TEMOIN = "temoin"
    CAPACITY_TIERS = "tiers"

    CAPACITY_CHOICES = [
        (CAPACITY_VICTIME, "Victime"),
        (CAPACITY_TEMOIN, "Témoin"),
        (CAPACITY_TIERS, "Tiers"),
    ]

    INJURIES_OUI = "oui"
    INJURIES_NON = "non"
    INJURIES_INCONNU = "inconnu"

    INJURIES_CHOICES = [
        (INJURIES_OUI, "Oui"),
        (INJURIES_NON, "Non"),
        (INJURIES_INCONNU, "Inconnu"),
    ]

    DANGER_FAIBLE = "faible"
    DANGER_MODERE = "modere"
    DANGER_ELEVE = "eleve"
    DANGER_INCONNU = "inconnu"

    DANGER_CHOICES = [
        (DANGER_FAIBLE, "Faible"),
        (DANGER_MODERE, "Modéré"),
        (DANGER_ELEVE, "Élevé"),
        (DANGER_INCONNU, "Inconnu"),
    ]

    STATUS_NOUVEAU = "nouveau"
    STATUS_EN_VERIFICATION = "en_verification"
    STATUS_INTERVENTION_DEMANDEE = "intervention_demandee"
    STATUS_EQUIPE_AFFECTEE = "equipe_affectee"
    STATUS_INTERVENTION_EN_COURS = "intervention_en_cours"
    STATUS_INTERVENTION_TERMINEE = "intervention_terminee"
    STATUS_CLOTURE = "cloture"
    STATUS_REJETE = "rejete"
    STATUS_DOUBLON = "doublon"

    STATUS_CHOICES = [
        (STATUS_NOUVEAU, "Nouveau signalement"),
        (STATUS_EN_VERIFICATION, "En cours de vérification"),
        (STATUS_INTERVENTION_DEMANDEE, "Intervention demandée"),
        (STATUS_EQUIPE_AFFECTEE, "Équipe affectée"),
        (STATUS_INTERVENTION_EN_COURS, "Intervention en cours"),
        (STATUS_INTERVENTION_TERMINEE, "Intervention terminée"),
        (STATUS_CLOTURE, "Incident clôturé"),
        (STATUS_REJETE, "Signalement rejeté"),
        (STATUS_DOUBLON, "Doublon"),
    ]

    ACTIVE_STATUSES = {
        STATUS_NOUVEAU,
        STATUS_EN_VERIFICATION,
        STATUS_INTERVENTION_DEMANDEE,
        STATUS_EQUIPE_AFFECTEE,
        STATUS_INTERVENTION_EN_COURS,
        STATUS_INTERVENTION_TERMINEE,
    }
    TERMINAL_STATUSES = {STATUS_CLOTURE, STATUS_REJETE, STATUS_DOUBLON}

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=32, unique=True, db_index=True)
    reporting_capacity = models.CharField(max_length=16, choices=CAPACITY_CHOICES)
    incident_type = models.ForeignKey(
        IncidentType, on_delete=models.PROTECT, related_name="incidents"
    )
    validated_incident_type = models.ForeignKey(
        IncidentType,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="validated_incidents",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reported_incidents",
    )
    parent_incident = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="duplicate_children",
    )
    description = models.TextField(max_length=2000, blank=True, default="")
    additional_info = models.TextField(max_length=500, blank=True, default="")
    description_version = models.PositiveIntegerField(default=1)
    # None signifie « inconnu » ; ne jamais convertir en 0.
    people_count = models.PositiveIntegerField(null=True, blank=True)
    injuries = models.CharField(
        max_length=16, choices=INJURIES_CHOICES, default=INJURIES_INCONNU
    )
    danger_level = models.CharField(
        max_length=16, choices=DANGER_CHOICES, default=DANGER_INCONNU
    )
    status = models.CharField(
        max_length=32, choices=STATUS_CHOICES, default=STATUS_NOUVEAU, db_index=True
    )
    version = models.PositiveIntegerField(default=1)
    idempotency_key = models.CharField(max_length=128, unique=True, db_index=True)
    payload_hash = models.CharField(max_length=64)
    client_created_at = models.DateTimeField(null=True, blank=True)
    received_at = models.DateTimeField(auto_now_add=True, db_index=True)
    intervention_requested_at = models.DateTimeField(null=True, blank=True)
    team_assigned_at = models.DateTimeField(null=True, blank=True)
    mission_accepted_at = models.DateTimeField(null=True, blank=True)
    intervention_completed_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_purged = models.BooleanField(default=False)
    retention_expires_at = models.DateTimeField(null=True, blank=True)
    # Choix du déclarant pour un accident de circulation (AS-MB-01)
    needs_insurance = models.BooleanField(default=False)
    insurance_company = models.CharField(max_length=120, blank=True, default="")

    if TYPE_CHECKING:
        author_id: uuid.UUID | None
        parent_incident_id: uuid.UUID | None
        location: "Location"
        guest_proof: "GuestTrackingProof"
        media_items: Any
        history_events: Any
        duplicate_children: Any
        ai_analyses: Any
        interventions: Any

    class Meta:
        verbose_name = "Incident"
        verbose_name_plural = "Incidents"
        ordering = ["-received_at"]
        indexes = [
            models.Index(fields=["status", "received_at"]),
            models.Index(fields=["incident_type", "status"]),
        ]

    @property
    def effective_incident_type(self) -> IncidentType:
        return self.validated_incident_type or self.incident_type

    def __str__(self) -> str:
        return f"{self.reference} ({self.get_status_display()})"


class GuestTrackingProof(models.Model):
    incident = models.OneToOneField(
        Incident, on_delete=models.CASCADE, related_name="guest_proof"
    )
    salt = models.CharField(max_length=32)
    proof_hash = models.CharField(max_length=128)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Preuve de suivi invité"
        verbose_name_plural = "Preuves de suivi invité"

    @classmethod
    def hash_secret(cls, raw_secret: str, salt: str) -> str:
        key = settings.GUEST_TRACKING_PEPPER.encode("utf-8")
        msg = f"{salt}:{raw_secret}".encode("utf-8")
        return hmac.new(key, msg, hashlib.sha256).hexdigest()

    @classmethod
    def create_for_incident(cls, incident: Incident, raw_secret: str | None = None) -> tuple["GuestTrackingProof", str]:
        secret = raw_secret or secrets.token_urlsafe(24)
        salt = secrets.token_hex(16)
        proof_hash = cls.hash_secret(secret, salt)
        obj = cls.objects.create(incident=incident, salt=salt, proof_hash=proof_hash)
        return obj, secret

    def verify(self, raw_secret: str) -> bool:
        if not raw_secret:
            return False
        expected = self.hash_secret(raw_secret, self.salt)
        return hmac.compare_digest(expected, self.proof_hash)

    def __str__(self) -> str:
        return f"Preuve {self.incident.reference}"


class Location(models.Model):
    SOURCE_GPS = "gps"
    SOURCE_MAP_MANUAL = "map_manual"
    SOURCE_TEXT_ONLY = "text_only"
    SOURCE_COORDINATOR_CORRECTED = "coordinator_corrected"

    SOURCE_CHOICES = [
        (SOURCE_GPS, "GPS automatique confirmé"),
        (SOURCE_MAP_MANUAL, "Sélection manuelle sur carte"),
        (SOURCE_TEXT_ONLY, "Repère textuel uniquement"),
        (SOURCE_COORDINATOR_CORRECTED, "Corrigé par le coordinateur"),
    ]

    incident = models.OneToOneField(
        Incident, on_delete=models.CASCADE, related_name="location"
    )
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    source = models.CharField(
        max_length=32, choices=SOURCE_CHOICES, default=SOURCE_TEXT_ONLY
    )
    accuracy_meters = models.FloatField(null=True, blank=True)
    landmark = models.CharField(max_length=255, blank=True, default="")
    zone = models.ForeignKey(
        "accounts.Zone",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="locations",
    )
    is_confirmed = models.BooleanField(default=False)
    initial_snapshot = models.JSONField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    if TYPE_CHECKING:
        zone_id: int | None

    class Meta:
        verbose_name = "Localisation"
        verbose_name_plural = "Localisations"
        constraints = [
            models.CheckConstraint(
                condition=Q(latitude__isnull=True) | (Q(latitude__gte=-90) & Q(latitude__lte=90)),
                name="location_latitude_range",
            ),
            models.CheckConstraint(
                condition=Q(longitude__isnull=True) | (Q(longitude__gte=-180) & Q(longitude__lte=180)),
                name="location_longitude_range",
            ),
        ]

    @property
    def has_coordinates(self) -> bool:
        return self.latitude is not None and self.longitude is not None

    def __str__(self) -> str:
        if self.has_coordinates:
            return f"{self.latitude}, {self.longitude} ({self.source})"
        return self.landmark or "Sans localisation précise"


class IncidentMedia(models.Model):
    FORMAT_JPEG = "JPEG"
    FORMAT_PNG = "PNG"
    FORMAT_CHOICES = [(FORMAT_JPEG, "JPEG"), (FORMAT_PNG, "PNG")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(
        Incident, on_delete=models.CASCADE, related_name="media_items"
    )
    upload_idempotency_key = models.CharField(max_length=128)
    private_storage_key = models.CharField(max_length=255, unique=True)
    image_format = models.CharField(max_length=10, choices=FORMAT_CHOICES)
    size_bytes = models.PositiveIntegerField()
    sha256_checksum = models.CharField(max_length=64)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Pièce jointe"
        verbose_name_plural = "Pièces jointes"
        ordering = ["uploaded_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["incident", "upload_idempotency_key"],
                name="unique_media_key_per_incident",
            )
        ]

    def __str__(self) -> str:
        return f"{self.incident.reference} — {self.image_format} ({self.size_bytes} o)"


class IncidentHistory(models.Model):
    incident = models.ForeignKey(
        Incident, on_delete=models.CASCADE, related_name="history_events"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="incident_history_entries",
    )
    actor_label = models.CharField(max_length=120)
    action = models.CharField(max_length=64, db_index=True)
    previous_values = models.JSONField(default=dict, blank=True)
    new_values = models.JSONField(default=dict, blank=True)
    reason = models.TextField(blank=True, default="")
    server_timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "Événement d'historique"
        verbose_name_plural = "Historiques d'incidents"
        ordering = ["server_timestamp", "id"]

    def __str__(self) -> str:
        return f"{self.incident.reference} | {self.action} | {self.server_timestamp}"
