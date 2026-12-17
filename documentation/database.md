# Modèle de base de données — RescueNet (PostgreSQL)

## 1. Diagramme Entité-Association (ERD)

```mermaid
erDiagram
    Role ||--o{ User : autorise
    Zone ||--o{ User : couvre
    Zone ||--o{ RescueTeam : rattache
    RescueTeam ||--o{ User : regroupe

    User ||--o{ Incident : declare
    IncidentType ||--o{ Incident : classe
    Incident ||--o| Incident : parent_doublon
    Incident ||--|| Location : situe
    Zone ||--o{ Location : localise
    Incident ||--o| GuestTrackingProof : protege
    Incident ||--o{ IncidentMedia : contient
    Incident ||--o{ IncidentHistory : documente
    Incident ||--o{ AIAnalysis : recoit
    Incident ||--o{ Intervention : motive
    RescueTeam ||--o{ Intervention : traite
    Intervention ||--o{ MissionEvent : trace
    ServiceProvider ||--o{ IncidentContact : concerne
    Incident ||--o{ IncidentContact : trace_contact
    User ||--o{ Notification : recoit_avis
    Incident ||--o{ Notification : genere
    User ||--o{ AuditLog : execute
```

---

## 2. Dictionnaire des entités implémentées

| Entité | Table / App | Contraintes et index clés |
|---|---|---|
| `Role` | `accounts.Role` | `code` unique (`citizen`, `coordinator`, `team`, `admin`) |
| `Zone` | `accounts.Zone` | `code` unique ; permet d'isoler « Zone inconnue » quand `NULL` |
| `User` | `accounts.User` | `email` unique normalisé en minuscules, `is_suspended`, FK vers `Role`, `Zone?`, `RescueTeam?` |
| `RevokedToken` | `accounts.RevokedToken` | `jti` unique indexé pour révocation immédiate des JWT |
| `AppConfiguration` | `accounts.AppConfiguration` | Clés de configuration (durées de conservation, mentions) |
| `RescueTeam` | `teams.RescueTeam` | `code` unique, `internal_status` (`available`, `busy`, `unavailable`) |
| `IncidentType` | `incidents.IncidentType` | 6 codes officiels (`circulation`, `incendie`, `inondation`, `accident_domestique`, `urgence_medicale`, `autre_danger`) |
| `Incident` | `incidents.Incident` | UUID PK, `reference` unique (`INC-YYYY-XXXX`), `idempotency_key` unique, `payload_hash`, `version`, `people_count` nullable (`NULL` = inconnu), index `(status, received_at)` |
| `GuestTrackingProof` | `incidents.GuestTrackingProof` | OneToOne vers `Incident`, conserve uniquement `salt` + `proof_hash` (HMAC-SHA256 avec pepper serveur) |
| `Location` | `incidents.Location` | OneToOne vers `Incident`, CheckConstraints `latitude ∈ [-90, 90]`, `longitude ∈ [-180, 180]`, `initial_snapshot` JSON |
| `IncidentMedia` | `incidents.IncidentMedia` | Contrainte d'unicité `(incident, upload_idempotency_key)`, clé de stockage privée hors URL publique |
| `IncidentHistory` | `incidents.IncidentHistory` | Immuable, trié par `(server_timestamp, id)` |
| `AIAnalysis` | `ai_engine.AIAnalysis` | Conserve la sortie JSON validée, `source_description_version` et `human_decision` distincts |
| `Intervention` | `missions.Intervention` | Contraintes partielles d'unicité : **1 seule mission active par incident** et **1 seule mission active par équipe** |
| `MissionEvent` | `missions.MissionEvent` | Fil d'acceptation, observations et fin avec `source` (`team`/`coordinator`) |
| `ServiceProvider` | `contacts.ServiceProvider` | Annuaire configurable (`verification_status` = `verified`/`unverified`) |
| `IncidentContact` | `contacts.IncidentContact` | Distingue `composeur_ouvert`, `partage_lance`, `contact_confirme` |
| `Notification` | `notifications.Notification` | Avis internes in-app par utilisateur |
| `AuditLog` | `audit.AuditLog` | Trace les succès, refus et conflits sans jamais journaliser secrets, mots de passe ou récits |

---

## 3. Politique de rétention et purge (Section 5.2)

- Brouillons locaux mobile : conservation maximale de **7 jours** avec suppression immédiate après accusé de réception complet.
- Dossiers fictifs, médias et historiques : expiration configurée à **30 jours** (`retention_expires_at`), purgeable depuis Django Admin.
- Journaux techniques d'audit : purge des entrées de plus de **14 jours** via action d'administration dédiée.
