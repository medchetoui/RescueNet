from django.urls import path
from apps.ai_engine.views import (
    AIAnalysisDecisionView,
    AIStatusView,
    AudioTranscribeView,
    IncidentAIReprocessView,
    VoiceAssistantView,
)

urlpatterns = [
    path("ai/status/", AIStatusView.as_view(), name="ai-status"),
    path("ai/assistant/", VoiceAssistantView.as_view(), name="ai-voice-assistant"),
    path("ai/transcribe/", AudioTranscribeView.as_view(), name="ai-transcribe"),
    path(
        "incidents/<uuid:pk>/ai-reprocess/",
        IncidentAIReprocessView.as_view(),
        name="incident-ai-reprocess",
    ),
    path(
        "ai-analyses/<uuid:pk>/decision/",
        AIAnalysisDecisionView.as_view(),
        name="ai-analysis-decision",
    ),
]
