# Architecture technique — RescueNet

## 1. Architecture globale (3 couches)

Le mobile ne communique **jamais** directement avec PostgreSQL ni avec Ollama. Toutes les opérations protégées transitent par l'API Django REST.

```mermaid
flowchart TD
    subgraph Layer1["Couche 1 — Mobile React Native (Expo / TypeScript)"]
        UI["Écrans par rôle (Invité, Citoyen, Coordinateur, Équipe)"]
        Ctx["Contextes (AuthContext, DraftsContext)"]
        Local["Stockage chiffré (SecureStore + AES AsyncStorage)"]
        GPS["GPS Expo Location & React Native Maps"]
        UI --> Ctx
        Ctx --> Local
        UI --> GPS
    end

    subgraph Layer2["Couche 2 — Backend API REST (Django + DRF)"]
        API["API /api/v1/ (JWT révocable, RBAC, Idempotence)"]
        PG[("PostgreSQL 16")]
        Media["Stockage privé des images (Pillow sans EXIF)"]
        API --> PG
        API --> Media
    end

    subgraph Layer3["Couche 3 — Traitement IA asynchrone"]
        Broker[("Redis Broker")]
        Worker["Worker Celery"]
        Ollama["Ollama (Modèle Qwen via OLLAMA_MODEL)"]
        API -->|"on_commit"| Broker
        Broker --> Worker
        Worker -->|"JSON strict (timeout 30s)"| Ollama
        Worker -->|"Enregistre AIAnalysis"| PG
    end

    Ctx -->|"HTTPS / JSON + Multipart"| API
```

---

## 2. Cas d'utilisation globaux

```mermaid
flowchart LR
    Guest["Invité"]
    Citizen["Citoyen inscrit"]
    Coord["Coordinateur"]
    Team["Équipe d'intervention"]
    Admin["Administrateur"]
    AI["Service IA (Ollama)"]

    Guest --> UC1["Appeler directement (composeur)"]
    Guest --> UC2["Signaler un incident sans compte"]
    Guest --> UC3["Suivre un état réduit via preuve secrète"]

    Citizen --> UC1
    Citizen --> UC2
    Citizen --> UC4["Consulter son historique et partager un résumé"]

    Coord --> UC5["Vérifier, corriger et comparer les doublons"]
    Coord --> UC6["Consulter l'avis IA et décider (accepter/modifier/rejeter)"]
    Coord --> UC7["Demander une intervention et affecter une équipe"]
    Coord --> UC8["Contrôler et clôturer un dossier"]

    Team --> UC9["Consulter mes missions et prendre en charge"]
    Team --> UC10["Ajouter des observations et confirmer la fin"]

    Admin --> UC11["Gérer comptes, équipes, zones, annuaire et rétention"]
    AI --> UC12["Produire un avis JSON indicatif asynchrone"]
```

---

## 3. Activité de signalement

```mermaid
flowchart TD
    Start(["Accueil RescueNet"]) --> Call{"Urgence immédiate ?"}
    Call -->|Oui| Dialer["Ouvrir le téléphone directement"]
    Call -->|Non| Step1["Choisir qualité (Victime/Témoin/Tiers) et catégorie"]
    Step1 --> Step2["Saisir récit, blessés, danger et photos facultatives"]
    Step2 --> Step3{"GPS autorisé ?"}
    Step3 -->|Oui| MapPick["Proposer point GPS puis confirmer/déplacer le repère"]
    Step3 -->|Non| TextPick["Saisir repère textuel ou placer un point manuel"]
    MapPick --> Step4["Relire et sauvegarder localement (clé Idempotency-Key)"]
    TextPick --> Step4
    Step4 --> Send["Transmettre à l'API"]
    Send --> Ack{"Accusé serveur reçu ?"}
    Ack -->|Oui| Confirmed["Afficher Référence + déposer photos séparément"]
    Ack -->|Non| Retry["Marquer 'Réception non confirmée' et proposer reprise manuelle"]
```

---

## 4. Séquence de création d'un incident

```mermaid
sequenceDiagram
    actor D as Déclarant
    participant M as Mobile React Native
    participant API as Django REST API
    participant DB as PostgreSQL
    participant AI as Worker Celery / Ollama

    D->>M: Valide le récapitulatif
    M->>M: Sauvegarde chiffrée + génère Idempotency-Key
    M->>API: POST /api/v1/incidents/ (Idempotency-Key)
    API->>DB: Transaction atomique (Incident + Location + History + AIAnalysis pending)
    DB-->>API: Transaction validée
    API-->>M: 201 Created (reference, received_at, tracking_secret si invité)
    M-->>D: Affiche "Reçu par RescueNet"
    opt Photographies jointes
        M->>API: POST /api/v1/incidents/{id}/media/ (Upload-Idempotency-Key)
        API-->>M: 201 Created (image réencodée sans EXIF)
    end
    API--)AI: transaction.on_commit -> tâche asynchrone
    AI->>AI: Sanitization + appel Ollama (timeout 30s)
    AI->>DB: Enregistre AIAnalysis (completed ou unavailable)
```

---

## 5. Séquence d'affectation d'une mission (concurrence)

```mermaid
sequenceDiagram
    actor C1 as Coordinateur 1
    actor C2 as Coordinateur 2
    participant API as Django REST API
    participant DB as PostgreSQL
    actor E as Équipe d'intervention

    C1->>API: POST /missions/{id}/assign/ (team_id, version=1)
    C2->>API: POST /missions/{id}/assign/ (team_id2, version=1)
    API->>DB: SELECT ... FOR UPDATE sur Intervention & RescueTeam
    DB-->>API: Verrou accordé à C1 (version=1 valide)
    API->>DB: Affecte équipe, version=2, team=busy, incident=equipe_affectee
    API-->>C1: 200 OK (Mission affectée)
    DB-->>API: Verrou suivant pour C2 (version actuelle=2 != 1)
    API-->>C2: 409 Conflict (relecture requise)
    E->>API: GET /missions/ (actualisation)
    API-->>E: Mission attribuée
    E->>API: POST /missions/{id}/events/ (accepted -> observation -> completed)
    C1->>API: POST /incidents/{id}/transitions/ (cloture)
```

---

## 6. Machine à états d'un incident

```mermaid
stateDiagram-v2
    [*] --> nouveau: Signalement reçu
    nouveau --> en_verification: Ouverture vérification (Coordinateur)
    en_verification --> intervention_demandee: Validation besoin + création mission
    en_verification --> rejete: Rejet motivé
    en_verification --> doublon: Rattachement motivé à un dossier principal
    rejete --> en_verification: Rectification exceptionnelle motivée
    doublon --> en_verification: Rectification exceptionnelle motivée (détache lien)
    intervention_demandee --> equipe_affectee: Affectation d'une équipe disponible
    equipe_affectee --> intervention_en_cours: Acceptation de la mission
    intervention_en_cours --> intervention_terminee: Fin confirmée par l'équipe
    intervention_terminee --> cloture: Contrôle et clôture (Coordinateur)
    cloture --> [*]
```
