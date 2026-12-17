from drf_spectacular.extensions import OpenApiAuthenticationExtension


class RevocableJWTAuthScheme(OpenApiAuthenticationExtension):
    target_class = "apps.accounts.authentication.RevocableJWTAuthentication"
    name = "BearerJWT"

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }
