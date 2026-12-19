# RescueNet — Plan des tâches Full-Stack (V2)

Ce dépôt contient la **base fonctionnelle complète** de RescueNet :
- **Backend** : Django REST Framework + PostgreSQL + Redis + Celery + IA (**Ollama / Qwen** + **Whisper STT**).
- **Mobile** : React Native + Expo + TypeScript (iOS, Android Expo Go & Web).

Chaque membre est propriétaire d’une **fonctionnalité complète (Full-Stack : Backend + Mobile + Tests)** sur sa propre branche.

---

## Branches Git

```powershell
git clone https://github.com/medchetoui/RescueNet.git
cd RescueNet
git fetch --all
git checkout <nom-de-la-branche>
```

| Membre | Fonctionnalité (Full-Stack) | Branche |
| --- | --- | --- |
| **Personne 1 (Tech Lead)** | Architecture, Code Review, Merge PR, Docker / IA (Ollama & Whisper) | `feature/techlead-review` |
| **Personne 2** | **UI Minimaliste, Dark/Light Mode & Aide/FAQ** | `feature/ui-minimal-faq` |
| **Personne 3** | **Assurances & Constatateurs (Backend + Mobile)** | `feature/assurances-constatateurs` |
| **Personne 4** | **Ambulances & Dispatch Terrain (Backend + Mobile + QA)** | `feature/ambulances-dispatch` |

> **Règle d’or** : Ne jamais push directement sur `main`. Ouvrir une **Pull Request** vers `develop`.

---

## Personne 2 — UI Minimaliste, Dark/Light Mode & Aide/FAQ (`feature/ui-minimal-faq`)

**Objectif** : Rendre l’interface rapide, lisible et sans texte superflu (adaptée à une vraie urgence).

- [ ] **UI-00** : **Minimalist Emergency UI Pass** — réduire le texte (5–8 mots max), privilégier icônes + badges, cacher les détails techniques derrière une icône `ⓘ`, et épurer `HomeScreen.tsx` (2–3 actions principales).
- [ ] **UI-01** : Étendre le **Dark / Light Mode** (`useTheme()`) et les composants `Card`, `StaggeredView`, `InputField` aux écrans restants (`ReportStep1..2`, `GuestTracking`, `IncidentHistory`, `IncidentDetail`).
- [ ] **UI-02** : Remplacer les anciens loaders par `SkeletonCard` et soigner les `EmptyState` / `ErrorState`.
- [ ] **UI-03** : Ajouter un écran **Aide / FAQ** clair (rôle prototype, suivi invité, numéros d’urgence).
- [ ] **UI-04** : Tester et corriger les marges / clavier / contrastes sur iOS, Android et Web.

**Critère de fin** : Interface épurée, cohérente en mode clair et sombre + `npm run typecheck` OK.

---

## Personne 3 — Assurances & Constatateurs (`feature/assurances-constatateurs`)

**Objectif** : Gérer le flux complet d’un accident de circulation avec une compagnie d’assurance / constatateur (Backend + Mobile).

### Backend (`backend/`)
- [ ] **AS-BE-01** : Ajouter le rôle `insurer` dans `apps/accounts/models.py` (+ migration + compte de démo dans `seed_demo.py`).
- [ ] **AS-BE-02** : Créer le modèle `InsuranceClaim` (`incident`, `company_name`, `constatateur`, `status`: `pending` → `dispatched` → `constat_done` → `closed`, `notes`, `created_at`).
- [ ] **AS-BE-03** : Créer les endpoints REST :
  - `GET /api/v1/insurance/claims/` (dossiers de l’assurance)
  - `POST /api/v1/insurance/claims/` (création / transfert depuis un incident `circulation`)
  - `PATCH /api/v1/insurance/claims/{id}/` (assigner constatateur, mettre à jour le statut / notes)
- [ ] **AS-BE-04** : Ajouter les permissions (une assurance ne voit que ses propres dossiers) + tests `pytest`.

### Mobile (`mobile/`)
- [ ] **AS-MB-01** : Dans `ReportStep2DetailsScreen.tsx`, ajouter un choix optionnel (catégorie `circulation`) : **« Besoin d’un constatateur / assurance ? »** + nom de la compagnie.
- [ ] **AS-MB-02** : Dans `CoordinatorIncidentDetailScreen.tsx`, ajouter le bouton **« Transférer à une assurance »**.
- [ ] **AS-MB-03** : Créer **`InsurerDashboardScreen.tsx`** (liste des dossiers reçus, envoi d’un constatateur, mise à jour du statut).
- [ ] **AS-MB-04** : Ajouter le routage du rôle `insurer` dans `RootNavigator.tsx`.

**Critère de fin** : Flux complet fonctionnel : Accident → Transfert Assurance → Constatateur envoyé → Dossier clôturé.

---

## Personne 4 — Ambulances & Dispatch Terrain (`feature/ambulances-dispatch`)

**Objectif** : Gérer la flotte d’ambulances et le cycle d’intervention en temps réel (Backend + Mobile + QA).

### Backend (`backend/`)
- [ ] **AM-BE-01** : Ajouter `team_type` (`ambulance`, `fire`, `rescue`) dans `apps/teams/models.py` (+ migration + données de démo dans `seed_demo.py`).
- [ ] **AM-BE-02** : Étendre les statuts de mission dans `apps/missions/models.py` : `assigned` → `accepted` → `en_route` → `on_scene` → `transporting` → `completed`.
- [ ] **AM-BE-03** : Ajouter le filtre `team_type` / `available` sur `GET /api/v1/teams/` et un endpoint rapide `POST /api/v1/missions/{id}/status/` (+ tests `pytest`).

### Mobile (`mobile/`)
- [ ] **AM-MB-01** : Afficher le **type d’équipe** (`ambulance`, `fire`, `rescue`) avec une icône distincte sur la carte et dans `CoordinatorIncidentsScreen.tsx`.
- [ ] **AM-MB-02** : Ajouter un filtre **Ambulances disponibles** dans `CoordinatorIncidentsScreen.tsx` / `CoordinatorDashboardScreen.tsx`.
- [ ] **AM-MB-03** : Dans `TeamMissionDetailScreen.tsx`, ajouter les boutons rapides : **Accepter → En route → Arrivé sur place → Transport hôpital → Terminée**.
- [ ] **AM-QA-01** : Tester le cycle complet de bout en bout et préparer le scénario de démo (5 min) + screenshots dans `documentation/screenshots/`.

**Critère de fin** : Flux complet fonctionnel : Urgence → Ambulance disponible → En route → Arrivé → Transport hôpital → Clôture.

---

## Personne 1 — Tech Lead (`feature/techlead-review`)

- [ ] **TL-01** : Code review et merge des Pull Requests sur `develop`.
- [ ] **TL-02** : Stabilité Docker (`postgres`, `redis`, `backend`, `celery`) + Ollama / Whisper.
- [ ] **TL-03** : Intégration finale, sécurité et répétition de la démo.
