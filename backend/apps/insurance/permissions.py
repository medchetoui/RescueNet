from rest_framework.permissions import BasePermission

from apps.accounts.models import Role


class IsCoordinatorOrInsurer(BasePermission):
    message = "Accès réservé à la coordination et à l'assurance."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if not user.is_active or user.is_suspended:
            return False
        return user.role_code in (Role.COORDINATOR, Role.INSURER)
