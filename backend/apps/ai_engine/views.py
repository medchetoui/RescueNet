import os
import tempfile
from django.conf import settings
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import IsCoordinator, IsCoordinatorOrAdmin
from apps.ai_engine.models import AIAnalysis
from apps.ai_engine.services import (
    ALLOWED_CATEGORIES,
    call_ollama_structured,
    check_ollama_health,
    run_ai_analysis,
    sanitize_text_for_ai,
)
from apps.ai_engine.tasks import process_incident_ai_analysis
from apps.audit.models import AuditLog
from apps.audit.services import log_audit_event
from apps.incidents.models import Incident, IncidentHistory
from apps.incidents.serializers import AIAnalysisReadSerializer


class AIStatusView(APIView):
    permission_classes = [IsCoordinatorOrAdmin]

    def get(self, request):
        return Response(check_ollama_health())


class IncidentAIReprocessView(APIView):
    permission_classes = [IsCoordinator]

    def post(self, request, pk):
        incident = Incident.objects.filter(id=pk).first()
        if not incident:
            return Response(
                {"error": {"code": "not_found", "message": "Incident introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not (incident.description or "").strip():
            analysis = AIAnalysis.objects.create(
                incident=incident,
                model_name=settings.OLLAMA_MODEL,
                source_description_version=incident.description_version,
                status=AIAnalysis.STATUS_NOT_APPLICABLE,
                error_reason="Texte descriptif vide : analyse non applicable.",
                completed_at=timezone.now(),
            )
            return Response(AIAnalysisReadSerializer(analysis).data, status=status.HTTP_200_OK)

        analysis = AIAnalysis.objects.create(
            incident=incident,
            model_name=settings.OLLAMA_MODEL,
            source_description_version=incident.description_version,
            status=AIAnalysis.STATUS_PENDING,
        )

        # Relance asynchrone via Celery si disponible, sinon exécution directe résiliente
        sync_flag = bool(request.data.get("sync", False)) if isinstance(request.data, dict) else False
        if sync_flag or settings.CELERY_TASK_ALWAYS_EAGER:
            analysis = run_ai_analysis(str(analysis.id))
        else:
            try:
                process_incident_ai_analysis.delay(str(analysis.id))
            except Exception:
                analysis = run_ai_analysis(str(analysis.id))

        log_audit_event(
            action="ai_reprocess_requested",
            target_type="AIAnalysis",
            target_id=str(analysis.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=request.user,
            request=request,
        )
        return Response(AIAnalysisReadSerializer(analysis).data, status=status.HTTP_202_ACCEPTED)


class AIDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(
        choices=[
            (AIAnalysis.HUMAN_ACCEPTED, "Accepté"),
            (AIAnalysis.HUMAN_MODIFIED, "Modifié"),
            (AIAnalysis.HUMAN_REJECTED, "Rejeté"),
        ]
    )
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    modified_payload = serializers.DictField(required=False, allow_null=True)


class AIAnalysisDecisionView(APIView):
    permission_classes = [IsCoordinator]

    def post(self, request, pk):
        analysis = AIAnalysis.objects.select_related("incident").filter(id=pk).first()
        if not analysis:
            return Response(
                {"error": {"code": "not_found", "message": "Analyse IA introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = AIDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        analysis.human_decision = d["decision"]
        analysis.human_decision_note = d.get("note", "").strip()
        if d.get("modified_payload") is not None:
            analysis.human_modified_payload = d["modified_payload"]
        analysis.human_decided_by = request.user
        analysis.human_decided_at = timezone.now()
        analysis.save()

        IncidentHistory.objects.create(
            incident=analysis.incident,
            actor=request.user,
            actor_label=request.user.display_name or request.user.email,
            action=f"ai_decision_{analysis.human_decision}",
            previous_values={},
            new_values={
                "analysis_id": str(analysis.id),
                "human_decision": analysis.human_decision,
                "modified_payload": analysis.human_modified_payload,
            },
            reason=analysis.human_decision_note or f"Avis IA {analysis.get_human_decision_display()}",
        )

        log_audit_event(
            action="ai_human_decision",
            target_type="AIAnalysis",
            target_id=str(analysis.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=request.user,
            request=request,
            details={"decision": analysis.human_decision},
        )
        return Response(AIAnalysisReadSerializer(analysis).data)


class VoiceAssistantSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=1500, allow_blank=False)
    history = serializers.ListField(
        child=serializers.DictField(), required=False, default=list
    )
    current_step = serializers.ChoiceField(
        choices=["situation", "details", "location", "review"],
        required=False,
        default="situation",
    )
    collected = serializers.DictField(required=False, default=dict)


def _extract_fields_from_text(text: str, current: dict) -> dict:
    lower = text.lower()

    # Qualité du déclarant
    cap = current.get("reporting_capacity") or "temoin"
    if any(w in lower for w in ("je suis victime", "victime", "moi-même", "j'ai eu", "mon véhicule")):
        cap = "victime"
    elif any(w in lower for w in ("tiers", "pour quelqu'un", "un ami", "mon voisin", "à distance")):
        cap = "tiers"
    elif any(w in lower for w in ("témoin", "temoin", "je vois", "j'ai vu")):
        cap = "temoin"

    # Catégorie
    cat = current.get("incident_type")
    if any(w in lower for w in ("voiture", "route", "accident", "collision", "circulation", "véhicule", "moto")):
        cat = "circulation"
    elif any(w in lower for w in ("feu", "fumée", "fumee", "incendie", "brûl", "flamme", "gaz")):
        cat = "incendie"
    elif any(w in lower for w in ("eau", "inond", "pluie", "trémie", "crue")):
        cat = "inondation"
    elif any(w in lower for w in ("malaise", "bless", "sang", "respir", "médical", "inconscient")):
        cat = "urgence_medicale"
    elif any(w in lower for w in ("maison", "domestique", "escalier", "cuisine", "chute")):
        cat = "accident_domestique"
    elif not cat:
        cat = "autre_danger"

    # Blessés (ne jamais convertir inconnu en non)
    inj = current.get("injuries") or "inconnu"
    if any(w in lower for w in ("aucun blessé", "pas de blessé", "sans blessé", "non blessé")):
        inj = "non"
    elif any(w in lower for w in ("blessé", "blesses", "sang", "douleur", "malaise", "inconscient", "oui")):
        inj = "oui"
    elif "inconnu" in lower or "je ne sais pas" in lower or "ne vois pas" in lower:
        inj = "inconnu"

    # Danger
    dng = current.get("danger_level") or "inconnu"
    if any(w in lower for w in ("élevé", "eleve", "grave", "urgent", "flamme", "inconscient")):
        dng = "eleve"
    elif any(w in lower for w in ("modéré", "modere", "moyen")):
        dng = "modere"
    elif any(w in lower for w in ("faible", "léger", "leger")):
        dng = "faible"
    elif inj == "oui" or cat == "incendie":
        dng = "eleve"

    # Nombre de personnes (null si inconnu)
    people = current.get("people_count")
    import re
    m_num = re.search(r"\b(\d{1,3})\s*(?:personne|gens|victime|occupant|bless)", lower)
    if m_num:
        people = int(m_num.group(1))

    return {
        "reporting_capacity": cap,
        "incident_type": cat,
        "injuries": inj,
        "danger_level": dng,
        "people_count": people,
    }


def _contextual_fallback_reply(
    clean_msg: str, history: list[dict], current_step: str, collected: dict
) -> dict:
    lower = clean_msg.lower().strip()
    is_thanks = any(w in lower for w in ("merci", "shokran", "parfait", "ok", "d'accord", "super"))
    is_greeting = any(w in lower for w in ("bonjour", "salut", "salam", "bonsoir", "allo"))

    extracted = _extract_fields_from_text(clean_msg, collected)
    prev_desc = str(collected.get("description") or "").strip()
    new_desc = prev_desc
    if not is_thanks and not (is_greeting and len(lower) < 20):
        new_desc = f"{prev_desc} {clean_msg}".strip() if prev_desc else clean_msg

    landmark = str(collected.get("landmark") or "").strip()
    if current_step == "location" and not is_thanks:
        landmark = clean_msg[:255]

    next_step = current_step
    if is_greeting and len(lower) < 20 and not prev_desc:
        reply = (
            "Bonjour ! Décrivez-moi l'incident et précisez si vous êtes victime, témoin ou tiers. "
            "Je vais vous guider étape par étape jusqu'à l'envoi."
        )
        next_step = "situation"
    elif current_step == "situation":
        reply = (
            f"Compris : {extracted['incident_type'].replace('_', ' ')} "
            f"(qualité : {extracted['reporting_capacity']}). "
            "Y a-t-il des blessés, quel est le niveau de danger, et combien de personnes sont concernées ? "
            "(Dites « inconnu » si vous ne savez pas)."
        )
        next_step = "details"
    elif current_step == "details":
        reply = (
            "Parfait, c'est noté. Passons à la localisation : "
            "sélectionnez votre position exacte sur la carte ou activez le GPS ci-dessous, "
            "ou dites-moi le nom de la rue, du quartier ou d'un point remarquable."
        )
        next_step = "location"
    elif current_step == "location":
        reply = (
            "Localisation enregistrée. Relisez le récapitulatif ci-dessous et appuyez sur "
            "« Envoyer le signalement maintenant » pour obtenir votre référence RescueNet."
        )
        next_step = "review"
    else:
        reply = (
            "Votre dossier est prêt. Appuyez sur « Envoyer le signalement maintenant » "
            "ou utilisez le bouton Appeler en cas d'urgence réelle."
        )
        next_step = "review"

    return {
        "reply": reply,
        "next_step": next_step,
        "suggested_reporting_capacity": extracted["reporting_capacity"],
        "suggested_category": extracted["incident_type"],
        "suggested_injuries": extracted["injuries"],
        "suggested_danger": extracted["danger_level"],
        "suggested_people_count": extracted["people_count"],
        "suggested_landmark": landmark,
        "extracted_description": new_desc[:2000],
        "ready_to_submit": next_step == "review",
        "ollama_used": False,
        "model_name": "assistant-hors-ligne",
    }


class VoiceAssistantView(APIView):
    """
    Assistant conversationnel guidé pas-à-pas (extension M05 / démonstration vocale).
    Guide l'utilisateur sur toutes les étapes : situation -> détails -> localisation -> envoi.
    """

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "anon"

    def post(self, request):
        serializer = VoiceAssistantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        clean_msg = sanitize_text_for_ai(serializer.validated_data["message"])
        history = serializer.validated_data.get("history") or []
        current_step = serializer.validated_data.get("current_step", "situation")
        collected = serializer.validated_data.get("collected") or {}

        hist_lines = []
        for h in history[-6:]:
            role_lbl = "Utilisateur" if h.get("role") == "user" else "Assistant"
            txt = sanitize_text_for_ai(str(h.get("text", "")))
            if txt:
                hist_lines.append(f"{role_lbl}: {txt}")
        hist_block = "\n".join(hist_lines)

        prompt = (
            "Tu es l'assistant vocal guidé RescueNet (prototype universitaire).\n"
            "Tu guides l'utilisateur étape par étape en français calme et clair (2 à 3 phrases max) :\n"
            "Étapes : 1) situation (qualité victime/temoin/tiers + catégorie) -> 2) details (blessés oui/non/inconnu, danger, effectif) "
            "-> 3) location (demande de sélectionner le point exact sur la carte/GPS ou donner un repère écrit) -> 4) review (récapitulatif et envoi).\n"
            "RÈGLES STRICTES :\n"
            "- Ne prétends JAMAIS être un service d'urgence officiel. Rappelle d'appeler directement les secours si danger ou blessés.\n"
            "- Ne convertis JAMAIS 'inconnu' en 'non' ou en 0.\n"
            "- Réponds UNIQUEMENT en JSON valide :\n"
            '{"reply": "...", "next_step": "situation|details|location|review", '
            '"suggested_reporting_capacity": "victime|temoin|tiers", '
            '"suggested_category": "circulation|incendie|inondation|accident_domestique|urgence_medicale|autre_danger", '
            '"suggested_injuries": "oui|non|inconnu", "suggested_danger": "faible|modere|eleve|inconnu", '
            '"suggested_people_count": null, "suggested_landmark": "", '
            '"extracted_description": "...", "ready_to_submit": false}\n\n'
            f"Étape actuelle : {current_step}\n"
            f"Données déjà collectées : {collected}\n"
            f"Historique :\n{hist_block or 'Aucun'}\n\n"
            f"Dernier message utilisateur : {clean_msg}"
        )

        try:
            raw = call_ollama_structured(prompt)
            cap = str(raw.get("suggested_reporting_capacity", collected.get("reporting_capacity", "temoin"))).strip().lower()
            if cap not in {"victime", "temoin", "tiers"}:
                cap = "temoin"
            cat = str(raw.get("suggested_category", collected.get("incident_type", "autre_danger"))).strip().lower()
            if cat not in ALLOWED_CATEGORIES or cat == "inconnue":
                cat = "autre_danger"
            inj = str(raw.get("suggested_injuries", collected.get("injuries", "inconnu"))).strip().lower()
            if inj not in {"oui", "non", "inconnu"}:
                inj = "inconnu"
            dng = str(raw.get("suggested_danger", collected.get("danger_level", "inconnu"))).strip().lower()
            if dng not in {"faible", "modere", "eleve", "inconnu"}:
                dng = "inconnu"
            nxt = str(raw.get("next_step", current_step)).strip().lower()
            if nxt not in {"situation", "details", "location", "review"}:
                nxt = current_step
            people = raw.get("suggested_people_count", collected.get("people_count"))
            if people is not None:
                try:
                    people = max(0, int(people))
                except (TypeError, ValueError):
                    people = None
            landmark = str(raw.get("suggested_landmark") or collected.get("landmark") or "").strip()[:255]
            reply = str(raw.get("reply", "")).strip() or (
                "Bien reçu. Passons à l'étape suivante de votre signalement."
            )
            extracted = str(raw.get("extracted_description") or collected.get("description") or clean_msg).strip()[:2000]
            return Response(
                {
                    "reply": reply,
                    "next_step": nxt,
                    "suggested_reporting_capacity": cap,
                    "suggested_category": cat,
                    "suggested_injuries": inj,
                    "suggested_danger": dng,
                    "suggested_people_count": people,
                    "suggested_landmark": landmark,
                    "extracted_description": extracted,
                    "ready_to_submit": bool(raw.get("ready_to_submit", nxt == "review")),
                    "ollama_used": True,
                    "model_name": settings.OLLAMA_MODEL,
                }
            )
        except Exception:
            return Response(
                _contextual_fallback_reply(clean_msg, history, current_step, collected)
            )


_WHISPER_MODEL_INSTANCE = None


def _get_whisper_model():
    global _WHISPER_MODEL_INSTANCE
    if _WHISPER_MODEL_INSTANCE is None:
        from faster_whisper import WhisperModel

        _WHISPER_MODEL_INSTANCE = WhisperModel(
            settings.WHISPER_MODEL, device="cpu", compute_type="int8"
        )
    return _WHISPER_MODEL_INSTANCE


def _decode_audio_to_float32_mono_16k(file_path: str):
    import av
    import numpy as np

    chunks = []
    resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
    with av.open(file_path) as container:
        audio_stream = next((s for s in container.streams if s.type == "audio"), None)
        if audio_stream is None:
            raise ValueError("Aucune piste audio trouvée.")
        for frame in container.decode(audio_stream):
            if not isinstance(frame, av.AudioFrame):
                continue
            for resampled in resampler.resample(frame):
                arr = resampled.to_ndarray()
                chunks.append(arr.reshape(-1))
        for resampled in resampler.resample(None):
            arr = resampled.to_ndarray()
            chunks.append(arr.reshape(-1))

    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32)


class AudioTranscribeView(APIView):
    """
    Transcription audio -> texte (Whisper / faster-whisper, extension M05 / EF-15).
    """

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "anon"

    def post(self, request):
        audio_file = request.FILES.get("file")
        if not audio_file:
            return Response(
                {"error": {"code": "missing_file", "message": "Fichier audio requis."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if audio_file.size > 15 * 1024 * 1024:
            return Response(
                {"error": {"code": "payload_too_large", "message": "Fichier audio trop volumineux (max 15 Mo)."}},
                status=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            )

        suffix = os.path.splitext(audio_file.name or "audio.m4a")[1] or ".m4a"
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                for chunk in audio_file.chunks():
                    tmp.write(chunk)
                tmp_path = tmp.name

            model = _get_whisper_model()
            audio_np = _decode_audio_to_float32_mono_16k(tmp_path)
            if audio_np.size == 0:
                return Response({"text": "", "language": "fr"})
            segments, info = model.transcribe(
                audio_np,
                language="fr",
                beam_size=3,
                vad_filter=True,
                initial_prompt=(
                    "Signalement d'urgence RescueNet en français : victime, témoin, tiers, "
                    "collision entre deux voitures, près du pont, incendie, fumée, inondation, "
                    "malaise, blessés, danger élevé, modéré, faible, inconnu, boulevard, rue."
                ),
            )
            transcript = " ".join(seg.text.strip() for seg in segments if seg.text.strip()).strip()
            return Response(
                {
                    "text": transcript,
                    "language": getattr(info, "language", "fr"),
                }
            )
        except Exception as exc:
            return Response(
                {
                    "error": {
                        "code": "transcription_unavailable",
                        "message": f"Transcription audio indisponible ({type(exc).__name__}). Utilisez la saisie texte.",
                    }
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
