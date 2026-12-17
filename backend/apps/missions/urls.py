from django.urls import path
from apps.missions.views import (
    MissionAssignView,
    MissionDetailView,
    MissionEventsView,
    MissionListView,
)

urlpatterns = [
    path("missions/", MissionListView.as_view(), name="mission-list"),
    path("missions/<uuid:pk>/", MissionDetailView.as_view(), name="mission-detail"),
    path("missions/<uuid:pk>/assign/", MissionAssignView.as_view(), name="mission-assign"),
    path("missions/<uuid:pk>/events/", MissionEventsView.as_view(), name="mission-events"),
]
