# Guide d'installation, configuration et déploiement — RescueNet

## 1. Prérequis

- **Python** 3.12+ (testé avec Python 3.13.2)
- **PostgreSQL** 16
- **Redis** 7 (pour Celery en mode asynchrone ; facultatif si `CELERY_TASK_ALWAYS_EAGER=True`)
- **Node.js** 20+ / **npm** 10+
- **Ollama** (local) avec un modèle Qwen léger (ex. `qwen2.5:3b`)
- **Docker & Docker Compose** (recommandé pour lancer PostgreSQL, Redis, Django et Celery d'un coup)

---

## 2. Configuration des variables d'environnement

Copiez `.env.example` vers `.env` à la racine du dépôt :

```bash
cp .env.example .env
```

Variables principales à vérifier (ne jamais commiter `.env`) :

- `DJANGO_SECRET_KEY` : clé secrète aléatoire
- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`
- `CELERY_BROKER_URL` et `CELERY_RESULT_BACKEND`
- `OLLAMA_BASE_URL=http://localhost:11434`
- `OLLAMA_MODEL=qwen2.5:3b` (modifiable sans toucher au code)
- `OLLAMA_TIMEOUT_SECONDS=30`
- `GUEST_TRACKING_PEPPER` : secret serveur utilisé pour le HMAC des preuves invité

Pour le mobile (`mobile/.env`) :
```env
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8000/api/v1
```
> **Astuce soutenance** : l'écran *Paramètres serveur* de l'application mobile permet aussi de changer l'URL de l'API à chaud sans recompiler.

---

## 3. Installation et configuration d'Ollama (Qwen)

1. Installer Ollama depuis le site officiel.
2. Télécharger le modèle léger recommandé (compatible avec 16 Go RAM) :
   ```bash
   ollama pull qwen2.5:3b
   ```
3. Démarrer le serveur local :
   ```bash
   ollama serve
   ```
4. Vérifier que le modèle répond :
   ```bash
   ollama list
   ```
5. Pour tester le mode dégradé (Scénario 7), il suffit d'arrêter Ollama : les signalements et la coordination restent 100 % opérationnels.

---

## 4. Démarrage du Backend (Django + PostgreSQL + Celery)

### Option A — Docker Compose

```bash
docker compose up --build
docker compose exec backend python manage.py seed_demo
```

### Option B — Environnement virtuel local

```bash
cd backend
python -m venv .venv
# Windows PowerShell :
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 0.0.0.0:8000
```

Dans un second terminal (pour l'IA asynchrone avec Redis actif) :
```bash
cd backend
.\.venv\Scripts\Activate.ps1
celery -A config worker --loglevel=info
```

Réinitialiser les données avant une soutenance :
```bash
python manage.py seed_demo --reset
```

---

## 5. Démarrage de l'application Mobile (React Native / Expo)

```bash
cd mobile
npm install
npx expo start
```

Appuyez sur `a` pour lancer sur un émulateur Android ou scannez le QR code avec Expo Go (ou un development build Android via `npx expo run:android`).

---

## 6. Déploiement HTTPS (Production / Démonstration réseau)

- Mettre `DJANGO_DEBUG=False` et définir `DJANGO_ALLOWED_HOSTS` avec le domaine/IP exact.
- Placer un reverse proxy TLS (Nginx / Caddy) devant Django/Gunicorn et activer :
  - `DJANGO_SECURE_SSL_REDIRECT=True`
  - `DJANGO_SESSION_COOKIE_SECURE=True`
  - `DJANGO_CSRF_COOKIE_SECURE=True`
  - `DJANGO_USE_X_FORWARDED_PROTO=True`
- Configurer la sauvegarde régulière de PostgreSQL (`pg_dump`) et du volume `media/private` avec rotation sur 7 jours.
