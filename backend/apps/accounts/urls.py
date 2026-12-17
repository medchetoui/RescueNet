from django.urls import path
from apps.accounts.views import (
    AccountRegisterView,
    CurrentSessionView,
    MeView,
    SessionLoginView,
    SessionRefreshView,
    ZoneListView,
)

urlpatterns = [
    path("accounts/", AccountRegisterView.as_view(), name="account-register"),
    path("sessions/", SessionLoginView.as_view(), name="session-login"),
    path("sessions/refresh/", SessionRefreshView.as_view(), name="session-refresh"),
    path("sessions/current/", CurrentSessionView.as_view(), name="session-logout"),
    path("me/", MeView.as_view(), name="me-profile"),
    path("zones/", ZoneListView.as_view(), name="zone-list"),
]
