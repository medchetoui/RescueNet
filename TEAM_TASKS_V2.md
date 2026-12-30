# RescueNet — Plan détaillé des tâches équipe (Full-Stack V2)

Ce dépôt contient déjà la **base fonctionnelle complète** de RescueNet :
- **Backend** : Django REST Framework + PostgreSQL + Redis + Celery + IA (**Ollama / Qwen** + **Whisper STT**).
- **Mobile** : React Native + Expo + TypeScript (iOS, Android Expo Go & Web) avec Design System Light/Dark, Splash animé, labels flottants, cartes GPS et Assistant vocal IA.

Chaque membre est propriétaire d’une **fonctionnalité complète (Full-Stack : Backend + Mobile + Tests)** sur sa propre branche Git.

---

## Branches Git & Workflow

```powershell
git clone https://github.com/medchetoui/RescueNet.git
cd RescueNet
git fetch --all
git checkout <nom-de-la-branche>
```

| Membre | Fonctionnalité (Full-Stack) | Branche |
| --- | --- | --- |
| **Personne 1 (Tech Lead)** | Architecture, Code Review, Merge PR, Docker / Ollama / Whisper | `feature/techlead-review` |
| **Personne 2** | **UI Minimaliste, Dark/Light Mode & Aide/FAQ** | `feature/ui-minimal-faq` |
| **Personne 3** | **Assurances & Constatateurs (Backend + Mobile)** | `feature/assurances-constatateurs` |
| **Personne 4** | **Ambulances & Dispatch Terrain (Backend + Mobile + QA)** | `feature/ambulances-dispatch` |

> **Règle d’or** : Ne jamais push directement sur `main`. Ouvrir une **Pull Request** vers `develop`.

---

## Personne 2 — UI Minimaliste, Dark/Light Mode & Aide/FAQ
**Branche** : `feature/ui-minimal-faq`

### Ce qui existe déjà
- Design System dans `mobile/src/theme/index.ts`, `ThemeContext.tsx`, `ToastContext.tsx`.
- Primitives prêtes : `InputField` (label flottant), `PasswordInput` (œil + barre de sécurité), `Card`, `PrimaryButton`, `SecondaryButton`, `SkeletonCard`, `CountUpText`, `StaggeredView`, `SplashScreenOverlay`.
- Écrans déjà modernisés : `LoginScreen`, `RegisterScreen`, `ProfileScreen`, `HomeScreen`, `CoordinatorDashboardScreen`.

### Ce qu’il faut ajouter / faire

1. **UI-00 — Minimalist Emergency UI Pass**
   - Problème remonté : trop de texte sur les écrans d’urgence.
   - Action : réduire les descriptions à **5–8 mots maximum** par bloc.
   - Remplacer les phrases longues par des **icônes + badges courts** (ex : `🚗 Accident`, `🔥 Incendie`, `🌊 Inondation`, `🚑 Médical`).
   - Sur `HomeScreen.tsx`, garder **2–3 actions principales** visibles (Urgence / Signaler / Assistant vocal) ; les autres liens sont déjà dans la barre d’onglets (`Tab Bar`).
   - Déplacer les mentions techniques / disclaimers longs derrière une icône `ⓘ` ou un petit texte en bas de page.

2. **UI-01 — Étendre le Dark / Light Mode & les composants**
   - Appliquer `useTheme()`, `Card`, `StaggeredView` et `InputField` sur :
     - `mobile/src/screens/citizen/ReportStep1CapacityCategoryScreen.tsx`
     - `mobile/src/screens/citizen/ReportStep2DetailsScreen.tsx`
     - `mobile/src/screens/citizen/GuestTrackingScreen.tsx`
     - `mobile/src/screens/citizen/IncidentHistoryScreen.tsx`
     - `mobile/src/screens/citizen/IncidentDetailScreen.tsx`

3. **UI-02 — États de chargement & erreurs propres**
   - Remplacer les simples `LoadingState` par `SkeletonCard` pendant le chargement des listes.
   - Soigner les `EmptyState` et `ErrorState` (texte court + bouton Réessayer).

4. **UI-03 — Ajouter un écran Aide / FAQ**
   - Créer `mobile/src/screens/shared/HelpFaqScreen.tsx` (accessible depuis `HomeScreen` ou `ProfileScreen`).
   - Contenu court et clair :
     - Rôle prototype de RescueNet (non officiel).
     - Comment signaler sans compte et utiliser la preuve secrète `tracking_proof`.
     - Que faire en cas d’urgence réelle (appel direct).
   - Ajouter la route dans `mobile/src/navigation/types.ts` et `RootNavigator.tsx`.

5. **UI-04 — Vérification multi-plateforme**
   - Tester l’affichage sur iOS / Android (Expo Go) et Web (clavier, marges, contrastes Light & Dark).

### Critères d’acceptation & Test
- `cd mobile; npm run typecheck; npm test -- --watchAll=false` → **0 erreur**.
- Aucun texte tronqué ni illisible en mode sombre.
- Parcours complet `Home → ReportStep1 → ReportStep2 → GuestTracking` fluide et épuré.

---

## Personne 3 — Assurances & Constatateurs (Full-Stack)
**Branche** : `feature/assurances-constatateurs`

### Objectif
Permettre la gestion complète d’un **accident de circulation** nécessitant un **constatateur / assurance** (du signalement jusqu’à la clôture du dossier d’assurance).

### Partie Backend (`backend/`)

1. **AS-BE-01 — Rôle `insurer`**
   - Fichier : `backend/apps/accounts/models.py`
   - Ajouter `INSURER = "insurer"` dans `Role`.
   - Ajouter un compte de démo dans `seed_demo.py` (ex : `assurance1@rescuenet.demo`, mot de passe `RescueDemo2026!`).
   - Créer et appliquer la migration (`python manage.py makemigrations && python manage.py migrate`).

2. **AS-BE-02 — Modèle `InsuranceClaim`**
   - Créer une nouvelle app `backend/apps/insurance/` (ou l’ajouter dans `apps/incidents/`).
   - Champs minimum :
     - `incident` (ForeignKey vers `Incident`)
     - `company_name` (CharField — nom de la compagnie d’assurance)
     - `insurer_user` (ForeignKey nullable vers `User` avec rôle `insurer`)
     - `constatateur_name` (CharField blank — nom du constatateur envoyé)
     - `status` : `pending` → `dispatched` → `constat_done` → `closed`
     - `notes` (TextField blank — observations / référence constat amiable)
     - `created_at`, `updated_at`

3. **AS-BE-03 — API REST (`/api/v1/insurance/claims/`)**
   - `GET /api/v1/insurance/claims/` : liste des dossiers (l’assurance ne voit que **ses** dossiers ; le coordinateur voit tout).
   - `POST /api/v1/insurance/claims/` : créer / transférer un accident `circulation` vers une assurance.
   - `PATCH /api/v1/insurance/claims/{id}/` : assigner un constatateur, changer le statut, ajouter des notes.

4. **AS-BE-04 — Permissions & Tests**
   - Un citoyen ou une autre assurance ne doit jamais voir un dossier privé qui ne lui appartient pas.
   - Ajouter des tests `pytest` dans `backend/tests/test_insurance.py`.

### Partie Mobile (`mobile/`)

1. **AS-MB-01 — Option dans le signalement**
   - Fichier : `mobile/src/screens/citizen/ReportStep2DetailsScreen.tsx`
   - Si la catégorie choisie est `circulation`, afficher une case optionnelle : **« Besoin d’un constatateur / assurance ? »** + champ texte `company_name`.

2. **AS-MB-02 — Action côté Coordinateur**
   - Fichier : `mobile/src/screens/coordinator/CoordinatorIncidentDetailScreen.tsx`
   - Pour les incidents `circulation`, ajouter un bouton **« Transférer à une assurance »** qui appelle `POST /api/v1/insurance/claims/`.

3. **AS-MB-03 — Écran `InsurerDashboardScreen.tsx`**
   - Créer `mobile/src/screens/insurance/InsurerDashboardScreen.tsx` (avec `Card`, `useTheme()`, `SkeletonCard`).
   - Afficher les dossiers reçus avec leur statut.
   - Permettre de saisir le nom du constatateur, changer le statut (`pending` → `dispatched` → `constat_done` → `closed`) et sauvegarder des notes.

4. **AS-MB-04 — Navigation**
   - Dans `mobile/src/navigation/RootNavigator.tsx`, ajouter le cas `user.role === 'insurer'` pour ouvrir `InsurerDashboardScreen`.
   - Créer `mobile/src/services/insuranceService.ts` pour les appels Axios.

### Critères d’acceptation & Test
- `pytest` passe pour les nouveaux endpoints et permissions.
- Cycle complet testé : Signalement `circulation` → Transfert Coordinateur → Connexion `assurance1@rescuenet.demo` → Constatateur envoyé → Dossier `closed`.

---

## Personne 4 — Ambulances & Dispatch Terrain (Full-Stack + QA)
**Branche** : `feature/ambulances-dispatch`

### Objectif
Gérer les types d’équipes (**ambulance**, **incendie**, **secours**) et le cycle de vie complet d’une intervention d’ambulance jusqu’à l’hôpital.

### Partie Backend (`backend/`)

1. **AM-BE-01 — Type d’équipe (`team_type`)**
   - Fichier : `backend/apps/teams/models.py`
   - Ajouter `team_type` avec les choix : `ambulance`, `fire`, `rescue`.
   - Mettre à jour `seed_demo.py` pour avoir au moins une équipe de chaque type (`ambulance` incluse).
   - Créer et appliquer la migration.

2. **AM-BE-02 — Statuts d’intervention étendus**
   - Fichier : `backend/apps/missions/models.py`
   - Étendre le workflow :
     `assigned` → `accepted` → `en_route` → `on_scene` → `transporting` → `completed`
   - Enregistrer chaque changement dans `MissionEvent` (historique horodaté).

3. **AM-BE-03 — Filtres & Endpoint rapide**
   - `GET /api/v1/teams/?team_type=ambulance&status=available` : filtrer les ambulances disponibles.
   - `POST /api/v1/missions/{id}/status/` : mettre à jour rapidement l’état de la mission (+ remettre automatiquement l’équipe `available` à `completed`).
   - Ajouter des tests `pytest` dans `backend/tests/test_ambulances.py`.

### Partie Mobile (`mobile/`)

1. **AM-MB-01 — Affichage du type d’équipe & icônes**
   - Dans `mobile/src/screens/coordinator/CoordinatorIncidentsScreen.tsx` et la carte : afficher clairement `ambulance` / `fire` / `rescue` avec un badge ou une icône distincte.

2. **AM-MB-02 — Filtre « Ambulances disponibles »**
   - Ajouter un filtre rapide dans `CoordinatorIncidentsScreen.tsx` / `CoordinatorDashboardScreen.tsx` pour visualiser les ambulances prêtes à partir.

3. **AM-MB-03 — Boutons rapides de suivi (Équipe / Ambulance)** ✅
   - Fichier : `mobile/src/screens/team/TeamMissionDetailScreen.tsx`
   - Ajouter des boutons clairs pour faire avancer le statut en un clic :
     **Accepter → En route → Arrivé sur place → Transport vers hôpital → Mission terminée**.
   - Appliquer `useTheme()` sur les écrans coordinateur/équipe modifiés.

4. **AM-QA-01 — QA, Scénario de démo & Screenshots** ✅ (scénario prêt ; captures à ajouter après démo)
   - Tester le cycle complet de bout en bout (Signalement → Analyse IA → Validation Coordinateur → Ambulance assignée → Transport hôpital → Clôture).
   - Scénario de démonstration de **5 minutes** ajouté dans `documentation/demo_scenario.md`.

### Critères d’acceptation & Test
- `pytest` passe pour les filtres et transitions de statuts.
- Cycle complet Ambulance testé sur l’application sans erreur.
- Captures d’écran et scénario de démo ajoutés dans `documentation/`.

---

## Personne 1 — Tech Lead
**Branche** : `feature/techlead-review`
- [ ] **TL-01** : Code review et merge des Pull Requests sur `develop`.
- [ ] **TL-02** : Stabilité Docker (`postgres`, `redis`, `backend`, `celery`) + Ollama / Whisper.
- [ ] **TL-03** : Intégration finale, sécurité et répétition de la démo.
