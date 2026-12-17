# Guide utilisateur — RescueNet

## 1. Invité (sans compte)

1. Depuis l'accueil public, le bouton **Appeler** ouvre directement le composeur téléphonique sans aucune étape préalable.
2. Appuyez sur **Signaler sans compte**.
3. **Étape 1** : Choisissez votre qualité (*Victime*, *Témoin* ou *Tiers*) et la catégorie parmi les 6 proposées.
4. **Étape 2** : Saisissez les faits connus (blessés : *Oui / Non / Inconnu*, danger, nombre de personnes ou *Inconnu*, et jusqu'à 3 photos facultatives).
5. **Étape 3** : Autorisez le GPS pour prépositionner la carte, déplacez le marqueur si besoin, ou saisissez un repère textuel sans carte. Pour un *Tiers*, confirmez explicitement le lieu réel de l'incident.
6. **Étape 4** : Relisez puis appuyez sur **Transmettre le signalement**.
   - En cas de coupure réseau, le brouillon chiffré reste conservé avec le statut **Réception non confirmée**. La reprise réutilise la même `Idempotency-Key`.
   - Après accusé serveur, conservez la référence (`INC-YYYY-XXXX`) et la preuve secrète pour consulter l'état réduit via **Suivre un signalement invité**.

---

## 2. Citoyen inscrit

- Inscrivez-vous via **Créer un compte citoyen** puis connectez-vous.
- Accédez à votre **Historique** (dossiers reçus + brouillons locaux non transmis).
- Depuis la fiche d'un dossier, utilisez **Préparer un partage manuel** (identité, photos et coordonnées précises masquées par défaut) ou consultez **Annuaire & Secours**.
- Modifiez votre nom d'usage, courriel ou mot de passe depuis l'onglet **Profil** (le mot de passe actuel est exigé pour changer le courriel ou le mot de passe).

---

## 3. Coordinateur

- L'onglet **Tableau de bord** affiche les indicateurs de votre zone (en heure de Casablanca) et l'état du service Ollama.
- L'onglet **Dossiers & Carte** offre une vue Liste et une vue Carte partageant les mêmes filtres, ainsi qu'un filtre dédié **À localiser** pour les signalements sans coordonnées GPS.
- Sur un dossier :
  - Consultez côte à côte le **Récit original** et l'**Avis indicatif IA** (avec boutons *Accepter*, *Modifier*, *Rejeter* et *Relancer l'analyse Ollama*).
  - Ouvrez la vérification, demandez une intervention et affectez une équipe disponible (protégée contre les affectations simultanées).
  - Comparez deux dossiers pour rattacher un doublon motivé ou rectifiez exceptionnellement un classement erroné.
  - Après confirmation de fin par l'équipe, contrôlez le compte rendu et clôturez le dossier.

---

## 4. Équipe d'intervention

- L'onglet **Mes missions** liste uniquement les missions attribuées à votre équipe, avec l'heure de la dernière actualisation.
- Ouvrez une mission pour consulter le repère, le danger déclaré et la consigne du coordinateur (les données privées du déclarant restent masquées).
- Appuyez sur **Prendre en charge la mission**, ajoutez des observations datées sur le terrain, puis confirmez **Terminer l'intervention**.

---

## 5. Administrateur (Django Admin)

- Connectez-vous sur `/admin/` avec le compte administrateur.
- Gérez les utilisateurs, rôles internes, zones, équipes, entrées d'annuaire et la purge des dossiers/journaux expirés.
- Conformément au cahier des charges, les récits privés, photos et coordonnées GPS précises ne sont pas exposés dans les listes d'administration.
