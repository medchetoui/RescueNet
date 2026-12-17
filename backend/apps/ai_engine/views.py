from django.conf import settings
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCoordinator, IsCoordinatorOrAdmin
from apps.ai_engine.models import AIAnalysis
from apps.ai_engine.services import check_ollama_health, run_ai_analysis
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
