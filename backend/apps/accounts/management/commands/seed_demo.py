from typing import Any
import uuid
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import AppConfiguration, Role, User, Zone
from apps.ai_engine.models import AIAnalysis
from apps.contacts.models import ServiceProvider
from apps.incidents.models import (
    GuestTrackingProof,
    Incident,
    IncidentHistory,
    IncidentType,
    Location,
)
from apps.missions.models import Intervention, MissionEvent
from apps.notifications.models import Notification
from apps.teams.models import RescueTeam


def ensure_reference_data():
    roles_spec = [
        (Role.CITIZEN, "Citoyen inscrit", ["incident:create", "incident:read_own"]),
        (Role.COORDINATOR, "Coordinateur", ["incident:read_zone", "incident:verify", "mission:assign", "stats:read"]),
        (Role.TEAM_MEMBER, "Équipe d'intervention", ["mission:read_team", "mission:update"]),
        (Role.ADMIN, "Administrateur", ["admin:*", "stats:read"]),
        (Role.INSURER, "Assurance", ["insurance:read_own", "insurance:update_own"]),
    ]
    roles = {}
    for code, label, perms in roles_spec:
        obj, _ = Role.objects.get_or_create(
            code=code, defaults={"label": label, "permissions": perms}
        )
        roles[code] = obj

    types_spec = [
        (IncidentType.CIRCULATION, "Circulation"),
        (IncidentType.INCENDIE, "Incendie"),
        (IncidentType.INONDATION, "Inondation"),
        (IncidentType.ACCIDENT_DOMESTIQUE, "Accident domestique"),
        (IncidentType.URGENCE_MEDICALE, "Urgence médicale"),
        (IncidentType.AUTRE_DANGER, "Autre danger"),
    ]
    inc_types = {}
    for code, label in types_spec:
        obj, _ = IncidentType.objects.get_or_create(
            code=code, defaults={"label": label, "is_active": True}
        )
        inc_types[code] = obj

    return roles, inc_types


class Command(BaseCommand):
    help = "Initialise les référentiels et un jeu de données fictives de démonstration RescueNet."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Supprime les données métier fictives existantes avant de réinitialiser.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            Notification.objects.all().delete()
            MissionEvent.objects.all().delete()
            Intervention.objects.all().delete()
            AIAnalysis.objects.all().delete()
            IncidentHistory.objects.all().delete()
            GuestTrackingProof.objects.all().delete()
            Location.objects.all().delete()
            Incident.objects.all().delete()
            ServiceProvider.objects.all().delete()
            User.objects.all().delete()
            RescueTeam.objects.all().delete()
            Zone.objects.all().delete()
            self.stdout.write(self.style.WARNING("Base réinitialisée."))

        roles, inc_types = ensure_reference_data()

        # Zones fictives / contextuelles Casablanca
        zone_anfa, _ = Zone.objects.get_or_create(
            code="CASA-ANFA", defaults={"name": "Casablanca-Anfa", "city": "Casablanca"}
        )
        zone_maarif, _ = Zone.objects.get_or_create(
            code="CASA-MAARIF", defaults={"name": "Maârif", "city": "Casablanca"}
        )
        zone_hay, _ = Zone.objects.get_or_create(
            code="CASA-HAYHASSANI", defaults={"name": "Hay Hassani", "city": "Casablanca"}
        )

        # Équipes fictives de démonstration
        team_alpha, _ = RescueTeam.objects.get_or_create(
            code="TEAM-ALPHA",
            defaults={
                "name": "Équipe Alpha (Démo)",
                "team_type": RescueTeam.TEAM_TYPE_AMBULANCE,
                "zone": zone_anfa,
                "internal_status": RescueTeam.STATUS_AVAILABLE,
            },
        )
        if team_alpha.team_type != RescueTeam.TEAM_TYPE_AMBULANCE:
            team_alpha.team_type = RescueTeam.TEAM_TYPE_AMBULANCE
            team_alpha.save(update_fields=["team_type", "updated_at"])
        team_beta, _ = RescueTeam.objects.get_or_create(
            code="TEAM-BETA",
            defaults={
                "name": "Équipe Bêta (Démo)",
                "team_type": RescueTeam.TEAM_TYPE_FIRE,
                "zone": zone_anfa,
                "internal_status": RescueTeam.STATUS_AVAILABLE,
            },
        )
        if team_beta.team_type != RescueTeam.TEAM_TYPE_FIRE:
            team_beta.team_type = RescueTeam.TEAM_TYPE_FIRE
            team_beta.save(update_fields=["team_type", "updated_at"])
        team_gamma, _ = RescueTeam.objects.get_or_create(
            code="TEAM-GAMMA",
            defaults={
                "name": "Équipe Gamma (Démo)",
                "team_type": RescueTeam.TEAM_TYPE_RESCUE,
                "zone": zone_maarif,
                "internal_status": RescueTeam.STATUS_AVAILABLE,
            },
        )
        if team_gamma.team_type != RescueTeam.TEAM_TYPE_RESCUE:
            team_gamma.team_type = RescueTeam.TEAM_TYPE_RESCUE
            team_gamma.save(update_fields=["team_type", "updated_at"])

        # Comptes de démonstration fictifs (uniquement pour dev/soutenance)
        demo_pw = "RescueDemo2026!"
        citizen1, _ = User.objects.get_or_create(
            email="citoyen1@rescuenet.demo",
            defaults={"display_name": "Salma B. (Démo)", "role": roles[Role.CITIZEN]},
        )
        if not citizen1.has_usable_password():
            citizen1.set_password(demo_pw)
            citizen1.save()

        citizen2, _ = User.objects.get_or_create(
            email="citoyen2@rescuenet.demo",
            defaults={"display_name": "Yassine K. (Démo)", "role": roles[Role.CITIZEN]},
        )
        if not citizen2.has_usable_password():
            citizen2.set_password(demo_pw)
            citizen2.save()

        coord1, _ = User.objects.get_or_create(
            email="coordinateur1@rescuenet.demo",
            defaults={
                "display_name": "Nadia Coordinatrice",
                "role": roles[Role.COORDINATOR],
                "zone": zone_anfa,
            },
        )
        if not coord1.has_usable_password():
            coord1.set_password(demo_pw)
            coord1.save()

        coord2, _ = User.objects.get_or_create(
            email="coordinateur2@rescuenet.demo",
            defaults={
                "display_name": "Karim Coordinateur",
                "role": roles[Role.COORDINATOR],
                "zone": zone_anfa,
            },
        )
        if not coord2.has_usable_password():
            coord2.set_password(demo_pw)
            coord2.save()

        team_user1, _ = User.objects.get_or_create(
            email="equipe1@rescuenet.demo",
            defaults={
                "display_name": "Chef Équipe Alpha",
                "role": roles[Role.TEAM_MEMBER],
                "zone": zone_anfa,
                "team": team_alpha,
            },
        )
        if not team_user1.has_usable_password():
            team_user1.set_password(demo_pw)
            team_user1.save()

        team_user2, _ = User.objects.get_or_create(
            email="equipe2@rescuenet.demo",
            defaults={
                "display_name": "Chef Équipe Bêta",
                "role": roles[Role.TEAM_MEMBER],
                "zone": zone_anfa,
                "team": team_beta,
            },
        )
        if not team_user2.has_usable_password():
            team_user2.set_password(demo_pw)
            team_user2.save()

        admin_user, _ = User.objects.get_or_create(
            email="admin@rescuenet.demo",
            defaults={
                "display_name": "Administrateur Démo",
                "role": roles[Role.ADMIN],
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if not admin_user.has_usable_password():
            admin_user.set_password(demo_pw)
            admin_user.save()

        insurer_user, _ = User.objects.get_or_create(
            email="assurance1@rescuenet.demo",
            defaults={"display_name": "Assurance Démo", "role": roles[Role.INSURER]},
        )
        if not insurer_user.password:
            insurer_user.set_password(demo_pw)
            insurer_user.save()

        # Annuaire de contacts configurable (aucun numéro officiel inventé)
        contacts_seed = [
            (
                ServiceProvider.CAT_SECOURS,
                zone_anfa,
                "Secours d'urgence compétents (composeur direct)",
                "",
                "À vérifier localement avant usage réel",
                ServiceProvider.STATUS_UNVERIFIED,
                "Ouvrir le téléphone sans numéro prérempli si non vérifié.",
            ),
            (
                ServiceProvider.CAT_PROTECTION,
                zone_anfa,
                "Protection Civile — Secteur Démo",
                "",
                "Référentiel local non raccordé",
                ServiceProvider.STATUS_UNVERIFIED,
                "Prototype universitaire : aucun raccordement officiel.",
            ),
            (
                ServiceProvider.CAT_POLICE,
                zone_anfa,
                "Police / Gendarmerie Royale (selon zone)",
                "",
                "Annuaire en attente de vérification",
                ServiceProvider.STATUS_UNVERIFIED,
                "Ne jamais présumer la compétence territoriale sans vérification.",
            ),
            (
                ServiceProvider.CAT_ASSURANCE,
                None,
                "Assistance Assurance Auto Démo",
                "0500000001",
                "Jeu d'essai pédagogique fictif",
                ServiceProvider.STATUS_VERIFIED,
                "Numéro fictif exclusivement réservé à la démonstration.",
            ),
            (
                ServiceProvider.CAT_ASSISTANCE_AUTO,
                zone_anfa,
                "Dépannage & Remorquage Anfa Démo",
                "0500000002",
                "Jeu d'essai pédagogique fictif",
                ServiceProvider.STATUS_VERIFIED,
                "Numéro fictif exclusivement réservé à la démonstration.",
            ),
        ]
        for cat, z, name, phone, src, v_status, notes in contacts_seed:
            ServiceProvider.objects.get_or_create(
                display_name=name,
                defaults={
                    "service_category": cat,
                    "zone": z,
                    "phone_number": phone,
                    "verification_source": src,
                    "last_verified_at": date(2026, 12, 1)
                    if v_status == ServiceProvider.STATUS_VERIFIED
                    else None,
                    "verification_status": v_status,
                    "notes": notes,
                },
            )

        # Configurations applicatives
        AppConfiguration.objects.get_or_create(
            key="retention_policy",
            defaults={
                "value": {"incident_days": 30, "audit_days": 14, "draft_days": 7},
                "description": "Durées pédagogiques de conservation des données de démonstration.",
            },
        )
        AppConfiguration.objects.get_or_create(
            key="prototype_disclaimer",
            defaults={
                "value": {
                    "text": "RescueNet est un prototype universitaire d'assistance et ne remplace pas les secours officiels."
                },
                "description": "Message obligatoire de limite de responsabilité.",
            },
        )

        # Incidents fictifs couvrant les 6 catégories (si absents)
        if not Incident.objects.exists():
            now = timezone.now()
            samples: list[dict[str, Any]] = [
                {
                    "ref": "INC-2026-0001",
                    "cap": Incident.CAPACITY_TEMOIN,
                    "type": IncidentType.CIRCULATION,
                    "author": None,
                    "desc": "Deux voitures se sont heurtées près du pont sur le boulevard d'Anfa. Je ne vois pas les occupants.",
                    "people": None,
                    "injuries": Incident.INJURIES_INCONNU,
                    "danger": Incident.DANGER_MODERE,
                    "status": Incident.STATUS_NOUVEAU,
                    "lat": Decimal("33.591200"),
                    "lon": Decimal("-7.638900"),
                    "source": Location.SOURCE_GPS,
                    "landmark": "Boulevard d'Anfa, près du pont (Fictif)",
                    "zone": zone_anfa,
                    "guest_secret": "demo-secret-inc-0001",
                },
                {
                    "ref": "INC-2026-0002",
                    "cap": Incident.CAPACITY_VICTIME,
                    "type": IncidentType.INCENDIE,
                    "author": citizen1,
                    "desc": "Début de fumée épaisse au rez-de-chaussée d'un local commercial fermé, odeur de plastique brûlé.",
                    "people": 2,
                    "injuries": Incident.INJURIES_NON,
                    "danger": Incident.DANGER_ELEVE,
                    "status": Incident.STATUS_EN_VERIFICATION,
                    "lat": Decimal("33.584100"),
                    "lon": Decimal("-7.631500"),
                    "source": Location.SOURCE_MAP_MANUAL,
                    "landmark": "Rue Normandie, Maârif (Fictif)",
                    "zone": zone_anfa,
                },
                {
                    "ref": "INC-2026-0003",
                    "cap": Incident.CAPACITY_TIERS,
                    "type": IncidentType.INONDATION,
                    "author": citizen2,
                    "desc": "Montée rapide d'eau pluviale dans le passage souterrain après forte pluie, véhicule bloqué.",
                    "people": 1,
                    "injuries": Incident.INJURIES_INCONNU,
                    "danger": Incident.DANGER_MODERE,
                    "status": Incident.STATUS_NOUVEAU,
                    "lat": None,
                    "lon": None,
                    "source": Location.SOURCE_TEXT_ONLY,
                    "landmark": "Trémie près du rond-point Oulmès (Fictif, sans GPS)",
                    "zone": None,
                },
                {
                    "ref": "INC-2026-0004",
                    "cap": Incident.CAPACITY_TEMOIN,
                    "type": IncidentType.URGENCE_MEDICALE,
                    "author": citizen1,
                    "desc": "Personne prise d'un malaise soudain à la sortie de la station, consciente mais très faible.",
                    "people": 1,
                    "injuries": Incident.INJURIES_OUI,
                    "danger": Incident.DANGER_ELEVE,
                    "status": Incident.STATUS_INTERVENTION_DEMANDEE,
                    "lat": Decimal("33.589000"),
                    "lon": Decimal("-7.624000"),
                    "source": Location.SOURCE_GPS,
                    "landmark": "Station tramway Anfa (Fictif)",
                    "zone": zone_anfa,
                },
                {
                    "ref": "INC-2026-0005",
                    "cap": Incident.CAPACITY_VICTIME,
                    "type": IncidentType.ACCIDENT_DOMESTIQUE,
                    "author": citizen2,
                    "desc": "Chute dans l'escalier d'un immeuble, douleur importante à la cheville.",
                    "people": 1,
                    "injuries": Incident.INJURIES_OUI,
                    "danger": Incident.DANGER_FAIBLE,
                    "status": Incident.STATUS_CLOTURE,
                    "lat": Decimal("33.575000"),
                    "lon": Decimal("-7.641000"),
                    "source": Location.SOURCE_GPS,
                    "landmark": "Résidence Les Orangers, Maârif (Fictif)",
                    "zone": zone_maarif,
                },
                {
                    "ref": "INC-2026-0006",
                    "cap": Incident.CAPACITY_TEMOIN,
                    "type": IncidentType.AUTRE_DANGER,
                    "author": citizen1,
                    "desc": "Câble électrique décroché au-dessus du trottoir suite au vent fort.",
                    "people": None,
                    "injuries": Incident.INJURIES_NON,
                    "danger": Incident.DANGER_ELEVE,
                    "status": Incident.STATUS_NOUVEAU,
                    "lat": Decimal("33.568000"),
                    "lon": Decimal("-7.661000"),
                    "source": Location.SOURCE_MAP_MANUAL,
                    "landmark": "Avenue Hay Hassani (Fictif)",
                    "zone": zone_hay,
                },
            ]

            for item in samples:
                inc = Incident.objects.create(
                    reference=item["ref"],
                    reporting_capacity=item["cap"],
                    incident_type=inc_types[item["type"]],
                    author=item["author"],
                    description=item["desc"],
                    people_count=item["people"],
                    injuries=item["injuries"],
                    danger_level=item["danger"],
                    status=item["status"],
                    idempotency_key=f"seed-{item['ref']}-{uuid.uuid4().hex[:8]}",
                    payload_hash="seed",
                    retention_expires_at=now + timedelta(days=30),
                )
                Location.objects.create(
                    incident=inc,
                    latitude=item["lat"],
                    longitude=item["lon"],
                    source=item["source"],
                    landmark=item["landmark"],
                    zone=item["zone"],
                    is_confirmed=item["lat"] is not None,
                )
                if item.get("guest_secret"):
                    GuestTrackingProof.create_for_incident(inc, raw_secret=item["guest_secret"])

                IncidentHistory.objects.create(
                    incident=inc,
                    actor=item["author"],
                    actor_label=item["author"].display_name if item["author"] else "Invité (Témoin)",
                    action="signalement_recu",
                    new_values={"status": Incident.STATUS_NOUVEAU, "incident_type": item["type"]},
                    reason="Signalement initial de démonstration",
                )

                if item["ref"] == "INC-2026-0001":
                    AIAnalysis.objects.create(
                        incident=inc,
                        model_name=settings.OLLAMA_MODEL,
                        source_description_version=1,
                        status=AIAnalysis.STATUS_COMPLETED,
                        suggested_category="circulation",
                        known_facts=["Collision entre deux voitures près d'un pont sur le boulevard d'Anfa."],
                        unknown_information=[
                            "Nombre d'occupants inconnu.",
                            "Présence de blessés non confirmée (inconnue).",
                        ],
                        indicative_priority="indeterminee",
                        justification="Le témoin précise ne pas voir les occupants.",
                        summary="Collision signalée entre deux véhicules près du pont d'Anfa. Le bilan humain reste inconnu.",
                        suggested_service_categories=["police_gendarmerie", "secours_competents"],
                        warnings=["Ne pas supposer l'absence de blessés."],
                        completed_at=now,
                    )

                if item["status"] == Incident.STATUS_INTERVENTION_DEMANDEE:
                    inc.intervention_requested_at = now - timedelta(minutes=10)
                    inc.save(update_fields=["intervention_requested_at"])
                    m = Intervention.objects.create(
                        incident=inc,
                        status=Intervention.STATUS_REQUESTED,
                        instructions="Vérifier l'état de la personne à la sortie de la station.",
                    )
                    MissionEvent.objects.create(
                        intervention=m,
                        author=coord1,
                        event_type=MissionEvent.TYPE_REQUESTED,
                        note="Demande d'intervention ouverte par la coordination.",
                        source=MissionEvent.SOURCE_COORDINATOR,
                    )

                if item["status"] == Incident.STATUS_CLOTURE:
                    inc.intervention_requested_at = now - timedelta(minutes=30)
                    inc.team_assigned_at = now - timedelta(minutes=26)
                    inc.mission_accepted_at = now - timedelta(minutes=23)
                    inc.intervention_completed_at = now - timedelta(minutes=5)
                    inc.closed_at = now
                    inc.save()
                    m = Intervention.objects.create(
                        incident=inc,
                        team=team_gamma,
                        status=Intervention.STATUS_COMPLETED,
                        instructions="Assistance et bilan initial sur place.",
                        final_observations="Personne prise en charge par ses proches après bilan.",
                        assigned_at=inc.team_assigned_at,
                        accepted_at=inc.mission_accepted_at,
                        completed_at=inc.intervention_completed_at,
                    )
                    MissionEvent.objects.create(
                        intervention=m,
                        author=coord1,
                        event_type=MissionEvent.TYPE_COMPLETED,
                        note="Intervention terminée et contrôlée.",
                        source=MissionEvent.SOURCE_COORDINATOR,
                    )

        self.stdout.write(self.style.SUCCESS("Jeu de données de démonstration RescueNet prêt."))
