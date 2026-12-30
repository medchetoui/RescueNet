from typing import TYPE_CHECKING, ClassVar
import uuid
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

if TYPE_CHECKING:
    from apps.teams.models import RescueTeam


class Role(models.Model):
    CITIZEN = "citizen"
    COORDINATOR = "coordinator"
    TEAM_MEMBER = "team"
    ADMIN = "admin"
    INSURER = "insurer"

    CODE_CHOICES = [
        (CITIZEN, "Citoyen inscrit"),
        (COORDINATOR, "Coordinateur"),
        (TEAM_MEMBER, "Équipe d'intervention"),
        (ADMIN, "Administrateur"),
        (INSURER, "Assurance"),
    ]

    code = models.CharField(max_length=32, unique=True, choices=CODE_CHOICES)
    label = models.CharField(max_length=64)
    permissions = models.JSONField(default=list, blank=True)

    class Meta:
        verbose_name = "Rôle"
        verbose_name_plural = "Rôles"
        ordering = ["code"]

    def __str__(self) -> str:
        return f"{self.label} ({self.code})"


class Zone(models.Model):
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    city = models.CharField(max_length=80, default="Casablanca")
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Zone"
        verbose_name_plural = "Zones"
        ordering = ["city", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.city})"


class UserManager(BaseUserManager["User"]):
    @classmethod
    def normalize_email(cls, email: str | None) -> str:
        return (email or "").strip().lower()

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("L'adresse courriel est obligatoire.")
        email = self.normalize_email(email)
        role = extra_fields.pop("role", None)
        if role is None:
            role, _ = Role.objects.get_or_create(
                code=Role.CITIZEN,
                defaults={"label": "Citoyen inscrit", "permissions": []},
            )
        user = self.model(email=email, role=role, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        role, _ = Role.objects.get_or_create(
            code=Role.ADMIN,
            defaults={"label": "Administrateur", "permissions": ["*"]},
        )
        extra_fields["role"] = role
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    display_name = models.CharField(max_length=120, blank=True)
    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="users")
    zone = models.ForeignKey(
        Zone, null=True, blank=True, on_delete=models.SET_NULL, related_name="users"
    )
    team = models.ForeignKey(
        "teams.RescueTeam",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="members",
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_suspended = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    if TYPE_CHECKING:
        role_id: int
        zone_id: int | None
        team_id: uuid.UUID | None

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: ClassVar[list[str]] = []

    objects = UserManager()

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        self.email = (self.email or "").strip().lower()
        super().save(*args, **kwargs)

    @property
    def role_code(self) -> str:
        return self.role.code if self.role_id else Role.CITIZEN

    def __str__(self) -> str:
        return self.display_name or self.email


class RevokedToken(models.Model):
    jti = models.CharField(max_length=64, unique=True, db_index=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="revoked_tokens")
    revoked_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    reason = models.CharField(max_length=120, default="logout")

    class Meta:
        verbose_name = "Jeton révoqué"
        verbose_name_plural = "Jetons révoqués"
        ordering = ["-revoked_at"]

    def __str__(self) -> str:
        return f"{self.jti} ({self.reason})"


class AppConfiguration(models.Model):
    key = models.CharField(max_length=64, unique=True)
    value = models.JSONField(default=dict)
    description = models.CharField(max_length=255, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuration applicative"
        verbose_name_plural = "Configurations applicatives"
        ordering = ["key"]

    def __str__(self) -> str:
        return self.key