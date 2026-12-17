import logging
from typing import Any
from apps.audit.models import AuditLog

logger = logging.getLogger("rescuenet.audit")

SENSITIVE_KEYS = {
    "password",
    "current_password",
    "new_password",
    "token",
    "access",
    "refresh",
    "tracking_secret",
    "proof_hash",
    "description",
    "additional_info",
    "authorization",
}


def sanitize_audit_details(details: dict | None) -> dict[str, Any]:
    if not details:
        return {}
    clean: dict[str, Any] = {}
    for k, v in details.items():
        if str(k).lower() in SENSITIVE_KEYS:
            clean[k] = "[REDACTED]"
        elif isinstance(v, dict):
            clean[k] = sanitize_audit_details(v)
        else:
            clean[k] = v
    return clean


def get_client_ip(request) -> str | None:
    if not request:
        return None
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit_event(
    *,
    action: str,
    target_type: str,
    target_id: str = "",
    result: str = AuditLog.RESULT_SUCCESS,
    actor=None,
    request=None,
    details: dict | None = None,
) -> AuditLog:
    actor_obj = actor if (actor and getattr(actor, "is_authenticated", False)) else None
    actor_role = getattr(actor_obj, "role_code", "guest") if actor_obj else "guest"
    safe_details = sanitize_audit_details(details)
    entry = AuditLog.objects.create(
        actor=actor_obj,
        actor_role=actor_role,
        action=action,
        target_type=target_type,
        target_id=target_id,
        result=result,
        ip_address=get_client_ip(request),
        details=safe_details,
    )
    logger.info(
        "audit action=%s target=%s:%s result=%s role=%s",
        action,
        target_type,
        target_id,
        result,
        actor_role,
    )
    return entry
