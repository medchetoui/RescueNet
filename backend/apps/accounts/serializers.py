from django.contrib.auth import authenticate, password_validation
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from apps.accounts.models import Role, User, Zone

FORBIDDEN_PRIVILEGED_FIELDS = {
    "role",
    "role_id",
    "is_staff",
    "is_superuser",
    "is_active",
    "is_suspended",
    "zone",
    "zone_id",
    "team",
    "team_id",
}


class ZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Zone
        fields = ("id", "code", "name", "city")


class UserProfileSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source="role_code", read_only=True)
    role_label = serializers.CharField(source="role.label", read_only=True)
    zone = ZoneSerializer(read_only=True)
    team = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "display_name",
            "role",
            "role_label",
            "zone",
            "team",
            "created_at",
        )
        read_only_fields = fields

    def get_team(self, obj: User):
        if not obj.team:
            return None
        return {
            "id": str(obj.team.id),
            "code": obj.team.code,
            "name": obj.team.name,
            "internal_status": obj.team.internal_status,
        }


class RegisterCitizenSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)
    display_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        raw_input = getattr(self, "initial_data", {}) or {}
        forbidden = FORBIDDEN_PRIVILEGED_FIELDS.intersection(raw_input.keys())
        if forbidden:
            raise serializers.ValidationError(
                {f: "Champ non autorisé lors de l'inscription." for f in sorted(forbidden)}
            )

        email = attrs["email"].strip().lower()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError({"email": "Un compte existe déjà avec ce courriel."})

        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Les mots de passe ne correspondent pas."}
            )

        password_validation.validate_password(attrs["password"])
        attrs["email"] = email
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")
        role, _ = Role.objects.get_or_create(
            code=Role.CITIZEN,
            defaults={"label": "Citoyen inscrit", "permissions": []},
        )
        return User.objects.create_user(
            email=validated_data["email"],
            password=password,
            display_name=validated_data.get("display_name", "").strip(),
            role=role,
        )


class SessionLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        user = authenticate(email=email, password=password)
        if not isinstance(user, User):
            # Vérifier si un compte suspendu existe pour journaliser sans fuite côté message
            existing = User.objects.filter(email=email).first()
            if existing and existing.is_suspended:
                raise serializers.ValidationError(
                    {"detail": "Ce compte est suspendu. Veuillez contacter l'administrateur."}
                )
            raise serializers.ValidationError({"detail": "Identifiants invalides."})

        if not user.is_active or user.is_suspended:
            raise serializers.ValidationError(
                {"detail": "Ce compte est inactif ou suspendu."}
            )

        refresh = RefreshToken.for_user(user)
        attrs["user"] = user
        attrs["refresh"] = str(refresh)
        attrs["access"] = str(refresh.access_token)
        return attrs


class ProfileUpdateSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    email = serializers.EmailField(required=False)
    current_password = serializers.CharField(write_only=True, required=False, allow_blank=False)
    new_password = serializers.CharField(write_only=True, required=False, min_length=8)
    new_password_confirm = serializers.CharField(write_only=True, required=False, min_length=8)

    def validate(self, attrs):
        raw_input = getattr(self, "initial_data", {}) or {}
        forbidden = FORBIDDEN_PRIVILEGED_FIELDS.intersection(raw_input.keys())
        if forbidden:
            raise serializers.ValidationError(
                {f: "Modification de champ privilégié interdite." for f in sorted(forbidden)}
            )

        user: User = self.context["request"].user
        changing_email = "email" in attrs and attrs["email"].strip().lower() != user.email
        changing_password = "new_password" in attrs

        if changing_email or changing_password:
            current_pw = attrs.get("current_password")
            if not current_pw or not user.check_password(current_pw):
                raise serializers.ValidationError(
                    {"current_password": "Le mot de passe actuel est requis et doit être exact."}
                )

        if changing_email:
            new_email = attrs["email"].strip().lower()
            if User.objects.filter(email=new_email).exclude(pk=user.pk).exists():
                raise serializers.ValidationError({"email": "Ce courriel est déjà utilisé."})
            attrs["email"] = new_email

        if changing_password:
            if attrs.get("new_password") != attrs.get("new_password_confirm"):
                raise serializers.ValidationError(
                    {"new_password_confirm": "Les nouveaux mots de passe ne correspondent pas."}
                )
            password_validation.validate_password(attrs["new_password"], user=user)

        return attrs

    def update(self, instance: User, validated_data):
        if "display_name" in validated_data:
            instance.display_name = validated_data["display_name"].strip()
        if "email" in validated_data:
            instance.email = validated_data["email"]
        if "new_password" in validated_data:
            instance.set_password(validated_data["new_password"])
        instance.save()
        return instance
