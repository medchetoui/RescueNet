# RescueNet — Plan des nouvelles tâches équipe (V2)

Ce dépôt contient la **base fonctionnelle complète** de RescueNet :
- **Backend** : Django REST Framework + PostgreSQL + Redis + Celery + IA (**Ollama / Qwen** + **Whisper STT**).
- **Mobile** : React Native + Expo + TypeScript (iOS, Android Expo Go & Web) avec Design System Light/Dark, Splash animé, labels flottants, cartes GPS et Assistant vocal IA.

L’objectif de cette phase V2 n’est pas de refaire l’existant, mais **d’ajouter des améliorations concrètes et mesurables** chacun sur sa branche.

---

## Branches Git

Chaque membre crée sa branche depuis `develop` :
```powershell
git checkout develop
git pull origin develop
git checkout -b <nom-de-la-branche>
```

| Membre | Rôle | Branche |
| --- | --- | --- |
| **Personne 1 (Tech Lead)** | Backend, IA (Ollama / Whisper), Code Review & Intégration | `feature/backend-ai-v2` |
| **Personne 2** | UI/UX Mobile, Mode Sombre & Expérience Citoyen / Invité | `feature/mobile-ui-v2` |
| **Personne 3** | Cartes GPS, Médias, Mode Offline & Assistant Vocal | `feature/gps-offline-v2` |
| **Personne 4** | Coordination, Missions, Filtres & Scénario de Démo / QA | `feature/coordination-qa-v2` |

> **Règle d’or** : Ne jamais push directement sur `main`. Ouvrir une **Pull Request** vers `develop`.

---

## Personne 2 — UI/UX Mobile & Expérience Citoyen (`feature/mobile-ui-v2`)

**Fichiers concernés** : `mobile/src/screens/citizen/`, `mobile/src/screens/shared/`, `mobile/src/components/`.

- [ ] **UI-01** : Étendre le **Dark / Light Mode** (`useTheme()`) et les composants `Card`, `StaggeredView`, `InputField` aux écrans restants :
  - `ReportStep1CapacityCategoryScreen.tsx`
  - `ReportStep2DetailsScreen.tsx`
  - `GuestTrackingScreen.tsx`
  - `IncidentHistoryScreen.tsx`
  - `IncidentDetailScreen.tsx`
- [ ] **UI-02** : Remplacer les anciens loaders simples par `SkeletonCard` et soigner les `EmptyState` / `ErrorState`.
- [ ] **UI-03** : Ajouter un écran **Aide / FAQ** simple expliquant le rôle prototype de RescueNet, le suivi invité et les numéros d’urgence.
- [ ] **UI-04** : Vérifier l’affichage sur **iOS, Android et Web** (clavier, marges, contrastes en mode sombre).
- [ ] **UI-05 (Minimalist Emergency UI)** : Alléger la lecture sur `HomeScreen.tsx`, `ReportStep1` et `ReportStep2` : max 5–8 mots par bloc, icônes/badges clairs, masquer les textes d’aide longs derrière une icône `ⓘ`, supprimer les boutons redondants déjà présents dans la Tab Bar.

**Critère de fin** : Navigation cohérente en mode clair et sombre sur tout le parcours citoyen/invité + `npm run typecheck` OK.

---

## Personne 3 — Cartes GPS, Médias, Offline & Audio (`feature/gps-offline-v2`)

**Fichiers concernés** : `ReportStep3LocationScreen.tsx`, `ReportStep4ReviewSubmitScreen.tsx`, `VoiceAssistantScreen.tsx`, `DraftsContext.tsx`, `secureStorage.ts`.

- [ ] **GO-01** : Améliorer la **sélection de localisation** sur `ReportStep3LocationScreen.tsx` (zoom-in fluide, bouton recentrer GPS, libellé clair quand aucune position n’est choisie).
- [ ] **GO-02** : Tester le **mode offline complet** (couper Wi-Fi → sauvegarder brouillon → réactiver Wi-Fi → renvoyer sans doublon) et documenter le comportement.
- [ ] **GO-03** : Améliorer l’UX de **`VoiceAssistantScreen.tsx`** (indicateur visuel clair pendant l’enregistrement/transcription, messages d’erreur compréhensibles, progression des 4 étapes).
- [ ] **GO-04** : Vérifier la compression et l’upload de photos sur appareil physique.

**Critère de fin** : Zéro perte de brouillon hors-ligne, carte fluide et assistant vocal clair pendant la démo.

---

## Personne 4 — Coordination, Missions & QA (`feature/coordination-qa-v2`)

**Fichiers concernés** : `mobile/src/screens/coordinator/`, `mobile/src/screens/team/`, `documentation/`.

- [ ] **CM-01** : Enrichir les **filtres** dans `CoordinatorIncidentsScreen.tsx` (par statut, gravité/priorité, catégorie et dossiers « À localiser » sans GPS).
- [ ] **CM-02** : Étendre le **Dark / Light Mode** à `CoordinatorIncidentsScreen.tsx`, `CoordinatorIncidentDetailScreen.tsx`, `TeamDashboardScreen.tsx` et `TeamMissionDetailScreen.tsx`.
- [ ] **CM-03** : Valider le **cycle complet de bout en bout** :
  - Signalement invité/citoyen → Analyse IA → Validation Coordinateur → Création Mission → Acceptation Équipe → Observation → Clôture.
- [ ] **CM-04** : Rédiger un **scénario de démonstration** (5 minutes) + captures d’écran dans `documentation/screenshots/` et remonter les bugs trouvés.

**Critère de fin** : Cycle complet validé sans erreur + guide de démo prêt pour la soutenance.

---

## Personne 1 — Tech Lead (`feature/backend-ai-v2`)

- [ ] **TL-01** : Code review et merge des Pull Requests sur `develop`.
- [ ] **TL-02** : Stabilité Docker (`postgres`, `redis`, `backend`, `celery`) + modèle Ollama / Whisper.
- [ ] **TL-03** : Sécurité API, gestion des secrets (`.env`) et préparation finale de la démo.

---

## Extension V2.5 — Assurances / Constatateurs & Ambulances

Ces tâches s’ajoutent au-dessus de la base fonctionnelle déjà opérationnelle (sans casser les rôles existants).

### Personne 2 — Parcours Citoyen & Assurances (`feature/mobile-ui-v2`)
- [ ] **AS-01** : Dans `ReportStep2DetailsScreen.tsx`, ajouter un choix optionnel : **« Besoin d’un constatateur / assurance ? »** (uniquement pour la catégorie `circulation`) avec saisie du nom de la compagnie d’assurance.
- [ ] **AS-02** : Créer l’écran **`InsurerDashboardScreen.tsx`** permettant à une compagnie d’assurance de consulter les accidents `circulation` qui lui sont transmis, d’envoyer un constatateur et d’enregistrer l’état du dossier (`pending` → `dispatched` → `constat_done` → `closed`).

### Personne 3 — Ambulances, Cartes & Suivi Terrain (`feature/gps-offline-v2`)
- [ ] **AM-01** : Afficher le **type d’équipe** (`ambulance`, `fire`, `rescue`) sur la carte de coordination avec une icône distincte.
- [ ] **AM-02** : Dans `TeamMissionDetailScreen.tsx`, ajouter les boutons rapides de suivi d’ambulance : **Accepter → En route → Arrivé sur place → Transport vers hôpital → Mission terminée**.

### Personne 4 — Coordination Assurances & QA (`feature/coordination-qa-v2`)
- [ ] **CA-01** : Dans `CoordinatorIncidentDetailScreen.tsx`, ajouter l’action **« Transférer à une assurance / constatateur »** pour les incidents `circulation`.
- [ ] **CA-02** : Ajouter un filtre **Ambulances disponibles** dans `CoordinatorIncidentsScreen.tsx` / `CoordinatorDashboardScreen.tsx`.
- [ ] **CA-03** : Tester le cycle complet (**Accident → Assurance / Constatateur** et **Urgence → Ambulance → Hôpital → Clôture**) et documenter le scénario de démo.

### Personne 1 — Tech Lead Backend (`feature/backend-ai-v2`)
- [ ] **BE-AS-01** : Ajouter le rôle `insurer` et le modèle `InsuranceClaim` (`incident`, `company_name`, `constatateur`, `status`, `notes`) + endpoints API.
- [ ] **BE-AM-01** : Ajouter `team_type` (`ambulance`, `fire`, `rescue`) et les statuts d’ambulance (`dispatched`, `on_scene`, `transporting`) dans `apps/teams/` et `apps/missions/`.

