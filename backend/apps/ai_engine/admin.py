from django.contrib import admin
from apps.ai_engine.models import AIAnalysis


@admin.register(AIAnalysis)
class AIAnalysisAdmin(admin.ModelAdmin):
    list_display = (
        "incident",
        "model_name",
        "status",
        "suggested_category",
        "indicative_priority",
        "human_decision",
        "created_at",
    )
    list_filter = ("status", "human_decision", "indicative_priority", "model_name")
    readonly_fields = ("id", "created_at", "completed_at")
