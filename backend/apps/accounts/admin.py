from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from apps.accounts.models import AppConfiguration, RevokedToken, Role, User, Zone

admin.site.site_header = "RescueNet — Administration interne"
admin.site.site_title = "RescueNet Admin"
admin.site.index_title = "Gestion des référentiels, accès et rétention"


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("code", "label")
    search_fields = ("code", "label")


@admin.register(Zone)
class ZoneAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "city", "is_active")
    list_filter = ("city", "is_active")
    search_fields = ("code", "name", "city")


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("email", "display_name", "role", "zone", "team", "is_active", "is_suspended")
    list_filter = ("role", "zone", "is_active", "is_suspended")
    search_fields = ("email", "display_name")
    ordering = ("-created_at",)
    fieldsets = (
        ("Identité", {"fields": ("email", "password", "display_name")}),
        ("Rôle et affectation interne", {"fields": ("role", "zone", "team")}),
        ("Statut et autorisations", {"fields": ("is_active", "is_suspended", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login",)}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "display_name", "role", "zone", "team", "password1", "password2"),
            },
        ),
    )


@admin.register(RevokedToken)
class RevokedTokenAdmin(admin.ModelAdmin):
    list_display = ("jti", "user", "reason", "revoked_at", "expires_at")
    list_filter = ("reason",)
    search_fields = ("jti", "user__email")
    readonly_fields = ("jti", "user", "revoked_at", "expires_at", "reason")


@admin.register(AppConfiguration)
class AppConfigurationAdmin(admin.ModelAdmin):
    list_display = ("key", "description", "updated_at")
    search_fields = ("key", "description")
