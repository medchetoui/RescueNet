import json
import logging
import re
import httpx
from django.conf import settings
from django.utils import timezone

from apps.ai_engine.models import AIAnalysis
from apps.incidents.models import Incident, IncidentHistory

logger = logging.getLogger("rescuenet.ai")

ALLOWED_CATEGORIES = {
    "circulation",
    "incendie",
    "inondation",
    "accident_domestique",
    "urgence_medicale",
    "autre_danger",
    "inconnue",
}

ALLOWED_PRIORITIES = {"elevee", "ordinaire", "indeterminee"}

ALLOWED_SERVICE_CATEGORIES = {
    "secours_competents",
    "police_gendarmerie",
    "protection_civile",
    "assurance",
    "assistance_automobile",
    "depannage",
}

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_RE = re.compile(r"(?:\+?212|0)[\s.-]*[5-7](?:[\s.-]*\d){8}|\b\d{8,14}\b")


def sanitize_text_for_ai(text: str) -> str:
    if not text:
        return ""
    cleaned = EMAIL_RE.sub("[courriel masqué]", text)
    cleaned = PHONE_RE.sub("[téléphone masqué]", cleaned)
    return cleaned.strip()


def build_sanitized_prompt(incident: Incident) -> str:
    sanitized_desc = sanitize_text_for_ai(incident.description)
    sanitized_extra = sanitize_text_for_ai(incident.additional_info)
    zone_name = (
        incident.location.zone.name
        if getattr(incident, "location", None) and incident.location.zone_id
        else "Zone inconnue"
    )
    people_str = (
        str(incident.people_count)
        if incident.people_count is not None
        else "inconnu"
    )

    return (
        "Tu es un assistant d'analyse factuelle pour la plateforme de démonstration RescueNet.\n"
        "RÈGLES STRICTES :\n"
        "- Ne jamais inventer de faits absents du texte.\n"
        "- Ne jamais supposer qu'il n'y a pas de blessés si l'information est 'inconnu'.\n"
        "- Ne jamais rejeter un signalement ni décider d'une intervention officielle.\n"
        "- Répondre UNIQUEMENT par un objet JSON valide sans texte autour.\n\n"
        "Valeurs autorisées :\n"
        "- suggested_category: 'circulation' | 'incendie' | 'inondation' | 'accident_domestique' | 'urgence_medicale' | 'autre_danger' | 'inconnue'\n"
        "- indicative_priority: 'elevee' | 'ordinaire' | 'indeterminee'\n"
        "- suggested_service_categories: liste parmi ['secours_competents', 'police_gendarmerie', 'protection_civile', 'assurance', 'assistance_automobile', 'depannage']\n\n"
        "Format JSON exact attendu :\n"
        "{\n"
        '  "suggested_category": "circulation",\n'
        '  "known_facts": ["..."],\n'
        '  "unknown_information": ["..."],\n'
        '  "indicative_priority": "elevee",\n'
        '  "justification": "...",\n'
        '  "summary": "Résumé en 1 ou 2 phrases maximum.",\n'
        '  "suggested_service_categories": ["secours_competents"],\n'
        '  "warnings": ["..."]\n'
        "}\n\n"
        "Données sanitizées du signalement :\n"
        f"- Qualité déclarant : {incident.reporting_capacity}\n"
        f"- Catégorie déclarée : {incident.incident_type.code}\n"
        f"- Blessés déclarés : {incident.injuries}\n"
        f"- Danger déclaré : {incident.danger_level}\n"
        f"- Personnes concernées : {people_str}\n"
        f"- Zone générale : {zone_name}\n"
        f"- Récit : {sanitized_desc}\n"
        f"- Précisions : {sanitized_extra or 'aucune'}\n"
    )


def validate_ai_output(raw_payload: dict, incident: Incident) -> dict:
    if not isinstance(raw_payload, dict):
        raise ValueError("La sortie IA n'est pas un objet JSON.")

    cat = str(raw_payload.get("suggested_category", "")).strip().lower()
    if cat not in ALLOWED_CATEGORIES:
        raise ValueError(f"Catégorie IA invalide : {cat}")

    prio = str(raw_payload.get("indicative_priority", "")).strip().lower()
    # Tolérer accentuation éventuelle renvoyée par le LLM puis normaliser
    prio_map = {"élevée": "elevee", "indéterminée": "indeterminee"}
    prio = prio_map.get(prio, prio)
    if prio not in ALLOWED_PRIORITIES:
        raise ValueError(f"Priorité indicative IA invalide : {prio}")

    def _str_list(val) -> list[str]:
        if not isinstance(val, list):
            raise ValueError("Champ liste attendu.")
        return [str(x).strip() for x in val if str(x).strip()][:12]

    known_facts = _str_list(raw_payload.get("known_facts", []))
    unknown_info = _str_list(raw_payload.get("unknown_information", []))
    warnings = _str_list(raw_payload.get("warnings", []))

    services_raw = raw_payload.get("suggested_service_categories", [])
    if not isinstance(services_raw, list):
        raise ValueError("suggested_service_categories doit être une liste.")
    services = [
        str(s).strip().lower()
        for s in services_raw
        if str(s).strip().lower() in ALLOWED_SERVICE_CATEGORIES
    ]

    justification = str(raw_payload.get("justification", "")).strip()[:800]
    summary = str(raw_payload.get("summary", "")).strip()[:600]
    if not summary:
        raise ValueError("Le résumé IA ne peut pas être vide.")

    # Garde-fou EF-13 / EF-14 : si blessés == inconnu ou effectif == None, garantir la trace d'inconnue
    if incident.injuries == Incident.INJURIES_INCONNU:
        has_injury_unknown = any("bless" in item.lower() for item in unknown_info)
        if not has_injury_unknown:
            unknown_info.append("Présence de blessés non confirmée (inconnue).")
    if incident.people_count is None:
        has_count_unknown = any("personne" in item.lower() or "effectif" in item.lower() for item in unknown_info)
        if not has_count_unknown:
            unknown_info.append("Nombre exact de personnes concernées inconnu.")

    return {
        "suggested_category": cat,
        "known_facts": known_facts,
        "unknown_information": unknown_info,
        "indicative_priority": prio,
        "justification": justification,
        "summary": summary,
        "suggested_service_categories": services,
        "warnings": warnings,
    }


def _extract_json_from_text(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def call_ollama_structured(prompt: str) -> dict:
    url = f"{settings.OLLAMA_BASE_URL}/api/chat"
    payload = {
        "model": settings.OLLAMA_MODEL,
        "messages": [
            {
                "role": "system",
                "content": "Tu es un assistant JSON strict en français pour l'analyse de signalements.",
            },
            {"role": "user", "content": prompt},
        ],
        "format": "json",
        "stream": False,
        "options": {"temperature": 0.1},
    }
    with httpx.Client(timeout=settings.OLLAMA_TIMEOUT_SECONDS) as client:
        resp = client.post(url, json=payload)
        resp.raise_for_status()
        body = resp.json()

    content = (body.get("message") or {}).get("content") or body.get("response") or ""
    if not content:
        raise ValueError("Réponse vide reçue d'Ollama.")
    return _extract_json_from_text(content)


def run_ai_analysis(analysis_id: str) -> AIAnalysis:
    analysis = AIAnalysis.objects.select_related(
        "incident",
        "incident__incident_type",
        "incident__location",
        "incident__location__zone",
    ).get(id=analysis_id)
    incident = analysis.incident

    if not (incident.description or "").strip():
        analysis.status = AIAnalysis.STATUS_NOT_APPLICABLE
        analysis.error_reason = "Texte descriptif vide : analyse non applicable."
        analysis.completed_at = timezone.now()
        analysis.save()
        return analysis

    prompt = build_sanitized_prompt(incident)
    max_attempts = max(1, settings.OLLAMA_MAX_RETRIES + 1)
    last_error = ""

    for attempt in range(1, max_attempts + 1):
        analysis.attempt_count = attempt
        try:
            raw_json = call_ollama_structured(prompt)
            validated = validate_ai_output(raw_json, incident)

            # Vérifier si le récit a changé pendant l'inférence (EF-14 / section 7.4)
            incident.refresh_from_db(fields=["description_version"])
            is_stale = analysis.source_description_version < incident.description_version

            analysis.suggested_category = validated["suggested_category"]
            analysis.known_facts = validated["known_facts"]
            analysis.unknown_information = validated["unknown_information"]
            analysis.indicative_priority = validated["indicative_priority"]
            analysis.justification = validated["justification"]
            analysis.summary = validated["summary"]
            analysis.suggested_service_categories = validated["suggested_service_categories"]
            analysis.warnings = validated["warnings"]
            analysis.raw_validated_json = validated
            analysis.status = (
                AIAnalysis.STATUS_OBSOLETE if is_stale else AIAnalysis.STATUS_COMPLETED
            )
            analysis.error_reason = (
                "Le récit a été modifié pendant le traitement." if is_stale else ""
            )
            analysis.completed_at = timezone.now()
            analysis.save()

            IncidentHistory.objects.create(
                incident=incident,
                actor=None,
                actor_label="Processus IA (Ollama)",
                action="ai_analyse_terminee",
                previous_values={},
                new_values={
                    "analysis_id": str(analysis.id),
                    "status": analysis.status,
                    "suggested_category": analysis.suggested_category,
                    "indicative_priority": analysis.indicative_priority,
                },
                reason="Avis consultatif généré automatiquement",
            )
            return analysis
        except (httpx.HTTPError, httpx.TimeoutException, ValueError, json.JSONDecodeError) as exc:
            last_error = f"Tentative {attempt}/{max_attempts} échouée : {type(exc).__name__}"
            logger.warning("Analyse IA %s échouée (%s): %s", analysis_id, attempt, type(exc).__name__)

    analysis.status = AIAnalysis.STATUS_UNAVAILABLE
    analysis.error_reason = f"Avis indisponible ({last_error}). Vérification manuelle requise."
    analysis.completed_at = timezone.now()
    analysis.save()

    IncidentHistory.objects.create(
        incident=incident,
        actor=None,
        actor_label="Processus IA (Ollama)",
        action="ai_analyse_indisponible",
        previous_values={},
        new_values={"analysis_id": str(analysis.id), "status": analysis.status},
        reason=analysis.error_reason,
    )
    return analysis


def check_ollama_health() -> dict:
    url = f"{settings.OLLAMA_BASE_URL}/api/tags"
    try:
        with httpx.Client(timeout=3.0) as client:
            resp = client.get(url)
            resp.raise_for_status()
            data = resp.json()
        models = [m.get("name", "") for m in data.get("models", [])]
        configured = settings.OLLAMA_MODEL
        model_available = any(
            m == configured or m.startswith(configured.split(":")[0]) for m in models
        )
        return {
            "is_reachable": True,
            "configured_model": configured,
            "model_available": model_available,
            "available_models_count": len(models),
            "timeout_seconds": settings.OLLAMA_TIMEOUT_SECONDS,
        }
    except Exception:
        return {
            "is_reachable": False,
            "configured_model": settings.OLLAMA_MODEL,
            "model_available": False,
            "available_models_count": 0,
            "timeout_seconds": settings.OLLAMA_TIMEOUT_SECONDS,
        }
