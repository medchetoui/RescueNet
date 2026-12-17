from typing import Any
from celery import shared_task
from apps.ai_engine.services import run_ai_analysis


def _process_incident_ai_analysis(self: Any, analysis_id: str) -> None:
    run_ai_analysis(analysis_id)


process_incident_ai_analysis: Any = shared_task(bind=True, ignore_result=True)(
    _process_incident_ai_analysis
)
