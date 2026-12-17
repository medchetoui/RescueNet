from django.utils import timezone
from rest_framework import generics, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsActiveAccount
from apps.notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    incident_reference = serializers.CharField(
        source="incident.reference", read_only=True, default=None
    )

    class Meta:
        model = Notification
        fields = (
            "id",
            "incident_id",
            "incident_reference",
            "event_type",
            "title",
            "message",
            "channel",
            "is_read",
            "read_at",
            "created_at",
        )


class NotificationListView(generics.ListAPIView):
    permission_classes = [IsActiveAccount]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Notification.objects.none()
        return Notification.objects.select_related("incident").filter(
            recipient=self.request.user
        )


class NotificationMarkReadView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request, pk):
        notif = Notification.objects.filter(id=pk, recipient=request.user).first()
        if not notif:
            return Response(
                {"error": {"code": "not_found", "message": "Notification introuvable."}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if not notif.is_read:
            notif.is_read = True
            notif.read_at = timezone.now()
            notif.save(update_fields=["is_read", "read_at"])
        return Response(NotificationSerializer(notif).data)


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request):
        now = timezone.now()
        updated = Notification.objects.filter(
            recipient=request.user, is_read=False
        ).update(is_read=True, read_at=now)
        return Response({"marked_read": updated}, status=status.HTTP_200_OK)
