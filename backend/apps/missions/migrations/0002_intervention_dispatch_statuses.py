from django.db import migrations, models


ACTIVE_STATUSES = [
    "requested",
    "assigned",
    "accepted",
    "en_route",
    "on_scene",
    "transporting",
    "in_progress",
]


class Migration(migrations.Migration):
    dependencies = [
        ("missions", "0001_initial"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="intervention",
            name="unique_active_mission_per_incident",
        ),
        migrations.RemoveConstraint(
            model_name="intervention",
            name="unique_active_mission_per_team",
        ),
        migrations.AlterField(
            model_name="intervention",
            name="status",
            field=models.CharField(
                choices=[
                    ("requested", "Intervention demandée"),
                    ("assigned", "Équipe affectée"),
                    ("accepted", "Prise en charge acceptée"),
                    ("en_route", "Équipe en route"),
                    ("on_scene", "Équipe arrivée sur place"),
                    ("transporting", "Transport vers l’hôpital"),
                    ("in_progress", "Intervention en cours"),
                    ("completed", "Intervention terminée"),
                    ("cancelled", "Annulée"),
                ],
                db_index=True,
                default="requested",
                max_length=24,
            ),
        ),
        migrations.AlterField(
            model_name="missionevent",
            name="event_type",
            field=models.CharField(
                choices=[
                    ("requested", "Demande d'intervention"),
                    ("assigned", "Affectation d'équipe"),
                    ("accepted", "Prise en charge acceptée"),
                    ("en_route", "Équipe en route"),
                    ("on_scene", "Équipe arrivée sur place"),
                    ("transporting", "Transport vers l’hôpital"),
                    ("observation", "Observation"),
                    ("completed", "Fin confirmée"),
                    ("coordinator_recorded", "Consigné par coordinateur"),
                    ("cancelled", "Annulée"),
                ],
                max_length=32,
            ),
        ),
        migrations.AddConstraint(
            model_name="intervention",
            constraint=models.UniqueConstraint(
                condition=models.Q(status__in=ACTIVE_STATUSES),
                fields=("incident",),
                name="unique_active_mission_per_incident",
            ),
        ),
        migrations.AddConstraint(
            model_name="intervention",
            constraint=models.UniqueConstraint(
                condition=models.Q(
                    ("team__isnull", False),
                    ("status__in", ACTIVE_STATUSES),
                ),
                fields=("team",),
                name="unique_active_mission_per_team",
            ),
        ),
    ]
