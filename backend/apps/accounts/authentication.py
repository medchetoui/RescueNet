from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.accounts.models import RevokedToken


class RevocableJWTAuthentication(JWTAuthentication):
    """
    Authentification JWT vérifiant la révocation explicite (jti),
    la suspension du compte et l'état actif côté serveur (EF-04, EF-05, ENF-01).
    """

    def get_user(self, validated_token):
        jti = validated_token.get("jti")
        if jti and RevokedToken.objects.filter(jti=str(jti)).exists():
            raise AuthenticationFailed(
                "Session révoquée. Veuillez vous reconnecter.",
                code="token_revoked",
            )
        user = super().get_user(validated_token)
        if not user.is_active or user.is_suspended:
            raise AuthenticationFailed(
                "Compte inactif ou suspendu.",
                code="account_suspended",
            )
        return user
