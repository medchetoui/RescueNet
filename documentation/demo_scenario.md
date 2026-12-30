# Scénario de démonstration RescueNet (5 minutes)

## Préparation avant la soutenance
```powershell
# 1. Backend + Redis + Celery (connecté à Supabase PostgreSQL)
docker compose up -d

# 2. Mobile Expo
cd mobile
npx expo start -c
```

## Comptes de démonstration (`RescueDemo2026!`)
- **Citoyen** : `citoyen1@rescuenet.demo`
- **Coordinateur** : `coordinateur1@rescuenet.demo`
- **Équipe / Ambulance** : `equipe1@rescuenet.demo`
- **Assurance** : `assurance1@rescuenet.demo`
- **Admin** : `admin@rescuenet.demo`

---

## Déroulé (5 minutes)

1. **Introduction & Urgence directe (0:00 – 0:45)**
   - Ouvrir l’app : montrer le **Splash Screen**, le bouton **Mode Sombre / Clair**, et le bandeau **Appeler / Annuaire** (sans compte).
   - Ouvrir **Aide / FAQ** pour rappeler que RescueNet est un prototype de coordination.

2. **Signalement Invité + Assurance (0:45 – 2:00)**
   - Appuyer sur **Signaler sans compte**.
   - Choisir la catégorie **Circulation**.
   - Saisir la description, activer **Besoin d’un constatateur / assurance ?** et indiquer une compagnie.
   - Choisir le lieu sur la **carte interactive** (zoom-in fluide) et envoyer.
   - Montrer la **référence** et la **preuve secrète** (`tracking_proof`) puis tester **Suivi invité**.

3. **Coordination & Affectation Ambulance (2:00 – 3:15)**
   - Se connecter avec `coordinateur1@rescuenet.demo`.
   - Montrer le **Tableau de bord** (KPIs animés + statut **Ollama**).
   - Ouvrir **Dossiers & Carte**, montrer les filtres (**« À localiser »** et **type d’équipe / Ambulance**).
   - Ouvrir l’incident : valider/modifier la suggestion IA, **transférer à l’assurance**, puis **affecter une ambulance disponible**.

4. **Dispatch Terrain / Ambulance (3:15 – 4:15)**
   - Se connecter avec `equipe1@rescuenet.demo`.
   - Ouvrir la mission et cliquer sur les étapes rapides :
     **Accepter la mission → En route → Arrivé sur place → Transport vers hôpital → Mission terminée**.
   - Ajouter une observation terrain.

5. **Assurance & Preuve Supabase (4:15 – 5:00)**
   - Se connecter avec `assurance1@rescuenet.demo` : ouvrir le dossier transféré, assigner un constatateur et mettre à jour le statut.
   - Ouvrir **Supabase → Table Editor** pour montrer les données enregistrées en direct dans PostgreSQL Cloud.
