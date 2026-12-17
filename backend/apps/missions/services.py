from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.audit.models import AuditLog
from apps.audit.services import log_audit_event
from apps.incidents.models import Incident, IncidentHistory
from apps.incidents.services import ConflictError
from apps.missions.models import Intervention, MissionEvent
from apps.notifications.models import Notification
from apps.teams.models import RescueTeam


def assign_mission_atomic(
    *,
    mission_id,
    team_id,
    expected_version: int,
    actor,
    request=None,
) -> Intervention:
    """
    Affecte une équipe disponible à une mission dans une transaction verrouillée.
    Si deux coordinateurs tentent l'opération simultanément, un seul réussit ;
    le second reçoit HTTP 409 Conflict (EF-18, T07).
    """
    try:
        with transaction.atomic():
            mission = (
                Intervention.objects.select_for_update()
                .select_related("incident", "incident__location")
                .filter(id=mission_id)
                .first()
            )
            if not mission:
                raise ValueError("Mission introuvable.")

            if mission.version != expected_version:
                log_audit_event(
                    action="mission_assign_conflict_version",
                    target_type="Intervention",
                    target_id=str(mission.id),
                    result=AuditLog.RESULT_CONFLICT,
                    actor=actor,
                    request=request,
                )
                raise ConflictError(
                    "La mission a déjà été modifiée ou attribuée. Veuillez actualiser."
                )

            if mission.status != Intervention.STATUS_REQUESTED or mission.team_id is not None:
                raise ConflictError("Cette mission a déjà été attribuée ou clôturée.")

            team = RescueTeam.objects.select_for_update().filter(id=team_id, is_active=True).first()
            if not team:
                raise ValueError("Équipe introuvable ou inactive.")

            if team.internal_status != RescueTeam.STATUS_AVAILABLE:
                raise ConflictError(
                    f"L'équipe « {team.name} » n'est pas disponible actuellement."
                )

            if Intervention.objects.filter(
                team=team, status__in=Intervention.ACTIVE_STATUSES
            ).exists():
                raise ConflictError(
                    f"L'équipe « {team.name} » possède déjà une mission active."
                )

            incident = Incident.objects.select_for_update().get(id=mission.incident_id)
            if incident.status != Incident.STATUS_INTERVENTION_DEMANDEE:
                raise ConflictError(
                    "Le dossier n'est pas dans l'état « Intervention demandée »."
                )

            now = timezone.now()
            mission.team = team
            mission.status = Intervention.STATUS_ASSIGNED
            mission.assigned_at = now
            mission.version += 1
            mission.save()

            team.internal_status = RescueTeam.STATUS_BUSY
            team.save(update_fields=["internal_status", "updated_at"])

            prev_status = incident.status
            incident.status = Incident.STATUS_EQUIPE_AFFECTEE
            incident.team_assigned_at = now
            incident.version += 1
            incident.save()

            actor_label = actor.display_name or actor.email
            MissionEvent.objects.create(
                intervention=mission,
                author=actor,
                event_type=MissionEvent.TYPE_ASSIGNED,
                note=f"Équipe {team.name} affectée à la mission.",
                source=MissionEvent.SOURCE_COORDINATOR,
            )
            IncidentHistory.objects.create(
                incident=incident,
                actor=actor,
                actor_label=actor_label,
                action="transition_equipe_affectee",
                previous_values={"status": prev_status, "team_id": None},
                new_values={"status": incident.status, "team_id": str(team.id), "team_name": team.name},
                reason=f"Affectation de l'équipe {team.name}",
            )

            # Avis interne pour les membres de l'équipe (M11)
            for member in User.objects.filter(team=team, is_active=True, is_suspended=False):
                Notification.objects.create(
                    recipient=member,
                    incident=incident,
                    event_type="mission_assigned",
                    title=f"Nouvelle mission attribuée ({incident.reference})",
                    message=f"Votre équipe ({team.name}) a été affectée au dossier {incident.reference}.",
                )

            if incident.author_id:
                Notification.objects.create(
                    recipient=incident.author,
                    incident=incident,
                    event_type="incident_equipe_affectee",
                    title=f"Mise à jour {incident.reference}",
                    message="Une équipe d'intervention interne a été affectée dans le prototype.",
                )

            log_audit_event(
                action="mission_assigned",
                target_type="Intervention",
                target_id=str(mission.id),
                result=AuditLog.RESULT_SUCCESS,
                actor=actor,
                request=request,
                details={"team_id": str(team.id), "incident_id": str(incident.id)},
            )
            return mission
    except IntegrityError:
        raise ConflictError("Conflit d'affectation simultané détecté. Veuillez actualiser.")


def record_mission_event_atomic(
    *,
    mission_id,
    event_type: str,
    expected_version: int,
    actor,
    note: str = "",
    reason: str = "",
    request=None,
) -> Intervention:
    note = (note or "").strip()
    reason = (reason or "").strip()
    is_coordinator = actor.role_code == Role.COORDINATOR

    with transaction.atomic():
        mission = (
            Intervention.objects.select_for_update()
            .select_related("incident", "team")
            .filter(id=mission_id)
            .first()
        )
        if not mission:
            raise ValueError("Mission introuvable.")

        if mission.version != expected_version:
            raise ConflictError(
                "La mission a été modifiée entre-temps. Veuillez recharger."
            )

        if is_coordinator and event_type in (
            MissionEvent.TYPE_ACCEPTED,
            MissionEvent.TYPE_COMPLETED,
        ) and not reason:
            raise ValueError(
                "Une justification est obligatoire lorsqu'un coordinateur consigne une action d'équipe."
            )

        incident = Incident.objects.select_for_update().get(id=mission.incident_id)
        now = timezone.now()
        actor_label = actor.display_name or actor.email
        source = (
            MissionEvent.SOURCE_COORDINATOR
            if is_coordinator
            else MissionEvent.SOURCE_TEAM
        )

        if event_type == MissionEvent.TYPE_ACCEPTED:
            if mission.status != Intervention.STATUS_ASSIGNED:
                raise ConflictError(
                    "Seule une mission au statut « Équipe affectée » peut être acceptée."
                )
            mission.status = Intervention.STATUS_IN_PROGRESS
            mission.accepted_at = now
            mission.version += 1
            mission.save()

            prev_inc_status = incident.status
            incident.status = Incident.STATUS_INTERVENTION_EN_COURS
            incident.mission_accepted_at = now
            incident.version += 1
            incident.save()

            MissionEvent.objects.create(
                intervention=mission,
                author=actor,
                event_type=MissionEvent.TYPE_ACCEPTED,
                note=note or "Mission prise en charge.",
                source=source,
            )
            IncidentHistory.objects.create(
                incident=incident,
                actor=actor,
                actor_label=actor_label,
                action="transition_intervention_en_cours",
                previous_values={"status": prev_inc_status},
                new_values={"status": incident.status, "source": source},
                reason=reason or note or "Prise en charge de la mission",
            )

        elif event_type == MissionEvent.TYPE_OBSERVATION:
            if mission.status not in (
                Intervention.STATUS_ASSIGNED,
                Intervention.STATUS_IN_PROGRESS,
            ):
                raise ConflictError(
                    "Les observations ne sont possibles que sur une mission active."
                )
            if not note:
                raise ValueError("Le texte de l'observation ne peut pas être vide.")
            mission.version += 1
            mission.save(update_fields=["version"])
            MissionEvent.objects.create(
                intervention=mission,
                author=actor,
                event_type=MissionEvent.TYPE_OBSERVATION,
                note=note,
                source=source,
            )
            IncidentHistory.objects.create(
                incident=incident,
                actor=actor,
                actor_label=actor_label,
                action="mission_observation",
                previous_values={},
                new_values={"source": source},
                reason=note,
            )

        elif event_type == MissionEvent.TYPE_COMPLETED:
            if mission.status != Intervention.STATUS_IN_PROGRESS:
                raise ConflictError(
                    "La mission doit d'abord être en cours avant de confirmer sa fin."
                )
            mission.status = Intervention.STATUS_COMPLETED
            mission.completed_at = now
            if note:
                mission.final_observations = note
            mission.version += 1
            mission.save()

            if mission.team_id:
                team = RescueTeam.objects.select_for_update().get(id=mission.team_id)
                team.internal_status = RescueTeam.STATUS_AVAILABLE
                team.save(update_fields=["internal_status", "updated_at"])

            prev_inc_status = incident.status
            incident.status = Incident.STATUS_INTERVENTION_TERMINEE
            incident.intervention_completed_at = now
            incident.version += 1
            incident.save()

            MissionEvent.objects.create(
                intervention=mission,
                author=actor,
                event_type=MissionEvent.TYPE_COMPLETED,
                note=note or "Fin d'intervention confirmée.",
                source=source,
            )
            IncidentHistory.objects.create(
                incident=incident,
                actor=actor,
                actor_label=actor_label,
                action="transition_intervention_terminee",
                previous_values={"status": prev_inc_status},
                new_values={"status": incident.status, "source": source},
                reason=reason or note or "Fin d'intervention confirmée",
            )

            # Notifier les coordinateurs de la zone
            coord_qs = User.objects.filter(
                role__code=Role.COORDINATOR, is_active=True, is_suspended=False
            )
            loc = getattr(incident, "location", None)
            if loc and loc.zone_id:
                coord_qs = coord_qs.filter(zone_id=loc.zone_id)
            for coord in coord_qs:
                Notification.objects.create(
                    recipient=coord,
                    incident=incident,
                    event_type="mission_completed",
                    title=f"Intervention terminée ({incident.reference})",
                    message=f"L'intervention sur le dossier {incident.reference} attend votre contrôle de clôture.",
                )
        else:
            raise ValueError("Type d'événement de mission non pris en charge.")

        log_audit_event(
            action=f"mission_event_{event_type}",
            target_type="Intervention",
            target_id=str(mission.id),
            result=AuditLog.RESULT_SUCCESS,
            actor=actor,
            request=request,
            details={"source": source, "version": mission.version},
        )
        return mission
