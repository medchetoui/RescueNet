from rest_framework import serializers

from apps.accounts.models import Role, User
from apps.incidents.models import Incident, IncidentType
from apps.insurance.models import InsuranceClaim

# Seule l'étape suivante est autorisée : pending -> dispatched -> constat_done -> closed
NEXT_STATUS = {
    InsuranceClaim.STATUS_PENDING: InsuranceClaim.STATUS_DISPATCHED,
    InsuranceClaim.STATUS_DISPATCHED: InsuranceClaim.STATUS_CONSTAT_DONE,
    InsuranceClaim.STATUS_CONSTAT_DONE: InsuranceClaim.STATUS_CLOSED,
}


class InsuranceClaimSerializer(serializers.ModelSerializer):
    """Lecture d'un dossier."""

    incident_reference = serializers.CharField(source="incident.reference", read_only=True)
    insurer_email = serializers.CharField(
        source="insurer_user.email", read_only=True, default=None
    )
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = InsuranceClaim
        fields = (
            "id",
            "incident",
            "incident_reference",
            "company_name",
            "insurer_email",
            "constatateur_name",
            "status",
            "status_label",
            "notes",
            "created_at",
            "updated_at",
        )


class InsuranceClaimCreateSerializer(serializers.Serializer):
    """Transfert d'un accident vers une assurance."""

    incident = serializers.PrimaryKeyRelatedField(queryset=Incident.objects.all())
    company_name = serializers.CharField(max_length=120)
    insurer_email = serializers.EmailField()

    def validate_incident(self, incident):
        incident_type = incident.validated_incident_type or incident.incident_type
        if incident_type.code != IncidentType.CIRCULATION:
            raise serializers.ValidationError("Seul un accident de circulation peut être transféré.")
        if incident.status in (Incident.STATUS_REJETE, Incident.STATUS_DOUBLON):
            raise serializers.ValidationError("Un dossier rejeté ou en doublon ne peut pas être transféré.")
        return incident

    def validate_insurer_email(self, email):
        insurer = User.objects.filter(
            email=email.strip().lower(),
            role__code=Role.INSURER,
            is_active=True,
            is_suspended=False,
        ).first()
        if insurer is None:
            raise serializers.ValidationError("Aucun compte assurance actif avec ce courriel.")
        return insurer


class InsuranceClaimUpdateSerializer(serializers.ModelSerializer):
    """Constatateur, statut et notes uniquement."""

    class Meta:
        model = InsuranceClaim
        fields = ("constatateur_name", "status", "notes")

    def validate(self, attrs):
        claim = self.instance
        if claim.status == InsuranceClaim.STATUS_CLOSED:
            raise serializers.ValidationError({"status": "Ce dossier est clôturé."})
        new_status = attrs.get("status", claim.status)
        if new_status != claim.status and new_status != NEXT_STATUS[claim.status]:
            raise serializers.ValidationError({"status": "Changement de statut non autorisé."})
        name = attrs.get("constatateur_name", claim.constatateur_name)
        if new_status != InsuranceClaim.STATUS_PENDING and not name.strip():
            raise serializers.ValidationError(
                {"constatateur_name": "Indiquez le nom du constatateur."}
            )
        return attrs
