# Tests, plan de recette (T01–T10) et limites connues — RescueNet

## 1. Exécution des tests automatisés

### Backend (Django + pytest)

```bash
cd backend
# Avec SQLite isolé pour exécution rapide hors Docker :
$env:DJANGO_USE_SQLITE_FOR_TESTS="True"   # Linux/macOS : export DJANGO_USE_SQLITE_FOR_TESTS=True
python -m pytest tests
```

### Mobile (Jest + React Native Testing Library)

```bash
cd mobile
npm run typecheck
npm test -- --watchAll=false
```

---

## 2. Couverture du plan de recette (Section 12 du cahier des charges)

| Code | Exigence testée | Preuve automatisée |
|---|---|---|
| **T01** | Isolement inter-citoyens, refus preuve invitée erronée | `test_t01_registration_and_cross_citizen_isolation`, `test_t01_guest_tracking_and_restricted_view` |
| **T02** | Déclaration tiers sans GPS ni photo → « À localiser » + blessés inconnus | `test_t02_third_party_no_gps_landmark_appears_unlocated` |
| **T03** | Coupure réseau et reprise locale du brouillon | `validationAndStorage.test.ts`, `componentsAndFlows.test.tsx` |
| **T04** | Réessai avec même `Idempotency-Key` et conflit sur contenu modifié | `test_t04_idempotency_retry_and_conflict` |
| **T05** | Analyse Ollama JSON + préservation des inconnues + panne Ollama | `test_t05_ai_sanitization_validation_and_ollama_failure` |
| **T06** | Appel immédiat sans authentification ni formulaire + partage annulé | `componentsAndFlows.test.tsx`, `test_t09_stats_and_t06_contacts_and_t10_retention` |
| **T07** | Concurrence d'affectation (HTTP 409) et cycle complet mission/clôture | `test_t07_mission_concurrency_and_full_lifecycle` |
| **T08** | Rapprochement de doublons, historiques séparés, rectification motivée | `test_t08_duplicate_linking_and_rectification` |
| **T09** | Cohérence des statistiques Casablanca et lecture seule | `test_t09_stats_and_t06_contacts_and_t10_retention` |
| **T10** | Expiration/purge des dossiers et brouillons locaux (7 j / 30 j) | `test_t09_stats_and_t06_contacts_and_t10_retention`, `validationAndStorage.test.ts` |

---

## 3. Limites connues du MVP (conformes à la section 13)

1. **Aucun raccordement officiel** : RescueNet est un prototype universitaire. Les équipes, zones et contacts marqués « Démo » sont fictifs et aucun appel réel automatique n'est déclenché.
2. **Extensions volontairement hors MVP** : transcription vocale Whisper, synthèse vocale TTS, interface arabe RTL/darija, analyse multimédia vidéo/audio et notifications push distantes (les avis sont consultés à l'ouverture/actualisation).
3. **Carte mobile** : sous Android sans clé Google Maps API configurée dans un build natif, le basculement vers la saisie manuelle sans carte reste immédiatement utilisable.
4. **Détection automatique de doublons** : réservée à la phase d'extension (EF-23) ; le MVP fournit la comparaison et le rapprochement manuels motivés (EF-22).
