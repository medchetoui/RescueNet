from rest_framework.views import exception_handler


def rescuenet_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return response

    code = getattr(exc, "default_code", "error")
    if isinstance(response.data, dict) and "detail" in response.data:
        detail = response.data["detail"]
        error_code = getattr(detail, "code", code)
        response.data = {
            "error": {
                "code": str(error_code),
                "message": str(detail),
            }
        }
    elif isinstance(response.data, dict):
        response.data = {
            "error": {
                "code": "validation_error",
                "message": "Données invalides. Veuillez vérifier les champs signalés.",
                "fields": response.data,
            }
        }
    elif isinstance(response.data, list):
        response.data = {
            "error": {
                "code": str(code),
                "message": " ".join(str(x) for x in response.data),
            }
        }
    return response
