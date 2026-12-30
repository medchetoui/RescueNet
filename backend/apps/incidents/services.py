import hashlib
import io
import json
import logging
import os
import uuid
from datetime import timedelta
from pathlib import Path
from typing import Any

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import status
from rest_framework.exceptions import APIException

from apps.accounts.models import Zone
from apps.audit.models import AuditLog
from apps.audit.services import log_audit_event
from apps.incidents.models import (
    GuestTrackingProof,
    Incident,
    IncidentHistory,
    IncidentMedia,
    IncidentType,
    Location,
)
from apps.missions.models import Intervention, MissionEvent
from apps.notifications.models import Notification

logger = logging.getLogger("rescuenet.incidents")


class ConflictError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Conflit de version ou d'état. Veuillez actualiser le dossier."
    default_code = "conflict"


class PayloadTooLargeError(APIException):
    status_code = status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
    default_detail = "Le fichier dépasse la taille maximale autorisée."
    default_code = "payload_too_large"


class UnsupportedMediaError(APIException):
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    default_detail = "Format d'image non supporté. Seuls JPEG et PNG sont acceptés."
    default_code = "unsupported_media_type"


def compute_incident_payload_hash(data: dict) -> str:
    loc = data.get("location") or {}
    canonical = {
        "reporting_capacity": data.get("reporting_capacity"),
        "incident_type": data.get("incident_type"),
        "description": (data.get("description") or "").strip(),
        "additional_info": (data.get("additional_info") or "").strip(),
        "people_count": data.get("people_count"),
        "injuries": data.get("injuries"),
        "danger_level": data.get("danger_level"),
        "location": {
            "latitude": str(loc.get("latitude")) if loc.get("latitude") is not None else None,
            "longitude": str(loc.get("longitude")) if loc.get("longitude") is not None else None,
            "source": loc.get("source"),
            "landmark": (loc.get("landmark") or "").strip(),
            "zone_id": loc.get("zone_id"),
        },
    }
    # Ajouté seulement si demandé : les anciennes empreintes restent identiques
    if data.get("needs_insurance"):
        canonical["insurance_company"] = (data.get("insurance_company") or "").strip()
        canonical["needs_insurance"] = True
    raw = json.dumps(canonical, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def generate_incident_reference() -> str:
    year = timezone.localtime(timezone.now()).year
    prefix = f"INC-{year}-"
    last = (
        Incident.objects.filter(reference__startswith=prefix)
        .order_by("-reference")
        .values_list("reference", flat=True)
        .first()
    )
    next_num = 1
    if last:
        try:
            next_num = int(last.split("-")[-1]) + 1
        except (ValueError, IndexError):
            next_num = Incident.objects.filter(reference__startswith=prefix).count() + 1
    return f"{prefix}{next_num:04d}"


def _create_initial_ai_task_record(incident: Incident):
    from apps.ai_engine.models import AIAnalysis

    if not (incident.description or "").strip():
        return AIAnalysis.objects.create(
            incident=incident,
            model_name=settings.OLLAMA_MODEL,
            source_description_version=incident.description_version,
            status=AIAnalysis.STATUS_NOT_APPLICABLE,
            error_reason="Texte descriptif vide : analyse non applicable.",
            completed_at=timezone.now(),
        )
    return AIAnalysis.objects.create(
        incident=incident,
        model_name=settings.OLLAMA_MODEL,
        source_description_version=incident.description_version,
        status=AIAnalysis.STATUS_PENDING,
    )


def _enqueue_ai_analysis_safely(analysis_id: str):
    from apps.ai_engine.models import AIAnalysis
    from apps.ai_engine.tasks import process_incident_ai_analysis

    try:
        if settings.CELERY_TASK_ALWAYS_EAGER:
            process_incident_ai_analysis.apply(args=[str(analysis_id)])
        else:
            process_incident_ai_analysis.delay(str(analysis_id))
    except Exception:
        # Ne jamais bloquer le signalement si Redis/Celery ou Ollama est indisponible.
        logger.warning("Impossible de planifier la tâche IA %s (broker indisponible).", analysis_id)
        AIAnalysis.objects.filter(id=analysis_id, status=AIAnalysis.STATUS_PENDING).update(
            status=AIAnalysis.STATUS_UNAVAILABLE,
            error_reason="File asynchrone indisponible. Traitement manuel possible.",
            completed_at=timezone.now(),
        )


def create_incident_atomic(
    *,
    validated_data: dict,
    idempotency_key: str,
    user=None,
    tracking_secret: str | None = None,
    request=None,
) -> tuple[Incident, bool, str | None]:
    """
    Crée un incident de façon atomique et idempotente.
    Retourne (incident, created_bool, guest_secret_if_generated).
    """
    payload_hash = compute_incident_payload_hash(validated_data)

    existing = Incident.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if existing.payload_hash != payload_hash:
            log_audit_event(
                action="incident_idempotency_conflict",
                target_type="Incident",
                target_id=str(existing.id),
                result=AuditLog.RESULT_CONFLICT,
                actor=user,
                request=request,
            )
            raise ConflictError(
                "Cette clé de réessai correspond déjà à un autre contenu d'incident."
            )
        return existing, False, None

    incident_type = IncidentType.objects.get(code=validated_data["incident_type"])
    loc_data = validated_data["location"]
    zone = None
    if loc_data.get("zone_id"):
        zone = Zone.objects.filter(id=loc_data["zone_id"], is_active=True).first()

    retention_days = 30
    try:
        with transaction.atomic():
            reference = generate_incident_reference()
            # Sécurité en cas de concurrence sur le numéro séquentiel
            for attempt in range(5):
                if not Incident.objects.filter(reference=reference).exists():
                    break
                reference = f"INC-{timezone.localtime(timezone.now()).year}-{uuid.uuid4().hex[:6].upper()}"

            incident = Incident.objects.create(
                reference=reference,
                reporting_capacity=validated_data["reporting_capacity"],
                incident_type=incident_type,
                author=user if (user and user.is_authenticated) else None,
                description=validated_data.get("description", "").strip(),
                additional_info=validated_data.get("additional_info", "").strip(),
                people_count=validated_data.get("people_count"),
                injuries=validated_data.get("injuries", Incident.INJURIES_INCONNU),
                danger_level=validated_data.get("danger_level", Incident.DANGER_INCONNU),
                status=Incident.STATUS_NOUVEAU,
                version=1,
                idempotency_key=idempotency_key,
                payload_hash=payload_hash,
                client_created_at=validated_data.get("client_created_at"),
                retention_expires_at=timezone.now() + timedelta(days=retention_days),
                needs_insurance=validated_data.get("needs_insurance", False),
                insurance_company=validated_data.get("insurance_company", "").strip(),
            )

            Location.objects.create(
                incident=incident,
                latitude=loc_data.get("latitude"),
                longitude=loc_data.get("longitude"),
                source=loc_data.get("source", Location.SOURCE_TEXT_ONLY),
                accuracy_meters=loc_data.get("accuracy_meters"),
                landmark=(loc_data.get("landmark") or "").strip(),
                zone=zone,
                is_confirmed=bool(loc_data.get("is_confirmed", False)),
            )

            returned_secret = None
            if not incident.author_id:
                _, returned_secret = GuestTrackingProof.create_for_incident(
                    incident, raw_secret=tracking_secret
                )

            actor_label = (
                (user.display_name or user.email)
                if (user and user.is_authenticated)
                else f"Invité ({incident.get_reporting_capacity_display()})"
            )
            IncidentHistory.objects.create(
                incident=incident,
                actor=incident.author,
                actor_label=actor_label,
                action="signalement_recu",
                previous_values={},
                new_values={
                    "status": incident.status,
                    "incident_type": incident_type.code,
                    "injuries": incident.injuries,
                    "danger_level": incident.danger_level,
                },
                reason="Réception initiale du signalement",
            )

            ai_analysis = _create_initial_ai_task_record(incident)
            if ai_analysis.status == ai_analysis.STATUS_PENDING:
                analysis_id = str(ai_analysis.id)
                transaction.on_commit(lambda: _enqueue_ai_analysis_safely(analysis_id))

            log_audit_event(
                action="incident_created",
                target_type="Incident",
                target_id=str(incident.id),
                result=AuditLog.RESULT_SUCCESS,
                actor=user,
                request=request,
                details={"reference": incident.reference, "is_guest": incident.author_id is None},
            )
            return incident, True, returned_secret

    except IntegrityError:
        # Gestion d'une course simultanée sur idempotency_key
        race_existing = Incident.objects.filter(idempotency_key=idempotency_key).first()
        if race_existing:
            if race_existing.payload_hash != payload_hash:
                raise ConflictError(
                    "Cette clé de réessai correspond déjà à un autre contenu d'incident."
                )
            return race_existing, False, None
        raise


def sanitize_and_store_image(*, incident: Incident, uploaded_file, upload_key: str) -> tuple[IncidentMedia, bool]:
    """
    Valide le format réel (JPEG/PNG), la taille, réencode l'image sans métadonnées EXIF,
    et l'enregistre dans PRIVATE_MEDIA_ROOT.
    """
    existing = IncidentMedia.objects.filter(
        incident=incident, upload_idempotency_key=upload_key
    ).first()
    if existing:
        return existing, False

    if incident.media_items.count() >= settings.MAX_IMAGES_PER_INCIDENT:
        raise ConflictError(
            f"Nombre maximal de pièces jointes atteint ({settings.MAX_IMAGES_PER_INCIDENT})."
        )

    if uploaded_file.size > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise PayloadTooLargeError(
            f"La photo dépasse {settings.MAX_IMAGE_UPLOAD_MB} Mo."
        )

    raw_bytes = uploaded_file.read()
    if len(raw_bytes) > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise PayloadTooLargeError(
            f"La photo dépasse {settings.MAX_IMAGE_UPLOAD_MB} Mo."
        )

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img.verify()
        # Rouvrir pour décoder et réencoder sans EXIF (ENF-04)
        img = Image.open(io.BytesIO(raw_bytes))
        fmt = (img.format or "").upper()
    except (UnidentifiedImageError, OSError, ValueError):
        raise UnsupportedMediaError()

    if fmt not in ("JPEG", "PNG"):
        raise UnsupportedMediaError()

    img = ImageOps.exif_transpose(img)
    out_buffer = io.BytesIO()
    if fmt == "JPEG":
        if img.mode not in ("RGB", "L"):
            img = img.convert("RGB")
        img.save(out_buffer, format="JPEG", quality=85, optimize=True)
        ext = "jpg"
    else:
        if img.mode not in ("RGB", "RGBA", "L", "P"):
            img = img.convert("RGBA")
        img.save(out_buffer, format="PNG", optimize=True)
        ext = "png"

    clean_bytes = out_buffer.getvalue()
    checksum = hashlib.sha256(clean_bytes).hexdigest()

    rel_key = f"{incident.id}/{uuid.uuid4().hex}.{ext}"
    abs_path = Path(settings.PRIVATE_MEDIA_ROOT) / rel_key
    abs_path.parent.mkdir(parents=True, exist_ok=True)
    with open(abs_path, "wb") as f:
        f.write(clean_bytes)

    media = IncidentMedia.objects.create(
        incident=incident,
        upload_idempotency_key=upload_key,
        private_storage_key=rel_key,
        image_format=fmt,
        size_bytes=len(clean_bytes),
        sha256_checksum=checksum,
    )
    return media, True


def _creates_duplicate_cycle(incident: Incident, candidate_parent: Incident) -> bool:
    seen = {incident.id}
    curr = candidate_parent
    while curr is not None:
        if curr.id in seen:
            return True
        seen.add(curr.id)
        curr = curr.parent_incident
    return False


def transition_incident(
    *,
    incident_id,
    target_status: str,
    expected_version: int,
    actor,
    reason: str = "",
    parent_incident_id=None,
    mission_instructions: str = "",
    request=None,
) -> Incident:
    """
    Exécute une transition de la machine à états d'un incident avec verrouillage
    transactionnel, contrôle de version (409) et validation stricte des règles métier.
    """
    reason = (reason or "").strip()

    with transaction.atomic():
        incident = Incident.objects.select_for_update().get(id=incident_id)
        if incident.version != expected_version:
            log_audit_event(
                action="incident_transition_conflict",
                target_type="Incident",
                target_id=str(incident.id),
                result=AuditLog.RESULT_CONFLICT,
                actor=actor,
                request=request,
                details={"expected": expected_version, "actual": incident.version},
            )
            raise ConflictError(
                "Le dossier a été modifié par un autre utilisateur. Veuillez actualiser."
            )

        current = incident.status
        allowed_map = {
            Incident.STATUS_NOUVEAU: {Incident.STATUS_EN_VERIFICATION},
            Incident.STATUS_EN_VERIFICATION: {
                Incident.STATUS_INTERVENTION_DEMANDEE,
                Incident.STATUS_REJETE,
                Incident.STATUS_DOUBLON,
            },
            Incident.STATUS_INTERVENTION_TERMINEE: {Incident.STATUS_CLOTURE},
            # Procédure exceptionnelle motivée (EF-19 / Figure 7)
            Incident.STATUS_REJETE: {Incident.STATUS_EN_VERIFICATION},
            Incident.STATUS_DOUBLON: {Incident.STATUS_EN_VERIFICATION},
        }

        if target_status not in allowed_map.get(current, set()):
            raise ConflictError(
                f"Transition non autorisée de « {incident.get_status_display()} » vers « {target_status} »."
            )

        now = timezone.now()
        actor_label = actor.display_name or actor.email
        extra_new: dict[str, Any] = {}
        extra_prev: dict[str, Any] = {}

        if target_status == Incident.STATUS_INTERVENTION_DEMANDEE:
            # Crée la mission sans équipe affectée
            if incident.interventions.filter(status__in=Intervention.ACTIVE_STATUSES).exists():
                raise ConflictError("Une mission active existe déjà pour ce dossier.")
            mission = Intervention.objects.create(
                incident=incident,
                status=Intervention.STATUS_REQUESTED,
                instructions=(mission_instructions or "").strip(),
            )
            MissionEvent.objects.create(
                intervention=mission,
                author=actor,
                event_type=MissionEvent.TYPE_REQUESTED,
                note=reason or "Demande d'intervention validée par la coordination.",
                source=MissionEvent.SOURCE_COORDINATOR,
            )
            incident.intervention_requested_at = now
            extra_new["intervention_id"] = str(mission.id)

        elif target_status == Incident.STATUS_REJETE:
            if not reason:
                raise ValueError("Un motif explicite est obligatoire pour rejeter un signalement.")

        elif target_status == Incident.STATUS_DOUBLON:
            if not reason:
                raise ValueError("Un motif explicite est obligatoire pour classer en doublon.")
            if not parent_incident_id:
                raise ValueError("L'identifiant du dossier principal est obligatoire.")
            if str(parent_incident_id) == str(incident.id):
                raise ConflictError("Un dossier ne peut pas être rattaché à lui-même.")
            if incident.interventions.filter(
                status__in=[
                    Intervention.STATUS_ASSIGNED,
                    Intervention.STATUS_IN_PROGRESS,
                    Intervention.STATUS_COMPLETED,
                ]
            ).exists():
                raise ConflictError(
                    "Un dossier déjà engagé en intervention ne peut pas être classé directement comme doublon."
                )

            parent = Incident.objects.select_for_update().filter(id=parent_incident_id).first()
            if not parent:
                raise ValueError("Dossier principal introuvable.")
            if parent.status == Incident.STATUS_DOUBLON or parent.parent_incident_id is not None:
                raise ConflictError(
                    "Impossible de rattacher vers un dossier déjà classé comme dossier secondaire."
                )
            if _creates_duplicate_cycle(incident, parent):
                raise ConflictError("Rattachement circulaire interdit.")

            extra_prev["parent_incident_id"] = (
                str(incident.parent_incident_id) if incident.parent_incident_id else None
            )
            incident.parent_incident = parent
            extra_new["parent_incident_id"] = str(parent.id)
            extra_new["parent_reference"] = parent.reference

        elif target_status == Incident.STATUS_CLOTURE:
            active_mission = incident.interventions.filter(
                status__in=Intervention.ACTIVE_STATUSES
            ).first()
            if active_mission:
                raise ConflictError(
                    "Impossible de clôturer tant qu'une mission est encore active."
                )
            completed_mission = incident.interventions.filter(
                status=Intervention.STATUS_COMPLETED
            ).order_by("-completed_at").first()
            if not completed_mission:
                raise ConflictError(
                    "Impossible de clôturer sans fin d'intervention confirmée."
                )
            incident.closed_at = now

        elif target_status == Incident.STATUS_EN_VERIFICATION and current in {
            Incident.STATUS_REJETE,
            Incident.STATUS_DOUBLON,
        }:
            if not reason:
                raise ValueError(
                    "Une rectification exceptionnelle du classement exige un motif explicite."
                )
            if incident.parent_incident_id:
                extra_prev["parent_incident_id"] = str(incident.parent_incident_id)
                incident.parent_incident = None
                extra_new["parent_incident_id"] = None

        incident.status = target_status
        incident.version += 1
        incident.save()

        IncidentHistory.objects.create(
            incident=incident,
            actor=actor,
            actor_label=actor_label,
            action=f"transition_{target_status}",
            previous_values={"status": current, **extra_prev},
            new_values={"status": target_status, **extra_new},
            reason=reason,
        )

        # Notification interne pour le citoyen inscrit si applicable
        if incident.author_id:
            Notification.objects.create(
                recipient=incident.author,
                incident=incident,
                event_type=f"incident_{target_status}",
                title=f"Mise à jour de votre dossier {incident.reference}",
                message=f"Votre signalement est désormais au statut : {incident.get_status_display()}.",
            )

        log_audit_event(
            action=f"incident_transition_{target_status}",
            target_type="Incident",
            target_id=str(incident.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=actor,
            request=request,
            details={"from": current, "to": target_status, "version": incident.version},
        )
        return incident
