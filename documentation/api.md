# Contrat de l'API REST — RescueNet (`/api/v1/`)

Toutes les routes métier sont préfixées par `/api/v1/`.  
- **Documentation interactive Swagger / OpenAPI** : `/api/docs/` et `/api/schema/`
- **Format** : JSON (et `multipart/form-data` pour les photos)
- **Pagination** : 20 éléments par page (`page`, `page_size`)
- **Fuseau horaire** : enregistrement UTC, conversion `Africa/Casablanca` côté affichage et statistiques

---

## 1. Authentification & Profils (`apps.accounts`)

| Méthode & Chemin | Accès | Description | Codes HTTP |
|---|---|---|---|
| `POST /api/v1/accounts/` | Public | Inscription citoyenne (refuse tout champ privilégié tel que `role`, `is_staff`, `zone`, `team`) | `201`, `400` |
| `POST /api/v1/sessions/` | Public | Ouverture de session JWT (`access` 15 min, `refresh` 7 j) + profil et rôle | `200`, `401` |
| `POST /api/v1/sessions/refresh/` | Public | Renouvellement du jeton d'accès (vérifie la table `RevokedToken`) | `200`, `401` |
| `DELETE /api/v1/sessions/current/` | Authentifié | Révocation immédiate de la session (`jti` access + refresh) | `200`, `401` |
| `GET / PATCH /api/v1/me/` | Authentifié | Lecture ou modification du profil (`current_password` requis pour courriel/mot de passe) | `200`, `400`, `401` |
| `GET /api/v1/zones/` | Public | Liste des zones actives configurées | `200` |

---

## 2. Signalements, Médias & Suivi invité (`apps.incidents`)

| Méthode & Chemin | Accès | Description | Codes HTTP |
|---|---|---|---|
| `GET /api/v1/incident-types/` | Public | Liste des 6 catégories actives | `200` |
| `POST /api/v1/incidents/` | Invité ou Authentifié | Création transactionnelle avec en-tête obligatoire `Idempotency-Key` | `201` (nouveau), `200` (réessai identique), `409` (clé réutilisée avec contenu différent), `400` |
| `GET /api/v1/incidents/` | Authentifié | Liste filtrée par rôle (`status`, `incident_type`, `zone`, `unlocated=true`, `date_from`, `date_to`, `search`) | `200`, `401`, `403` |
| `GET /api/v1/incidents/{id}/` | Authentifié | Détail filtré par rôle (citoyen = ses dossiers uniquement, coordinateur = sa zone + sans zone, équipe = ses missions sans identité déclarant) | `200`, `403`, `404` |
| `POST /api/v1/tracking/` | Public | Suivi invité : exige `reference` + `tracking_secret` dans le corps JSON ; retourne uniquement l'état public réduit | `200`, `403` |
| `POST /api/v1/incidents/{id}/media/` | Auteur ou Invité (`X-Tracking-Secret`) | Dépôt d'une image JPEG/PNG (<= 5 Mo) avec `Upload-Idempotency-Key` ; réencodage Pillow sans EXIF | `201`, `200`, `403`, `413`, `415`, `409` |
| `GET /api/v1/incidents/{id}/media/{media_id}/file/` | Autorisé (hors Admin) | Téléchargement contrôlé depuis le stockage privé | `200`, `403`, `404` |
| `POST /api/v1/incidents/{id}/transitions/` | Coordinateur | Transition d'état avec `target_status`, `version`, `reason` conditionnel et `parent_incident_id` (doublon) | `200`, `400`, `403`, `409` |
| `PATCH /api/v1/incidents/{id}/correct/` | Coordinateur | Correction motivée (`version`, `reason`) sans effacer le récit initial | `200`, `400`, `403`, `409` |

---

## 3. Équipes & Missions (`apps.teams`, `apps.missions`)

| Méthode & Chemin | Accès | Description | Codes HTTP |
|---|---|---|---|
| `GET /api/v1/teams/` | Coordinateur / Admin | Équipes actives; filtres combinables `?team_type=ambulance&status=available` | `200`, `403` |
| `GET /api/v1/missions/` | Équipe / Coordinateur | Liste « Mes missions » pour l'équipe ou missions de la zone | `200`, `403` |
| `GET /api/v1/missions/{id}/` | Équipe affectée / Coordinateur | Détail opérationnel (coordonnées déclarant masquées) | `200`, `403`, `404` |
| `POST /api/v1/missions/{id}/assign/` | Coordinateur | Affectation transactionnelle verrouillée (`team_id`, `version`) | `200`, `409` (conflit / équipe occupée), `400` |
| `POST /api/v1/missions/{id}/events/` | Équipe affectée / Coordinateur | Enregistre `accepted`, `observation`, `completed` avec `version` (et `reason` si saisi par coordinateur) | `200`, `409`, `400` |
| `POST /api/v1/missions/{id}/status/` | Équipe affectée / Coordinateur | Avance d’une seule étape (`status`, `version`, `note` facultative) : `assigned` → `accepted` → `en_route` → `on_scene` → `transporting` → `completed`; chaque étape est horodatée | `200`, `403`, `404`, `409`, `400` |

La mission doit déjà être affectée (`assigned`). Une équipe ne peut pas sauter d’étape; à `completed`, son statut repasse automatiquement à `available`.

---

## 4. Moteur IA Ollama (`apps.ai_engine`)

| Méthode & Chemin | Accès | Description | Codes HTTP |
|---|---|---|---|
| `GET /api/v1/ai/status/` | Coordinateur / Admin | État de joignabilité d'Ollama et disponibilité du modèle `OLLAMA_MODEL` | `200` |
| `POST /api/v1/incidents/{id}/ai-reprocess/` | Coordinateur | Relance manuelle de l'analyse sur la version courante du récit | `202`, `200`, `404` |
| `POST /api/v1/ai-analyses/{id}/decision/` | Coordinateur | Enregistre la décision humaine (`accepted`, `modified`, `rejected`) séparément de la sortie IA | `200`, `400`, `404` |

---

## 5. Annuaire, Notifications & Statistiques (`apps.contacts`, `apps.notifications`, `apps.analytics`)

| Méthode & Chemin | Accès | Description | Codes HTTP |
|---|---|---|---|
| `GET /api/v1/contacts/` | Public | Annuaire configurable ; masque les numéros non vérifiés (`Contact non vérifié`) | `200` |
| `POST /api/v1/incidents/{id}/contacts/` | Auteur / Invité / Coordinateur | Trace `composeur_ouvert`, `partage_lance` ou `contact_confirme` | `201`, `403` |
| `GET /api/v1/notifications/` | Authentifié | Liste paginée des avis internes | `200` |
| `POST /api/v1/notifications/{id}/read/` | Authentifié | Marque un avis comme lu | `200` |
| `POST /api/v1/notifications/read-all/` | Authentifié | Marque tous les avis comme lus | `200` |
| `GET /api/v1/stats/` | Coordinateur / Admin | Indicateurs calculés en heure `Africa/Casablanca` (lecture seule) | `200`, `403` |
