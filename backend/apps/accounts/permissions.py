from rest_framework.permissions import BasePermission
from apps.accounts.models import Role


def _has_role(user, *roles: str) -> bool:
    if not user or not user.is_authenticated:
        return False
    if not user.is_active or user.is_suspended:
        return False
    return user.role_code in roles


class IsActiveAccount(BasePermission):
    message = "Authentification requise avec un compte actif."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and not user.is_suspended
        )


class IsCoordinator(BasePermission):
    message = "Accès réservé aux coordinateurs habilités."

    def has_permission(self, request, view):
        return _has_role(request.user, Role.COORDINATOR)


class IsTeamMember(BasePermission):
    message = "Accès réservé aux membres d'équipe d'intervention."

    def has_permission(self, request, view):
        return _has_role(request.user, Role.TEAM_MEMBER) and request.user.team_id is not None


class IsCoordinatorOrAdmin(BasePermission):
    message = "Accès réservé à la coordination ou à l'administration."

    def has_permission(self, request, view):
        return _has_role(request.user, Role.COORDINATOR, Role.ADMIN)


class IsAdminRole(BasePermission):
    message = "Accès réservé à l'administrateur."

    def has_permission(self, request, view):
        return _has_role(request.user, Role.ADMIN)
