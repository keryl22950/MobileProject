# CoPeak

*together we rise*

État du projet et priorités : [compte rendu consolidé et feuille de route](COMPTERENDU.md).

App mobile (Android + iOS) pour créer des groupes avec ses proches et se challenger
ensemble sur des objectifs à deadline (course, pompes, lecture, jeux vidéo…), avec
suivi GPS, import depuis une montre connectée, classement en temps réel et chat.

Le sommet représente l’objectif à atteindre ensemble.

Le bouton « Météo locale » de la carte d’un événement permet d’utiliser les
conditions actuelles pour choisir l’illustration. Après activation, CoPeak
transmet à [Open-Meteo](https://open-meteo.com/) les coordonnées arrondies au
dixième de degré. Sans données météo, le fond suit l’heure locale du téléphone.

## Concepts

```
Groupe (membres, rôles, chat)
 └─ Événement (nom + deadline : ponctuel avec bouton Start, ou récurrent, éventuellement à objectif dynamique)
     └─ Challenge (objectif précis, hérite de la deadline de l'événement)
```

Le backend utilise `events` pour les nouveaux événements une fois les règles Firestore
déployées. Le client lit et modifie les événements historiques dans `groupements`,
avec leurs challenges et classements. Tant que les anciennes règles sont en place,
les nouveaux événements sont aussi enregistrés dans `groupements`.

## ⚠️ Expo Go ne fonctionne plus

Le projet utilise du code natif (`react-native-health-connect`, `expo-dev-client`).
Il faut un **dev client**, pas Expo Go.

## Installer et lancer en développement

Prérequis : Node.js 18+, un compte Expo, `npm install -g eas-cli`, puis `eas login`.

```bash
npm install
eas build --profile development --platform android   # une seule fois (et à chaque dépendance native ajoutée)
```

Installe l'APK obtenu sur le téléphone (il s'appelle « CoPeak (Dev) »), puis :

```bash
npx expo start --dev-client
```

### Choisir le projet Firebase

Les builds `preview` et `production` utilisent le projet existant. Le mode
développement utilise les émulateurs Auth et Firestore par défaut.

```bash
firebase emulators:start --only firestore,auth --project demo-challengeapp
```

Android Emulator utilise `10.0.2.2` et iOS Simulator utilise `127.0.0.1`. Pour
un téléphone Android branché en USB, exécute `adb reverse tcp:8180 tcp:8180` et
`adb reverse tcp:9099 tcp:9099`, puis mets
`EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1` dans `.env.local`.

Pour développer sur un téléphone sans émulateurs, crée un projet Firebase distinct,
active Firestore et l’authentification anonyme et ajoute les paramètres de son app web
dans `.env.local` ou dans l’environnement EAS de développement.

```dotenv
EXPO_PUBLIC_FIREBASE_DEV_PROJECT_ID=mon-projet-dev
EXPO_PUBLIC_FIREBASE_DEV_API_KEY=cle-de-l-app-web-dev
EXPO_PUBLIC_FIREBASE_DEV_APP_ID=id-de-l-app-web-dev
```

Exécute `firebase deploy --only firestore:rules --project mon-projet-dev` pour ce
projet. Une configuration de développement absente ou pointant vers l’identifiant
du projet de production revient aux émulateurs.

## Retrouver son compte

Active le fournisseur **E-mail/Mot de passe** dans Firebase Authentication sur le
projet utilisé. Depuis **Profil → Mon compte**, associe une adresse au profil
anonyme. Le même compte conserve ses groupes, son historique et ses statistiques.
Sur un autre téléphone, choisis **J’ai déjà un compte** sur le premier écran.
**Mot de passe oublié** envoie un lien de réinitialisation à l’adresse associée.

## Enregistrer un parcours GPS

Dans QuickLog ou dans un challenge, active « Continuer lorsque l’écran est
verrouillé » avant de démarrer. Autorise l’accès en arrière-plan sur le téléphone.
Arrêter le suivi ou quitter l’écran arrête la collecte. Le tracé apparaît après
l’arrêt, et seule la distance est envoyée lors de l’enregistrement de l’activité.
Forcer l’arrêt de l’application peut interrompre la collecte.

Le suivi en arrière-plan et la carte nécessitent un nouveau build pour la version
`1.2.0`. Pour afficher le fond Google Maps sur Android, configure
`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` pour le build et ses futures mises à jour Expo.
Sans clé Android, l’application affiche le tracé seul. iOS utilise Apple Plans.
Les APK `1.1.0` ne peuvent recevoir que les mises à jour de leur version native.

## Importer des séances depuis une montre (Android)

L'app lit les séances dans **Health Connect**, la couche santé d'Android, quelle que soit la marque.

- Installe/active l'application Health Connect (intégrée à Android 14+, sinon Play Store).
- Dans l'appli de ta montre (Garmin Connect, Samsung Health, Fitbit…), active la synchronisation vers Health Connect.
- Dans l'app : accueil, « Importer depuis ma montre ». Autorise **Séances d'exercice** et **Distance**.

Une séance ne compte pour un challenge que si elle a eu lieu pendant la période en cours de son événement.
Elle est toujours ajoutée à ton profil. Sur iPhone, cette fonction n'existe pas encore.

## Distribuer une version de test

```bash
eas build --platform android --profile preview
```

Partage le lien de l'APK. Pour un changement de JavaScript uniquement :

```bash
eas update --branch preview --message "description" --environment preview
```

Un nouveau `eas build` est nécessaire si tu ajoutes une dépendance native, changes une permission,
l'icône ou `app.config.js`. Dans ce cas, **monte aussi `version` dans `app.config.js`** : la `runtimeVersion`
en dépend, et les anciens APK ne recevront pas du JS qui appelle un module qu'ils n'ont pas.

## Signaler les mises à jour aux testeurs

L’accueil affiche un bandeau lorsqu’une mise à jour Expo compatible est disponible :
« Télécharger la mise à jour », puis « Redémarrer et appliquer ». Le redémarrage demande
confirmation pour laisser terminer les saisies et le GPS. La vérification se fait à
l’ouverture et au retour au premier plan, au plus une fois par minute. Hors ligne,
l’application reste utilisable. Ce parcours se teste avec un build `preview`, pas Expo Go
ou le mode développement.

Une nouvelle version **native** n’est pas détectable via les mises à jour Expo d’un ancien
runtime. Pour l’annoncer, déployer les règles Firestore du dépôt, puis créer dans la console
Firebase un document dans `appReleases`, nommé selon le canal et la plateforme :
`preview_android`, `preview_ios`, `production_android` ou `production_ios`.

Champs : `version` (chaîne `X.Y.Z`, supérieure au runtime installé) et `installUrl`
(lien HTTPS vers le véritable APK, la page de distribution iOS ou TestFlight).
Ne publier l’annonce qu’après avoir testé le lien et rendu le build disponible.
Exemple de version : `1.2.0` pour remplacer le runtime `1.1.0` ; aucun lien fictif n’est
configuré par défaut. Les clients peuvent lire une annonce, mais jamais la modifier.

Le bandeau « Installation requise » ouvre le lien de téléchargement ou de distribution.
Sur Android, il indique d’installer l’APK par-dessus l’application actuelle, puis
d’appuyer sur « Ouvrir » pour la relancer. Conserver le même identifiant d’application
et la même clé de signature permet de garder le compte anonyme. Le lien iPhone ne
dispense pas des exigences de distribution Apple.
Une annonce absente, invalide ou inaccessible ne bloque pas l’application. Supprimer le document
retire l’annonce. Il faut diffuser ce code aux anciens runtimes **avant** de compter sur ce bandeau.

## Vérifications

Pour tester les profils et le serveur sans toucher au projet utilisé par les testeurs,
démarre aussi les émulateurs Storage et Functions quand tu en as besoin. Storage
écoute sur le port 9199 et Functions sur le port 5001. Pour un projet de développement
distinct, `EXPO_PUBLIC_FIREBASE_DEV_STORAGE_BUCKET` permet d’indiquer son bucket.

```bash
npm ci --prefix functions
firebase emulators:exec --only firestore,auth,storage --project demo-challengeapp "npm run test:emulators && node --test functions/test-accounts.cjs functions/test-notifications.cjs"
```

Le build 1.5.0 ajoute les modules natifs de photo et de notification. Pour l’activer
sur un appareil de test, configurer le bucket Storage et déployer les règles Firestore
et Storage ainsi que les fonctions sur le projet visé. Vérifier la facturation
avant d’activer les services serveur. Pour Android, fournir le fichier
`google-services.json` de l’app via la variable de type fichier
`GOOGLE_SERVICES_JSON` dans l’environnement de build EAS, puis configurer FCM v1
dans les identifiants Expo. Pour iOS, configurer APNs et signer le build.
Autoriser ensuite les notifications dans **Profil → Paramètres**.

```bash
npm run lint      # ESLint
npm test          # Régressions des services (Node.js 18+ ; modules VM expérimentaux)
npm run format    # Prettier
```

Pour vérifier les règles Firestore sur des données de test, lance les émulateurs Auth et Firestore
avec une version de Firebase CLI compatible avec ton JDK :

```bash
firebase emulators:exec --only firestore,auth --project demo-challengeapp "npm run test:emulators"
```

Les fonctions de nettoyage en cascade se vérifient séparément sur le projet fictif.

```bash
npm ci --prefix functions
firebase emulators:exec --only firestore,functions --project demo-challengeapp "node --test functions/test-cleanup.cjs"
```

Le déploiement de Cloud Functions nécessite un projet Firebase sur le plan Blaze.
Le nettoyage concerne les suppressions effectuées après déploiement.

## Données Firestore

Les nouveaux groupes réservent un code dans `groupInvites/{code}`. Le mode compatible
permet encore aux anciennes versions de rechercher les codes via `groups`. Activer
`appConfig/groupPrivacy.enabled` exige des invitations indexées et réserve la lecture
des groupes à leurs membres. Avant d’activer ce réglage, migrer les codes historiques
et diffuser le nouveau client. Un lien d’invitation existant utilise toujours
`challengeapp://join/<code>`.

### Migrer les invitations existantes

1. Déployer les règles avec `appConfig/groupPrivacy.enabled` absent ou à `false`.
2. Avec Google Cloud CLI et des identifiants d’application par défaut qui ont accès
   au projet Firebase, lancer le diagnostic en lecture seule.
   `node scripts/migrate-group-invitations.mjs <project-id>`
3. Résoudre les collisions signalées dans la console Firebase et prévenir les
   propriétaires dont le code change. Relancer le diagnostic, puis ajouter `--apply`
   pour créer uniquement les invitations manquantes. Chaque écriture exige que
   l’index soit encore vacant. Relancer le diagnostic après l’écriture.
4. Diffuser le nouveau client. Une fois les anciens clients remplacés et le diagnostic
   sans anomalie ni entrée manquante, créer ou mettre à jour le document
   `appConfig/groupPrivacy` avec `enabled: true`. Remettre `enabled: false` rétablit
   la compatibilité si la diffusion n’est pas terminée.

Les saisies directes, QuickLog et imports utilisent une transaction commune dans
`src/services/activities.js` : historique, statistiques, journal, progression et cumul
sont enregistrés ensemble. Une nouvelle tentative avec le même identifiant ne recompte
pas l'activité. Les imports conservent leur identifiant `hc_<id>` ; les saisies manuelles
conservent le leur sur l'appareil avant tout envoi, avec la valeur, la date et les cibles
initiales. L'encart « Activités à reprendre » sur l'accueil permet de réessayer après
fermeture ou redémarrage. Une connexion est nécessaire pour confirmer l'enregistrement.

Les périodes et les types des challenges sont revérifiés à la confirmation. Au-delà de
100 challenges ou de 8 groupes, l’application valide les cibles et enregistre les
contributions par lots. Reprendre une activité poursuit au premier lot incomplet.
Le profil et les statistiques sont enregistrés avec le dernier lot.
Une période expirée laisse la tentative visible, sans réattribution automatique. Retirer
une reprise supprime uniquement la copie locale, jamais une activité serveur. Ces copies
sont isolées par compte. Un traitement par lots déjà commencé reste accessible depuis
l’accueil sur le même compte. Les anciens imports partiellement enregistrés ne sont pas réparés
automatiquement : leurs contributions d'origine ne sont pas connues avec certitude.

```
groups/{groupId}                  name, inviteCode, ownerId, memberIds
  members/{uid}                   name, role (creator | admin | participant), joinedAt
  events/{id}                     name, recurring, recurrenceHours, durationHours, status, startedAt,
                                  dynamicTarget, adaptStep
    challenges/{id}               presetId, label, icon, unit, target
      periods/{P0, P1…}           target (événements dynamiques)
        progress/{uid}            name, value
        activities/{id}           userId, userName, value, createdAt
      cumulative/{uid}            name, value (total toutes périodes)
  messages/{id}                   userId, userName, text, createdAt
users/{uid}                       displayName, nameLower
  friends/{friendUid}
  stats/{key}                     icon, label, unit, total
  activities/{id}                 historique du profil (dont séances importées : externalId, source)
```
