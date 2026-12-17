from datetime import datetime
from zoneinfo import ZoneInfo

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import IsCoordinatorOrAdmin
from apps.incidents.models import Incident
from apps.missions.models import Intervention
from apps.teams.models import RescueTeam

CASABLANCA_TZ = ZoneInfo("Africa/Casablanca")


def _parse_casablanca_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=CASABLANCA_TZ)
    return dt


class StatsDashboardView(APIView):
    """
    Indicateurs et compteurs conformes aux règles de calcul de la section 3.15 (M12).
    Lecture seule : ne modifie aucun état métier (T09).
    """
    permission_classes = [IsCoordinatorOrAdmin]

    def get(self, request):
        user = request.user
        evaluated_at = timezone.now().astimezone(CASABLANCA_TZ)

        date_from_raw = request.query_params.get("date_from")
        date_to_raw = request.query_params.get("date_to")
        zone_param = request.query_params.get("zone")

        try:
            date_from = _parse_casablanca_dt(date_from_raw)
            date_to = _parse_casablanca_dt(date_to_raw)
        except ValueError:
            return Response(
                {"error": {"code": "validation_error", "message": "Format de date ISO invalide."}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        base_qs = Incident.objects.select_related(
            "incident_type", "validated_incident_type", "location", "location__zone"
        )

        # Périmètre selon rôle (EF-25)
        if user.role_code == Role.COORDINATOR and user.zone_id:
            base_qs = base_qs.filter(
                Q(location__zone_id=user.zone_id) | Q(location__zone__isnull=True)
            )
        elif zone_param:
            if zone_param == "unknown":
                base_qs = base_qs.filter(location__zone__isnull=True)
            else:
                base_qs = base_qs.filter(location__zone_id=zone_param)

        if date_from:
            base_qs = base_qs.filter(received_at__gte=date_from)
        if date_to:
            base_qs = base_qs.filter(received_at__lt=date_to)

        signals_received = base_qs.values("id").distinct().count()
        rejected_count = base_qs.filter(status=Incident.STATUS_REJETE).count()
        duplicate_count = base_qs.filter(status=Incident.STATUS_DOUBLON).count()

        primary_qs = base_qs.exclude(
            status__in=[Incident.STATUS_REJETE, Incident.STATUS_DOUBLON]
        )
        total_primary_incidents = primary_qs.count()
        closed_incidents = primary_qs.filter(status=Incident.STATUS_CLOTURE).count()
        active_incidents = total_primary_incidents - closed_incidents

        # Regroupement par catégorie (validée ou, à défaut, déclarée)
        category_counts: dict[str, dict] = {}
        for inc in primary_qs:
            eff = inc.effective_incident_type
            if eff.code not in category_counts:
                category_counts[eff.code] = {"code": eff.code, "label": eff.label, "count": 0}
            category_counts[eff.code]["count"] += 1

        # Regroupement par zone (« Zone inconnue » séparément)
        zone_counts: dict[str, dict] = {}
        for inc in primary_qs:
            loc = getattr(inc, "location", None)
            if loc and loc.zone_id:
                key = str(loc.zone_id)
                label = loc.zone.name
            else:
                key = "unknown"
                label = "Zone inconnue"
            if key not in zone_counts:
                zone_counts[key] = {"zone_id": None if key == "unknown" else int(key), "zone_name": label, "count": 0}
            zone_counts[key]["count"] += 1

        # Délai de prise en charge = première acceptation - réception serveur
        pickup_delays = []
        for inc in primary_qs.filter(mission_accepted_at__isnull=False):
            if inc.mission_accepted_at is None:
                continue
            delta_min = (inc.mission_accepted_at - inc.received_at).total_seconds() / 60.0
            if delta_min >= 0:
                pickup_delays.append(delta_min)

        # Équipes & missions
        teams_qs = RescueTeam.objects.filter(is_active=True)
        if user.role_code == Role.COORDINATOR and user.zone_id:
            teams_qs = teams_qs.filter(Q(zone_id=user.zone_id) | Q(zone__isnull=True))

        teams_available = teams_qs.filter(internal_status=RescueTeam.STATUS_AVAILABLE).count()
        teams_busy = teams_qs.filter(internal_status=RescueTeam.STATUS_BUSY).count()
        teams_unavailable = teams_qs.filter(internal_status=RescueTeam.STATUS_UNAVAILABLE).count()

        missions_qs = Intervention.objects.filter(incident__in=primary_qs)
        assigned_missions_count = missions_qs.filter(
            status__in=[Intervention.STATUS_ASSIGNED, Intervention.STATUS_IN_PROGRESS]
        ).count()

        accepted_missions = missions_qs.filter(
            accepted_at__isnull=False, team__isnull=False
        ).select_related("team")
        activity_by_team_map: dict[str, dict] = {}
        duration_minutes_list = []
        duration_anomalies = 0

        for m in accepted_missions:
            tid = str(m.team_id)
            if tid not in activity_by_team_map:
                activity_by_team_map[tid] = {
                    "team_id": tid,
                    "team_name": m.team.name,
                    "accepted_missions_count": 0,
                }
            activity_by_team_map[tid]["accepted_missions_count"] += 1

            if m.completed_at and m.accepted_at:
                dur = (m.completed_at - m.accepted_at).total_seconds() / 60.0
                if dur < 0:
                    duration_anomalies += 1
                else:
                    duration_minutes_list.append(dur)

        return Response(
            {
                "timezone": "Africa/Casablanca",
                "evaluated_at": evaluated_at.isoformat(),
                "filters": {
                    "date_from": date_from.isoformat() if date_from else None,
                    "date_to": date_to.isoformat() if date_to else None,
                    "zone": zone_param or (str(user.zone_id) if user.zone_id else None),
                },
                "signals_received": signals_received,
                "total_primary_incidents": total_primary_incidents,
                "excluded_rejected_count": rejected_count,
                "excluded_duplicate_count": duplicate_count,
                "active_incidents": active_incidents,
                "closed_incidents": closed_incidents,
                "by_category": list(category_counts.values()),
                "by_zone": list(zone_counts.values()),
                "teams": {
                    "available": teams_available,
                    "busy": teams_busy,
                    "unavailable": teams_unavailable,
                },
                "assigned_missions": assigned_missions_count,
                "activity_by_team": list(activity_by_team_map.values()),
                "pickup_delay": {
                    "usable_count": len(pickup_delays),
                    "average_minutes": round(sum(pickup_delays) / len(pickup_delays), 2)
                    if pickup_delays
                    else None,
                },
                "intervention_duration": {
                    "usable_count": len(duration_minutes_list),
                    "total_minutes": round(sum(duration_minutes_list), 2),
                    "average_minutes": round(
                        sum(duration_minutes_list) / len(duration_minutes_list), 2
                    )
                    if duration_minutes_list
                    else None,
                    "anomalies_count": duration_anomalies,
                },
            }
        )
