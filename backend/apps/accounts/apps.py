from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.accounts"
    verbose_name = "Comptes, rôles et zones"

    def ready(self):
        import apps.accounts.schema  # noqa: F401
