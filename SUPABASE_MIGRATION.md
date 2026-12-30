# Migration RescueNet vers Supabase PostgreSQL

## 1. Architecture précédente vs nouvelle

- **Avant** :
  `React Native (Expo) → Django REST Framework → Django ORM → PostgreSQL 16 (Docker local)`
- **Après** :
  `React Native (Expo) → Django REST Framework → Django ORM → Supabase PostgreSQL (Cloud, SSL)`

Django, DRF, SimpleJWT, Celery, Redis, Ollama, Whisper et React Native restent **inchangés**. Seul l’hébergement de la base PostgreSQL est migré vers Supabase.

## 2. Driver & Configuration Django

- Driver : `psycopg[binary]>=3.2,<3.3` (psycopg 3).
- Backend : `django.db.backends.postgresql`.
- Fichier modifié : `backend/config/settings.py`.
- Variables prioritaires `DB_*` (avec fallback vers `POSTGRES_*` pour compatibilité Docker local) + SSL (`DB_SSLMODE=require`).

## 3. Configuration `.env` (ne jamais commiter)

Dans `.env` (racine du projet), renseignez les paramètres **Session pooler** depuis **Supabase → Connect → Direct** :

```env
DB_NAME=postgres
DB_USER=postgres.msfznsavgufmnwsdypnp
DB_PASSWORD=<VOTRE_MOT_DE_PASSE_SUPABASE>
DB_HOST=aws-1-eu-west-2.pooler.supabase.com
DB_PORT=5432
DB_SSLMODE=require
```

## 4. Commandes de migration & vérification

```powershell
# 1. Créer le schéma sur Supabase (10 apps métier + auth/admin/sessions)
cd backend
python manage.py migrate

# 2. (Optionnel) Initialiser les données de démonstration
python manage.py seed_demo

# 3. Vérifier la connexion et les tables
python manage.py check --database default
python manage.py showmigrations
```

### Si vous voulez exporter les données locales existantes
```powershell
# Depuis l'environnement Docker local (avant d'activer DB_* dans .env)
docker compose exec backend python manage.py dumpdata --natural-foreign --natural-primary -e contenttypes -e auth.Permission -o /app/backup_data.json

# Puis, avec DB_* de Supabase actifs dans .env :
cd backend
python manage.py migrate
python manage.py loaddata backup_data.json
```

## 5. Sécurité

- Aucun identifiant ni mot de passe n’est codé en dur.
- `.env` est exclu par `.gitignore`.
- La connexion vers Supabase utilise **SSL (`DB_SSLMODE=require`)**.
- Le frontend **React Native** ne se connecte jamais directement à Supabase : toutes les requêtes passent par l’API Django et ses permissions JWT.
- **Row Level Security (RLS)** : non requis pour les accès depuis Django (qui utilise la connexion PostgreSQL serveur sécurisée et applique déjà ses propres permissions RBAC par rôle : `citizen`, `coordinator`, `team`, `insurer`, `admin`).
