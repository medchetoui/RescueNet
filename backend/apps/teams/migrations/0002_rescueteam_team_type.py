from django.db import migrations, models


def assign_demo_team_types(apps, schema_editor):
    RescueTeam = apps.get_model("teams", "RescueTeam")
    RescueTeam.objects.filter(code="TEAM-ALPHA").update(team_type="ambulance")
    RescueTeam.objects.filter(code="TEAM-BETA").update(team_type="fire")
    RescueTeam.objects.filter(code="TEAM-GAMMA").update(team_type="rescue")


class Migration(migrations.Migration):
    dependencies = [
        ("teams", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="rescueteam",
            name="team_type",
            field=models.CharField(
                choices=[
                    ("ambulance", "Ambulance"),
                    ("fire", "Incendie"),
                    ("rescue", "Secours"),
                ],
                default="rescue",
                max_length=16,
            ),
        ),
        migrations.RunPython(assign_demo_team_types, migrations.RunPython.noop),
    ]
