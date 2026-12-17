from django.urls import path
from apps.contacts.views import ContactDirectoryListView, IncidentContactLogView

urlpatterns = [
    path("contacts/", ContactDirectoryListView.as_view(), name="contact-directory"),
    path("incidents/<uuid:pk>/contacts/", IncidentContactLogView.as_view(), name="incident-contact-log"),
]
