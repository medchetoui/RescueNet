# RescueNet — État d'avancement de l'implémentation

Ce document trace l'avancement phase par phase afin de garantir une continuité complète du développement, des tests et de la documentation.

## Phase 0 — Analyse du cahier des charges (`RescueNet_Cahier_des_charges.docx`)
- **Statut** : Terminée
- **Éléments vérifiés** : Lecture complète du cahier des charges (sections 1 à 14, EF-01 à EF-25, ENF-01 à ENF-11, scénarios A à F, recette T01 à T10, 13 entités, contrat API `/api/v1/`).

## Phase 1 — Architecture et fondations
- **Statut** : Terminée
- **Livrables** : Structure `backend/`, `mobile/`, `documentation/`, `docker-compose.yml`, `.env.example`, `.gitignore`, configuration Django + PostgreSQL + Celery/Redis + OpenAPI (`drf-spectacular`), modèles et migrations de toutes les apps, configuration complète de Django Admin restreinte selon la confidentialité.

## Phase 2 — Authentification et contrôle d'accès
- **Statut** : Terminée
- **Livrables** : Inscription citoyenne sécurisée (`POST /api/v1/accounts/`), connexion JWT (`POST /api/v1/sessions/`), rafraîchissement et révocation (`DELETE /api/v1/sessions/current/` avec `RevokedToken`), profil (`PATCH /api/v1/me/`), suspension immédiate, permissions par rôle et par objet, preuve secrète de suivi invité HMAC-SHA256 (`POST /api/v1/tracking/`).

## Phase 3 — Signalement d'incident (Mobile + Backend + Médias + Idempotence)
- **Statut** : Terminée
- **Livrables** : Parcours multi-étapes (qualité, 6 catégories, description/blessés/danger avec préservation de « Inconnu », localisation GPS + carte + repère textuel sans GPS + confirmation tiers, jusqu'à 3 photos optimisées), stockage chiffré local (`SecureStore` + AES), `Idempotency-Key` backend (`201`/`200`/`409`), décodage/réencodage Pillow sans EXIF en stockage privé.

## Phase 4 — Coordination et cycle de vie des incidents
- **Statut** : Terminée
- **Livrables** : Tableau de bord Casablanca, liste et carte filtrables avec repères et filtre « À localiser », détail dossier, machine à états transactionnelle (`nouveau` → `en_verification` → `intervention_demandee` → `equipe_affectee` → `intervention_en_cours` → `intervention_terminee` → `cloture`, plus `rejete`, `doublon` et rectification motivée), comparaison et rapprochement manuel de doublons, corrections motivées sans écrasement du récit initial.

## Phase 5 — Gestion des missions et concurrence
- **Statut** : Terminée
- **Livrables** : Espace équipe (« Mes missions », prise en charge, fil d'observations datées, confirmation de fin), affectation transactionnelle verrouillée (`SELECT FOR UPDATE` + `version` + contraintes partielles uniques → `HTTP 409 Conflict` sur concurrence).

## Phase 6 — Moteur IA Ollama (Qwen) asynchrone et résilient
- **Statut** : Terminée
- **Livrables** : Configuration par variables d'environnement (`OLLAMA_BASE_URL`, `OLLAMA_MODEL=qwen2.5:3b`), sanitization des coordonnées personnelles, tâche Celery `on_commit`, validation JSON stricte, préservation des inconnues, revue humaine (`Accepter` / `Modifier` / `Rejeter`), détection d'obsolescence (`description_version`), relance manuelle et tolérance complète aux pannes d'Ollama.

## Phase 7 — Annuaire, partage manuel, hors-ligne et notifications
- **Statut** : Terminée
- **Livrables** : Barre d'appel d'urgence permanente sans authentification, annuaire configurable affichant « Contact non vérifié » sans inventer de numéro, partage manuel avec masquage par défaut et traces distinctes (`composeur_ouvert`, `partage_lance`, `contact_confirme`), avis internes in-app, persistance chiffrée hors-ligne 7 jours sans envoi silencieux.

## Phase 8 — Tests complets, jeu de données de démo et documentation
- **Statut** : Terminée
- **Livrables** : Commande `seed_demo --reset` (comptes, zones, équipes, contacts, 6 catégories d'incidents), suite `pytest` backend (11 tests couvrant T01–T10 et scénarios A–F), suite `jest` mobile (10 tests) + `tsc --noEmit`, documentation complète en français et diagrammes Mermaid dans `README.md` et `documentation/`.
