# RescueNet — Plateforme de signalement et de coordination d'urgences (Prototype universitaire)

> **Avertissement important (Limite de responsabilité)**  
> **RescueNet** est un prototype universitaire d'assistance à la déclaration et à la coordination d'incidents conçu pour le contexte marocain (EMSI — 4IIR). **Il ne constitue en aucun cas un service officiel de secours** et ne remplace pas les numéros d'urgence réels.  
> En cas d'urgence réelle, l'application permet un accès immédiat au composeur téléphonique sans authentification, sans formulaire complet et sans attente d'analyse IA.

---

## 1. Architecture en trois couches

1. **Application mobile (`mobile/`)** — React Native + TypeScript + Expo :
   - Signalement multi-étapes (Invité sans compte ou Citoyen inscrit)
   - Géolocalisation GPS avec confirmation manuelle sur carte (`react-native-maps`) et repli textuel
   - Persistance locale chiffrée (`SecureStore` + AES) pour brouillons, photos en attente et preuve secrète invité
   - Clé d'idempotence stable (`Idempotency-Key`) contre les doubles envois
   - Espaces dédiés **Citoyen / Invité**, **Coordinateur** et **Équipe d'intervention**
2. **API REST & Persistance (`backend/`)** — Django REST Framework + PostgreSQL + Celery + Redis :
   - Authentification JWT avec révocation de session (`jti`), contrôle d'accès par rôle (RBAC) et par objet
   - Machine à états transactionnelle des incidents et contrôle de concurrence optimiste (`version` + `select_for_update` → `HTTP 409 Conflict`)
   - Stockage privé des photographies avec décodage/réencodage Pillow (suppression des métadonnées EXIF)
   - Documentation OpenAPI / Swagger (`/api/docs/`)
3. **Moteur IA asynchrone (`apps/ai_engine/`)** — Ollama + Qwen (`qwen2.5:3b`) :
   - Traitement asynchrone via Celery/Redis sur une copie sanitizée du récit
   - Sortie JSON strictement validée (catégorie, faits connus, lacunes, priorité indicative, résumé, orientation)
   - Indépendance totale : si Ollama est arrêté ou lent (> 30 s), le signalement et la coordination continuent normalement.

---

## 2. Démarrage rapide

Consultez le guide complet dans [documentation/installation.md](documentation/installation.md).

### Avec Docker Compose (PostgreSQL + Redis + Backend + Celery)

```bash
cp .env.example .env
docker compose up --build
```

### Démarrage local (Windows / Linux)

**Backend Django :**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Option sans PostgreSQL/Redis (test rapide) :
# $env:DJANGO_USE_SQLITE_FOR_TESTS="True"; $env:CELERY_TASK_ALWAYS_EAGER="True"
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 0.0.0.0:8000
```

**Worker Celery (traitement IA asynchrone) :**
```bash
cd backend
celery -A config worker --loglevel=info
```

**Ollama (modèle Qwen configurable via `.env`) :**
```bash
ollama pull qwen2.5:3b
ollama serve
```

**Application Mobile Expo :**
```bash
cd mobile
npm install
npx expo start
```

---

## 3. Comptes de démonstration fictifs

Créés automatiquement par `python manage.py seed_demo` (mot de passe commun de démonstration : `RescueDemo2026!`) :

| Rôle | Courriel | Périmètre |
|---|---|---|
| Citoyen 1 | `citoyen1@rescuenet.demo` | Ses propres signalements |
| Citoyen 2 | `citoyen2@rescuenet.demo` | Ses propres signalements |
| Coordinateur 1 | `coordinateur1@rescuenet.demo` | Zone Casablanca-Anfa + dossiers « À localiser » |
| Coordinateur 2 | `coordinateur2@rescuenet.demo` | Zone Casablanca-Anfa (tests de concurrence) |
| Équipe Alpha | `equipe1@rescuenet.demo` | Équipe Alpha (Démo) |
| Équipe Bêta | `equipe2@rescuenet.demo` | Équipe Bêta (Démo) |
| Administrateur | `admin@rescuenet.demo` | Django Admin (`/admin/`) + statistiques agrégées |

Référence invité de démonstration : `INC-2026-0001` — Preuve secrète : `demo-secret-inc-0001`.

---

## 4. Documentation détaillée

- [Architecture technique & diagrammes Mermaid](documentation/architecture.md)
- [Modèle de base de données & ERD](documentation/database.md)
- [Contrat de l'API REST (`/api/v1/`)](documentation/api.md)
- [Guide d'installation, Ollama et déploiement](documentation/installation.md)
- [Guide utilisateur par acteur](documentation/user-guide.md)
- [Tests automatisés, recette T01–T10 et limites connues](documentation/testing.md)

---

## 5. État d'avancement actuel du projet

- **Implémenté et testé (unitaires / intégration locale)** :
  - **Backend Django REST** : Authentification JWT révocable, RBAC (Citoyen, Coordinateur, Équipe, Admin), signalement Invité/Citoyen avec `Idempotency-Key`, suivi invité HMAC, upload photos privées sans EXIF, machine à états complète, gestion de concurrence missions (`409 Conflict`), moteur IA Ollama/Qwen asynchrone, statistiques Casablanca, annuaire configurable et `seed_demo`. (`pytest` : **11/11** tests réussis sous SQLite).
  - **Mobile React Native (Expo / TypeScript)** : Écrans complets par rôle, persistance locale chiffrée (`SecureStore` + AES, fallback Web `AsyncStorage`), `tsc --noEmit` (**0 erreur**), `jest` (**10/10** tests réussis).
- **Reste à finaliser / tester en conditions réelles** :
  - Exécution bout-en-bout sur **PostgreSQL 16 + Redis/Celery + Ollama (`qwen2.5:3b`)** actif.
  - Recette terrain sur **émulateur Android / téléphone réel** (GPS, déplacement marqueur, upload photos, mode avion).
  - Collecte des captures d'écran, rédaction du rapport final et préparation de la présentation PowerPoint.

---

## 6. Organisation de l'équipe & Workflow GitHub

### Règle des branches
- **`main`** : branche stable protégée (aucun push direct).
- **`develop`** : branche d'intégration. Toute Pull Request cible `develop` après validation (`pytest` / `tsc --noEmit` + `npm test`).

### Répartition des responsabilités

| Membre | Branche de travail | Missions principales |
|---|---|---|
| **Personne 1 (Lead Tech)** | `feature/backend-ai-infra` | Architecture, PostgreSQL/Redis/Celery, Ollama réel, revue des PR |
| **Personne 2 (Mobile Auth & Citoyen)** | `feature/mobile-citizen-auth` | Auth, Profil, Parcours Invité/Citoyen, Partage manuel, Accessibilité 150 % |
| **Personne 3 (GPS, Cartes & Hors-ligne)** | `feature/gps-maps-offline` | GPS, Carte interactive, Upload 3 photos, Mode avion & reprise `Idempotency-Key` |
| **Personne 4 (Coordination & Missions)** | `feature/coordination-missions` | Tableau de bord, Carte Coordinateur, Missions Équipe, Concurrence `409`, Doublons |
| **Personne 5 (Documentation & Soutenance)** | `docs/final-report` | Rapport final, Diagrammes Mermaid/UML, Captures d'écran, PowerPoint & Q&A jury |

### Démarrer sur sa branche (pour chaque membre)
```bash
git clone https://github.com/medchetoui/RescueNet.git
cd RescueNet
git checkout develop
git checkout -b feature/votre-branche
```

