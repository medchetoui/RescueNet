from django.urls import path
from apps.incidents.views import (
    GuestTrackingView,
    IncidentCorrectionView,
    IncidentDetailView,
    IncidentListCreateView,
    IncidentMediaDownloadView,
    IncidentMediaUploadView,
    IncidentTransitionView,
    IncidentTypeListView,
)

urlpatterns = [
    path("incident-types/", IncidentTypeListView.as_view(), name="incident-type-list"),
    path("incidents/", IncidentListCreateView.as_view(), name="incident-list-create"),
    path("incidents/<uuid:pk>/", IncidentDetailView.as_view(), name="incident-detail"),
    path("incidents/<uuid:pk>/media/", IncidentMediaUploadView.as_view(), name="incident-media-upload"),
    path(
        "incidents/<uuid:pk>/media/<uuid:media_id>/file/",
        IncidentMediaDownloadView.as_view(),
        name="incident-media-download",
    ),
    path(
        "incidents/<uuid:pk>/transitions/",
        IncidentTransitionView.as_view(),
        name="incident-transition",
    ),
    path(
        "incidents/<uuid:pk>/correct/",
        IncidentCorrectionView.as_view(),
        name="incident-correction",
    ),
    path("tracking/", GuestTrackingView.as_view(), name="guest-tracking"),
]
