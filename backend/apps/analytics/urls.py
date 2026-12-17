from django.urls import path
from apps.analytics.views import StatsDashboardView

urlpatterns = [
    path("stats/", StatsDashboardView.as_view(), name="stats-dashboard"),
]
