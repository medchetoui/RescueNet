from datetime import datetime, timezone as dt_timezone
from rest_framework import permissions, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from apps.accounts.models import RevokedToken, Zone
from apps.accounts.permissions import IsActiveAccount
from apps.accounts.serializers import (
    ProfileUpdateSerializer,
    RegisterCitizenSerializer,
    SessionLoginSerializer,
    UserProfileSerializer,
    ZoneSerializer,
)
from apps.audit.models import AuditLog
from apps.audit.services import log_audit_event


class AccountRegisterView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_attempts"

    def post(self, request):
        serializer = RegisterCitizenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_audit_event(
            action="account_registered",
            target_type="User",
            target_id=str(user.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=user,
            request=request,
        )
        return Response(
            UserProfileSerializer(user).data,
            status=status.HTTP_201_CREATED,
        )


class SessionLoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_attempts"

    def post(self, request):
        serializer = SessionLoginSerializer(data=request.data)
        if not serializer.is_valid():
            log_audit_event(
                action="session_login_failed",
                target_type="User",
                target_id="",
                result=AuditLog.RESULT_DENIED,
                request=request,
            )
            return Response(
                {
                    "error": {
                        "code": "authentication_failed",
                        "message": "Identifiants invalides ou compte indisponible.",
                    }
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        user = serializer.validated_data["user"]
        log_audit_event(
            action="session_login",
            target_type="User",
            target_id=str(user.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=user,
            request=request,
        )
        return Response(
            {
                "access": serializer.validated_data["access"],
                "refresh": serializer.validated_data["refresh"],
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class SessionRefreshView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_attempts"

    def post(self, request):
        raw_refresh = request.data.get("refresh")
        if not raw_refresh:
            return Response(
                {"error": {"code": "validation_error", "message": "Jeton de rafraîchissement requis."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token_obj = RefreshToken(raw_refresh)
            jti = str(token_obj.get("jti", ""))
            if jti and RevokedToken.objects.filter(jti=jti).exists():
                raise AuthenticationFailed("Session révoquée.")
        except TokenError:
            return Response(
                {"error": {"code": "invalid_token", "message": "Jeton invalide ou expiré."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = TokenRefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class CurrentSessionView(APIView):
    permission_classes = [IsActiveAccount]

    def delete(self, request):
        user = request.user
        token = request.auth
        if token is not None:
            jti = token.get("jti")
            exp = token.get("exp")
            expires_at = (
                datetime.fromtimestamp(exp, tz=dt_timezone.utc) if exp else None
            )
            if jti:
                RevokedToken.objects.get_or_create(
                    jti=str(jti),
                    defaults={
                        "user": user,
                        "expires_at": expires_at,
                        "reason": "logout",
                    },
                )

        # Révoquer aussi le refresh token s'il est fourni
        raw_refresh = request.data.get("refresh") if isinstance(request.data, dict) else None
        if raw_refresh:
            try:
                rt = RefreshToken(raw_refresh)
                r_jti = rt.get("jti")
                r_exp = rt.get("exp")
                if r_jti:
                    RevokedToken.objects.get_or_create(
                        jti=str(r_jti),
                        defaults={
                            "user": user,
                            "expires_at": datetime.fromtimestamp(r_exp, tz=dt_timezone.utc)
                            if r_exp
                            else None,
                            "reason": "logout_refresh",
                        },
                    )
            except TokenError:
                pass

        log_audit_event(
            action="session_revoked",
            target_type="User",
            target_id=str(user.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=user,
            request=request,
        )
        return Response({"detail": "Session révoquée."}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.update(request.user, serializer.validated_data)
        log_audit_event(
            action="profile_updated",
            target_type="User",
            target_id=str(user.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=user,
            request=request,
        )
        return Response(UserProfileSerializer(user).data)


class ZoneListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        zones = Zone.objects.filter(is_active=True)
        return Response(ZoneSerializer(zones, many=True).data)
