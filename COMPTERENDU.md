# Compte rendu et feuille de route — CoPeak

> Référence consolidée le 24 novembre 2026, à partir de `COMPTERENDU.md` (revue du 23 novembre, base `4efc9a4`, complétée après déploiement) et de `compte-rendu-projet.md` (revue du 12 octobre, base `c1868f2`). Code relu à partir de `38a9c48`. Les constats anciens corrigés sont distingués des travaux restants. Le fichier du 15 octobre affiché dans un onglet de l’éditeur n’est pas présent sur disque.

## Application et architecture

CoPeak permet à des proches de se challenger dans des groupes : événements ponctuels ou récurrents, objectifs chiffrés et dynamiques, classements en temps réel et discussion. Une activité peut être saisie dans un challenge, enregistrée via QuickLog et le GPS au premier plan, ou importée depuis Health Connect sur Android.

La navigation s’organise autour des onglets Accueil, Groupes, Amis et Profil. Une pile commune ouvre les détails, formulaires et parcours d’activité. Les services séparent notamment Firebase, les groupes, les événements, les challenges, les activités, les comptes, la pagination et les intégrations natives. Le contexte d’authentification gère l’UID et le pseudo. Les calculs GPS sont dans `src/utils/geo.js`.

Stack déclarée : Expo 57, React Native 0.86, React 19, Firebase Auth/Firestore et React Navigation. La version 1.2.0 de `app.config.js` correspond aux nouvelles permissions GPS et à la carte. EAS dispose de profils développement, preview et production et des mises à jour OTA.

Le modèle est `groups → events → challenges → periods → progress / activities`, avec cumul par challenge. Le client prend aussi en charge la collection historique `groupements` et les enregistrements d’activité déjà entamés. Les profils contiennent amis, statistiques et historique.

## Fonctionnalités présentes

- Authentification anonyme persistante, pseudo, profil, statistiques et historique personnel.
- Groupes avec code court, lien `challengeapp://join/:code`, rôles créateur/admin/participant, transfert de propriété et départ.
- Événements ponctuels à démarrage manuel, événements récurrents et début planifié ; objectifs adaptatifs selon les résultats précédents.
- Sept presets, challenges personnalisés, classements par période et cumul, journal d’activités et historiques d’événements.
- QuickLog vers plusieurs challenges, GPS au premier plan avec filtrage de précision et maintien de l’écran éveillé.
- Import Android Health Connect, distance automatique ou saisie manuelle ; recherche, ajout et suppression d’amis ; chat de groupe.

## Acquis depuis octobre

| Constat historique | État constaté dans le dépôt |
|---|---|
| Règles Firestore absentes | Règles versionnées, configuration d’émulateurs et script de tests présents. Le compte rendu précédent rapporte un déploiement sur `mobileproject-c534a` le 23 novembre ; non revérifié à distance pendant cette revue. |
| Adhésions concurrentes | `arrayUnion` évite l’écrasement des membres. Création, adhésion et départ utilisent des batches ; une fiche membre manquante peut être réparée en rejoignant à nouveau. |
| Permissions et rôles | Restrictions sur les modifications des groupes, transfert de propriété et écriture des progressions. Objectifs dynamiques en création seule. |
| Qualité | ESLint, Prettier, thème partagé dans la navigation et version unique d’AsyncStorage configurés. Tests de règles présents : l’affirmation ancienne « aucun test » est obsolète. |
| Documentation | README : installation du dev client, configuration Firebase, import Android, builds et OTA. |

## Feuille de route ordonnée

### Lot 1 — Corriger les bugs immédiatement reproductibles

- [x] Chat : sélectionner les 200 messages les plus récents, puis les présenter dans l’ordre chronologique.
- [x] Chat : conserver le brouillon en cas d’échec, signaler l’erreur, empêcher les envois simultanés et signaler les erreurs d’abonnement.
- [x] Import : ne jamais lire Distance sans permission ; permettre la saisie manuelle.
- [x] QuickLog : revenir à la sélection après un échec de recherche, au lieu de rendre `matches.length` lorsque `matches` vaut `null`.
- [x] Refuser les valeurs non finies dans QuickLog et l’import.
- [x] Ajouter `npm test` et des régressions sur les permissions Distance et la fenêtre de 200 messages.
- [ ] Recette sur appareil : envoi qui échoue, conservation du texte, permissions accordées/refusées, recherche QuickLog qui échoue.

### Lot 2 — Rendre les enregistrements cohérents et rejouables

Socle réalisé le 24 novembre : `activities.js` remplace les écritures séparées des trois parcours par une transaction commune. Historique, statistiques, journal, progression et cumul sont enregistrés ensemble. L’identifiant `hc_<id>` protège les imports concurrents ; les saisies manuelles gardent un identifiant de tentative sur disque avant envoi, avec leurs cibles et leur date. Une lecture serveur reconnaît aussi un succès dont la réponse a été perdue ou un import concurrent refusé par les règles de création seule.

- [x] Opération commune aux saisies simples, QuickLog et imports, avec identifiant stable pendant la tentative et transaction pour l’historique, les stats et les contributions. Verrou immédiat contre les doubles validations.
- [x] Revérifier les événements et périodes à la confirmation, y compris la frontière exacte de fin, les changements d’unité et les suppressions pendant une boîte de dialogue.
- [x] Tester double soumission, import simultané, refus d’écriture, reprise et changement de période sur émulateurs.
- [x] Fixer et vérifier la limite d’une transaction unique à 100 challenges ou 8 groupes. Ne retirer une séance de la liste qu’après succès global.
- [x] Reprise persistante des saisies et imports sur cet appareil : identifiant, valeur, date et cibles sauvegardés avant envoi. Encart sur l’accueil pour réessayer ou retirer la copie locale, isolée par compte. La copie reste disponible après échec réseau ou échec du nettoyage local.
- [x] Au-delà des limites d’une transaction, valider la sélection puis écrire les contributions par lots avec un point de reprise enregistré dans la même transaction que les scores. Le profil et les statistiques sont publiés au dernier lot. Un échec laisse l’activité à reprendre depuis l’accueil avec ses cibles d’origine. Une cible qui disparaît après la validation bloque la reprise à cet endroit.
- [ ] Recette sur appareil des trois parcours, notamment perte de connexion et nouvelle tentative. Les transactions nécessitent une connexion ; les périodes sont vérifiées selon l’heure du téléphone au moment des lectures, pas par une validation temporelle serveur.

Compatibilité : aucun changement de règles ni migration requis pour ces corrections. Les activités anciennes restent lisibles et ne sont pas rejouées. Les imports déjà partiellement enregistrés par les anciens clients nécessiteraient un audit séparé : leurs cibles initiales n’étaient pas conservées. Les nouveaux historiques mémorisent les cibles.

Critère de fin : chaque action compte une seule fois partout, ou reste explicitement à reprendre sans perdre les cibles prévues.

### Lot 3 — Fermer la lecture générale des groupes sans casser les APK

La lecture des documents `groups` reste autorisée à tout compte authentifié pour la recherche par code des anciens clients. Les sous-collections sont réservées aux membres. Ne pas confondre ces deux niveaux de confidentialité.

- [x] Index d’invitations par code exact. Les nouveaux groupes réservent un code de 10 caractères dans la transaction de création. Un réglage Firestore permet de réserver ensuite les groupes aux membres et d’exiger une invitation valide à l’adhésion. Les clients et les règles gardent le mode compatible jusqu’à la migration.
- [x] Indexer les cinq codes historiques de `mobileproject-c534a` sans collision. L’index et le mode compatible ont été vérifiés après migration.
- [ ] Vérifier que les testeurs ont un client compatible avec les invitations indexées, puis activer le mode privé. Les APK historiques utilisent encore la lecture des groupes pour rejoindre par code.
- [x] Isoler Firebase en développement. Les émulateurs sont utilisés par défaut, avec prise en charge d’un projet de développement distinct via la configuration documentée dans le README. Les builds preview et production pointent vers le projet existant.
- [x] Vérifier sur émulateur l’adhésion historique, l’adhésion indexée dans les deux modes, le refus de lecture et d’adhésion sans invitation en mode privé, la requête des seuls groupes du membre et le retour au mode compatible.

### Lot 4 — Fiabiliser les sources de santé et le GPS

- [x] Health Connect utilise les distances de la source de la séance, ou la source qui couvre le plus de temps. Les intervalles qui se chevauchent ne sont comptés qu’une fois par source.
- [x] Distinguer les séances rapprochées d’une même source et ne regrouper entre sources que des séances du même type presque superposées. Conserver un identifiant stable et les autres identifiants connus pour reconnaître les imports des anciennes versions.
- [x] Parcourir toutes les pages Health Connect pour les séances et les distances. L’écran garde sept jours par défaut et propose de chercher jusqu’à trente jours.
- [x] Distinguer une période sans séance compatible d’une lecture incomplète dans Health Connect. Si des horodatages invalides bloquent une requête, l’import récupère les séances lisibles.
- [x] Récupérer les distances depuis les tours complets ou un agrégat limité à la séance et à son application source quand les relevés de distance sont absents ou illisibles. Les kilomètres proposés restent modifiables avant import.
- [x] Libérer le GPS et le maintien d’écran à l’arrêt ou quand l’utilisateur quitte l’écran. Une permission ou un abonnement qui se termine après la fermeture est annulé. Une erreur GPS laisse la saisie manuelle disponible.
- [x] Générer l’APK Android preview 1.2.0.
- [ ] Vérifier sur l’APK le GPS écran verrouillé, le refus d’autorisation, l’arrêt et la carte, puis importer une course dont la source ne fournissait pas de distance. Sur Android, le fond de carte utilise une clé Google Maps et le tracé reste visible sans clé.
- [x] Étudier HealthKit pour les séances des testeurs iOS. L’intégration reste à prioriser quand un build iPhone pourra être distribué.

L’import iOS pourrait reprendre la confirmation et les classements d’Android en lisant
uniquement les séances HealthKit et la distance des sports pris en charge. Un module
natif iOS doit activer la capacité HealthKit, déclarer la raison d’accès et vérifier
que HealthKit est disponible sur l’appareil. L’application ne peut pas distinguer
un refus de lecture de certains types de données d’une liste vide. L’écran doit donc
proposer la saisie manuelle dans les deux cas. [Configuration Apple](https://developer.apple.com/documentation/healthkit/setting-up-healthkit)
et [autorisations de lecture](https://developer.apple.com/documentation/HealthKit/authorizing-access-to-health-data).

L’identifiant HealthKit de chaque séance serait stocké avec un préfixe `hk_` à côté
des imports Android. Seules les séances confirmées seraient envoyées et le partage
aux challenges resterait visible avant validation. La recette doit couvrir une
séance Apple Watch synchronisée, une distance absente, deux sources, un import
répété et l’absence d’autorisation. Un build iOS signé est nécessaire. La saisie
actuelle reste utilisable en attendant un canal de distribution iPhone.

### Lot 5 — Rendre le compte récupérable

- [x] Liaison facultative par e-mail et mot de passe depuis le profil. Firebase rattache la méthode de connexion au même UID. Le fournisseur e-mail/mot de passe est actif sur le projet Firebase depuis le 5 décembre.
- [x] Connexion et réinitialisation depuis « J’ai déjà un compte ». La déconnexion passe par « Mon compte » après association d’une adresse. Une adresse déjà utilisée laisse le profil actuel intact. Le pseudo est chargé depuis Firestore et mis en cache par compte et projet.
- [ ] Tester la réinstallation réelle et le changement de téléphone. Le parcours automatisé avec un client Firebase vierge couvre déjà la récupération du pseudo, des groupes, des amis, des statistiques et des identifiants d’import.

### Lot 6 — Données et montée en charge

- [x] Préparer le nettoyage en cascade côté serveur. Les déclencheurs Firestore retirent les descendants d’un groupe, d’un événement ou d’un challenge supprimé. La suppression d’un groupe retire aussi son entrée d’invitation.
- [ ] Déployer les fonctions après décision sur le passage à Blaze. La facturation est désactivée sur `mobileproject-c534a`. Le nettoyage s’applique aux nouvelles suppressions après déploiement.
- [x] Filtrer les challenges par type côté Firestore pour QuickLog. Le test retourne un document sur quatre dans un événement mixte. Les statistiques collectives gardent un abonnement par challenge affiché, sans réabonner les autres quand un challenge change. Le profil utilise déjà ses totaux matérialisés.
- [x] Charger les pages plus anciennes dans le chat, l’historique du profil et le journal du challenge. La première page reste en temps réel. Les pages suivantes utilisent la position du dernier document.
- [x] Couvrir les frontières et les données invalides des périodes, la hausse et la baisse des objectifs, et des distances GPS de référence. Uniformiser les erreurs d’abonnement aux données Firestore et afficher l’échec de chargement des groupes à l’accueil.

### Lot 7 — Ajouts produit et maintenance

- [x] Depuis le profil d’un ami, envoyer une invitation à un groupe. Le destinataire peut la consulter, la refuser ou rejoindre le groupe depuis l’accueil, y compris en mode privé.
- [x] Afficher la première place ou les ex æquo sur le challenge lorsque sa période se termine et dans l’historique.
- [x] Récompenser la première activité et les premiers paliers en course, vélo, natation et pompes. Le profil affiche aussi la série de jours consécutifs en cours à partir de l’historique.

Les échéances et résultats, les mentions et les invitations sont détaillés dans le lot 12. Les notifications générales d’activité, les rappels locaux, les photos de preuve, les challenges par équipes, les widgets et la publication Play Store restent à prioriser. La migration TypeScript est à planifier séparément.

### Lot 8 — Refonte de la navigation et de l’interface — 8 décembre 2026

Travaux issus de la revue du frontend. La refonte conserve l’identité CoPeak, sa palette bleu nuit, la montagne et les médailles. L’ordre de réalisation va de la navigation aux finitions. Les recettes et actions de fiabilisation encore ouvertes dans les lots précédents restent à effectuer.

#### Étape 1 — Navigation principale et accès aux activités (priorité maximale)

- [x] Ajouter une barre inférieure à quatre destinations : Accueil, Groupes, Amis et Profil, avec icônes, libellés et état sélectionné explicite.
- [x] Conserver la position et le parcours de chaque onglet lors des changements de rubrique. Adapter les routes existantes, les retours arrière et les liens d’invitation à cette navigation.
- [x] Garder une action « Enregistrer une activité » sur l’accueil et un raccourci « Activité » dans l’en-tête des autres rubriques.
- [x] Ouvrir la saisie GPS dans un écran dédié et demander confirmation avant de quitter un suivi en cours. Un lien externe qui interrompt le suivi déclenche un message.

Choix retenu pour les détails et formulaires : une pile commune au-dessus des onglets. Variantes à revoir : garder la barre visible dans certains détails, déplacer le raccourci de saisie dans un bouton flottant ou présenter le choix d’activité dans une feuille modale.

Recette sur appareil à compléter : ouvrir un lien d’invitation à froid et à chaud, vérifier le retour Android et tenter de quitter un suivi GPS sur Android et iOS. Les tests de navigation couvrent la lecture du lien et la conservation de l’onglet lors du retour.

Critère de fin : les quatre rubriques sont accessibles directement depuis la navigation principale ; changer d’onglet puis revenir conserve le contexte. Les invitations, les retours Android et les parcours d’enregistrement restent fonctionnels.

#### Étape 2 — Accueil et groupes (priorité forte)

- [x] Recentrer l’accueil sur l’enregistrement, les défis actifs et les activités récentes. Les reprises, invitations et annonces de mise à jour restent dans la page défilante.
- [x] Déplacer la liste et les actions de création et d’adhésion dans la rubrique Groupes.
- [x] Intégrer l’import montre et les réglages de synchronisation au parcours d’ajout d’activité sur Android.
- [x] Réorganiser un groupe avec son nom, « Inviter » et trois onglets locaux : Événements, Discussion et Membres. Le brouillon de discussion est conservé entre ces onglets.
- [x] Regrouper modification, historique et départ dans le menu du groupe. Afficher la création d’événement près du titre pour les admins.
- [x] Afficher un menu d’actions pour les événements accessibles aux admins, avec confirmation avant suppression.

Choix retenus : présenter jusqu’à quatre événements actifs par échéance et trois activités récentes, et ouvrir les options dans une feuille en bas de l’écran. Variantes à revoir : épingler un événement, proposer un filtre par groupe ou placer l’historique dans un quatrième onglet local.

Recette sur appareil à compléter : préserver un brouillon en passant par les onglets du groupe et vérifier le clavier, les menus et confirmations, l’acceptation d’une invitation et l’accès à l’import Android.

Critère de fin : l’utilisateur repère les défis en cours et l’enregistrement dès l’accueil ; les actions de gestion d’un groupe sont accessibles sans surcharger sa partie supérieure. Les droits des participants et administrateurs sont conservés.

#### Étape 3 — Boutons et icônes (priorité visuelle forte)

- [x] Partager quatre variantes de boutons avec dimensions, arrondis, typographie et espacements centralisés.
- [x] Donner la priorité à l’action principale et utiliser des commandes d’au moins 48 × 48 unités, extensibles avec la taille du texte.
- [x] Uniformiser les états appuyé, chargement et désactivé, les libellés accessibles et le verrou des actions asynchrones.
- [x] Utiliser Ionicons pour la navigation et la gestion, et conserver les illustrations des activités et des récompenses.
- [x] Appliquer le composant aux formulaires, à la saisie d’activité, à l’import, au profil et au compte.

Choix retenu : des boutons bleus pleins pour les actions principales et des boutons de contour ou de texte pour les autres. Une variante à revoir serait d’utiliser des boutons plus arrondis dans les parcours d’enregistrement. Le test du composant vérifie les libellés accessibles, le chargement et le blocage d’un second appui.

Critère de fin : les mêmes actions utilisent les mêmes styles dans toute l’application ; les commandes restent lisibles et faciles à toucher sur petit écran et avec une taille de texte agrandie.

#### Étape 4 — Typographie, cartes et profil

- [x] Partager une échelle typographique pour les titres, libellés, détails et chiffres clés. Agrandir les détails utiles des cartes et réduire les titres de section en capitales.
- [x] Harmoniser les marges, espacements, surfaces et arrondis sur les écrans principaux et les cartes de progression.
- [x] Afficher un objectif, une barre de progression contrastée, un pourcentage ou un état textuel et, lorsque pertinent, le temps restant.
- [x] Conserver la montagne au centre du détail de l’événement. Placer l’action météo sous la carte pour libérer de l’espace sur l’illustration.
- [x] Présenter les chiffres clés et un aperçu des médailles dans le profil. Ajouter des accès distincts à la collection, aux statistiques détaillées et à l’historique complet.

Choix retenu pour l’aperçu : les deux médailles obtenues de plus haut niveau. Les données actuelles ne contiennent pas de date d’obtention par médaille. Un tri par date reste possible si ces dates sont enregistrées, ou si une règle de reconstruction à partir de l’historique est définie. Les tests couvrent le classement des médailles de l’aperçu et le maintien de la collection complète.

Recette sur appareil à compléter : vérifier les contrastes avec les illustrations claires et sombres, les noms longs, les grands textes et le défilement des listes du challenge et du profil.

Critère de fin : titres, progression, détails et actions se distinguent au premier regard ; les noms longs, listes vides et contenus volumineux restent lisibles.

#### Étape 5 — Finitions et validation de la refonte

- [x] Ajouter les retours à l’appui, l’indication de réussite et la transition des barres de progression. Respecter le réglage de réduction des animations pour les barres, la montagne et les fenêtres de réussite et de médailles.
- [x] Adapter la hauteur de la barre d’onglets et la largeur des choix d’activité à la taille du texte. Permettre le défilement des formulaires lorsque le clavier est ouvert et réserver de l’espace pour la zone sûre.
- [ ] Vérifier sur Android et iOS les petits écrans, les grandes tailles de texte, les zones de sécurité, le clavier et les libellés des commandes avec lecteur d’écran.
- [ ] Réaliser les parcours complets : créer/rejoindre un groupe, accepter une invitation, ouvrir un événement et un challenge, enregistrer une activité, retrouver sa progression, discuter et consulter un profil.
- [ ] Vérifier chargement, absence de données, erreur réseau, reprise d’activité, GPS et import Android après la réorganisation, ainsi que l’absence d’import Android sur iOS.
- [x] Vérifier le lint, les tests locaux et Firebase, et les exports Android et iOS. Ajouter un test qui vérifie la prise en compte d’un changement de préférence de réduction des animations.

Validation du 9 décembre 2026 : lint sans avertissement, 66 tests locaux, 20 tests Auth/Firestore sur émulateur et exports Android et iOS réussis.

**À valider sur téléphone.** Aucun appareil Android n’est connecté à ADB et aucun simulateur iOS n’est disponible dans cet environnement Windows. Les exports vérifient l’assemblage de l’application. Les trois cases ci-dessus couvrent les vérifications d’interface et d’intégrations natives qui restent à faire sur un appareil, notamment les liens à froid, le retour pendant le GPS, Health Connect, le clavier et TalkBack ou VoiceOver.

Critère de fin du lot : navigation et composants cohérents sur tous les écrans, parcours essentiels validés sur appareil et aucune perte d’accès aux fonctionnalités existantes.

#### Retours du test de la 1.4.0

- [x] Réserver les activités récentes de l’accueil aux trois dernières séances hors pas, même lorsque celles-ci sont précédées de plusieurs pages de relevés. Les pas restent dans l’historique complet.
- [x] Remplacer les cumuls de l’écran « Statistiques détaillées » par des graphiques quotidiens pour les pas, la course et le vélo. Les vues couvrent 7, 30 ou 365 jours, journée en cours incluse. On peut consulter la valeur d’un jour et la moyenne des jours renseignés.
- [x] Distinguer une journée sans relevé de zéro. Si des pas manuels et un total Health Connect coexistent, afficher le plus grand des deux totaux pour éviter de les additionner. Les jours importés gardent leur date d’origine.
- [ ] Vérifier la lisibilité et la sélection d’un jour sur petit écran Android, surtout en vue annuelle.

Variantes à revoir selon l’usage : ajouter d’autres activités ou une synthèse hebdomadaire pour la vue annuelle. Le lint, les 68 tests locaux, les 21 tests Auth/Firestore sur émulateur et l’export Android passent.

### Lot 9 — Photos de profil et mentions dans le chat

- [x] Choisir, remplacer et retirer sa photo depuis son profil, avec un avatar par défaut.
- [x] Afficher la photo sur les profils, les listes d’amis et de membres, et dans la recherche. La photo suit l’UID et se met à jour quand le profil change.
- [x] Compresser l’image et limiter chaque objet à un JPEG de 256 Kio. Les clients connectés peuvent la lire et seul le propriétaire peut créer ou retirer ses photos. Le client nettoie l’ancienne photo après changement.
- [x] Sélectionner des membres avec `@` dans le chat. Les homonymes sont distingués et les anciens messages restent lisibles.
- [x] Valider dans les règles Firestore que les mentions ont des UID distincts et appartiennent au groupe. L’envoi push est traité au lot 12.

Choix retenu : sélection dans la photothèque avec recadrage. Ajouter une prise de photo directe reste possible.

**Photos mises en pause à partir de la 1.6.0**. L’application utilise les avatars du lot 14. Les règles et les références des anciennes photos sont conservées. Reprendre les photos demanderait de créer le bucket Storage et de publier ses règles.

Correctif du 10 décembre 2026. Le fichier JPEG est lu comme un Blob avant l’envoi à Firebase Storage. Cela évite l’erreur React Native lors du changement de photo. Le test sur émulateurs reproduit la restriction Android et vérifie l’envoi, l’affichage par un autre compte, le remplacement et le retrait. Le bucket de production reste à créer sur le plan Blaze avant la recette sur téléphone.

Le correctif `f37c80b` est publié sur le canal Android preview pour le runtime 1.5.0. Le manifeste Expo et le bundle téléchargé ont été vérifiés. [Mise à jour des photos de profil](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/4dcd2679-e40e-4009-8b95-07c31a0ab31a)

Recette prévue : changer puis retirer la photo avec deux comptes, vérifier les quatre surfaces d’affichage, mentionner un homonyme et vérifier la réception de la notification et l’ouverture de la discussion.

### Lot 10 — Historique des résultats et cumuls du groupe

L’historique existe déjà dans le menu du groupe. Il donne accès aux challenges d’une période terminée. Les cumuls sont actuellement accessibles depuis chaque événement.

- [x] Donner accès à l’historique depuis le groupe, avec les onglets **Récurrents** et **Ponctuels**. Présenter les périodes closes par événement et les charger par tranches.
- [x] Afficher les dates, les résultats et les classements en lecture seule, y compris les ex æquo. Lire l’objectif enregistré de la période dynamique et signaler son absence.
- [x] Lire les événements historiques de `groupements` et leurs contributions actuelles, y compris une contribution tardive déjà acceptée par les règles de saisie. Prévoir le lien de la notification de fin au lot 12.
- [x] Accéder aux « Stats cumulées » depuis le groupe et séparer les totaux par type et unité.
- [x] Dédupliquer les journaux liés à une même séance et au même auteur. Les journaux anciens sans identifiant commun comptent chacun comme une contribution. La lecture commence aux 60 dernières périodes par événement et permet d’inclure les précédentes.

Choix retenus : deux onglets dans l’historique et deux actions sur la page du groupe. Variantes : deux colonnes sur écran large, onglet dédié aux cumuls ou résultats figés à la clôture. Les valeurs sont reconstruites depuis les challenges conservés. Une suppression ou une modification rétrospective peut changer un résultat historique. Un instantané de clôture serait nécessaire pour le figer. Le test Firebase couvre la déduplication d’une séance entre deux challenges.

### Lot 11 — Paramètres de l’application et du compte

- [x] Accéder aux paramètres depuis le profil et retrouver l’association d’un e-mail et la déconnexion dans « Mon compte ».
- [x] Consulter et gérer les accès à la localisation, à la photothèque et à Health Connect. L’autorisation des notifications sur l’appareil est intégrée au lot 12.
- [x] Enregistrer des préférences privées par catégorie de notification. L’envoi les prend en compte au lot 12.
- [x] Confirmer la suppression d’un compte anonyme ou lié, avec authentification récente pour un compte lié. Le traitement serveur reprend en cas d’échec, retire les données privées et la photo, transfère les groupes avec des membres restants et remplace le nom du compte dans les résultats et messages partagés. Les identifiants historiques des documents de classement sont conservés pour garder les résultats cohérents.

**Déploiement de la suppression de compte en attente**. Firebase demande le plan Blaze pour déployer la fonction. Le test Auth/Firestore vérifie le transfert de propriété, la conservation du score et la suppression du profil et de son historique sur un compte jetable.

Recette prévue : vérifier les différents états d’autorisation, la déconnexion et la reconnexion, puis tester la suppression sur un compte jetable qui possède un groupe.

### Lot 12 — Notifications push et invitations

- [x] Enregistrer les appareils qui autorisent les notifications, vérifier les préférences avant l’envoi et retirer les appareils signalés injoignables par Expo. Les alertes restent consultables dans la boîte de notifications.
- [x] Calculer les rappels à **50 % du temps écoulé**, **avant la fin**, puis **à la clôture**, pour un événement ponctuel ou chaque période récurrente. La tâche serveur vérifie les échéances toutes les cinq minutes et ouvre les bons résultats. Les alertes sont dédupliquées par période et étape. Une réponse push ambiguë n’est pas rejouée pour éviter un doublon.
- [x] Notifier les membres mentionnés et ouvrir la discussion du groupe. L’envoi revérifie l’appartenance au groupe.
- [x] Présenter une demande d’amitié que le destinataire peut accepter ou refuser. L’acceptation crée les deux liens et conserve les listes historiques. Une demande reçue peut déclencher une notification.
- [x] Inviter un ami depuis le groupe ou depuis son profil, puis accepter ou ignorer l’invitation dans la boîte de notifications. Une invitation reçue peut déclencher une notification.
- [x] Ajouter une cloche dans la navigation principale pour retrouver demandes, invitations et alertes.
- [ ] Sur des builds signés Android et iOS, vérifier l’autorisation réelle, un push de chaque catégorie et le bon écran à froid et à chaud. Tester à deux comptes, notamment les préférences désactivées, une invitation déjà traitée et un membre qui a quitté le groupe.

Choix retenus : le dernier rappel part dans les 15 % de temps restant, avec un plafond de 24 heures. Les rappels échus ont une fenêtre de rattrapage de 15 minutes. Sur des périodes très courtes, la tâche peut ne voir que la dernière étape encore utile. Alternatives : seuil fixe, fréquence de planification plus fine ou délai réglable par événement. La cloche a été retenue pour les invitations. Un onglet permanent ou une messagerie entre amis restent des options.

**Déploiement des notifications serveur en attente**. Firebase demande le plan Blaze pour déployer les fonctions et les rappels planifiés. Le fichier Firebase Android et les identifiants FCM v1 sont configurés dans EAS. La recette iOS demande de configurer APNs et de disposer d’un build signé. Les émulateurs et le transport Expo simulé ont vérifié l’envoi, les préférences, la déduplication et le traitement des reçus.

Validation des lots 9 à 12 : lint, 70 tests locaux, 21 tests Firebase avec Auth, Firestore et Storage, 4 tests serveur et exports Android et iOS.

Tentative de déploiement du 9 décembre : les règles Firestore de `607c74e` sont actives sur `mobileproject-c534a` et correspondent au fichier du dépôt. Firebase refuse les fonctions en l’absence du plan Blaze et demande de créer le bucket avant de publier les règles Storage. Un compte de facturation doit être associé au projet. L’app Android a été enregistrée dans Firebase, son fichier de configuration ajouté à EAS Preview et la clé FCM v1 dédiée associée à CoPeak dans Expo. L’API FCM a validé les droits d’envoi avec la même identité de service, sans délivrer de message.

### Lot 13 — Indicateur de notifications, paramètres et notes de version

- [x] Afficher un compteur rouge sur la cloche. Il cumule les alertes, demandes d’amitié et invitations, en comptant chaque demande ou invitation une seule fois.
- [x] Effacer le compteur en ouvrant les notifications. Retenir la dernière consultation par compte sur l’appareil et faire réapparaître le compteur à la prochaine nouveauté.
- [x] Placer les paramètres à droite de la cloche sur les quatre onglets principaux et retirer le bouton du profil.
- [x] Afficher les notes de version depuis les paramètres et le bandeau de mise à jour. Consulter l’historique hors ligne et montrer les notes de la version proposée lorsque l’annonce les fournit.
- [ ] Vérifier sur téléphone le compteur avec deux comptes, le retour arrière, la reprise après une mise en arrière-plan et les deux accès aux notes.

Le compteur s’affiche jusqu’à 99, puis indique `99+`. Le lecteur d’écran annonce le total exact. La synchronisation de la dernière consultation entre appareils reste une option. Les notes livrées avec l’app sont dans `src/data/releaseNotes.json`. Expo embarque l’entrée de la version courante dans le manifeste de mise à jour. Les annonces d’un nouvel APK peuvent fournir une liste de textes dans le champ `notes` de `appReleases`.

Le lint, les 72 tests locaux, les 21 tests Firebase sur émulateur et l’export iOS passent. La mise à jour Android du commit `499de32` est publiée sur le canal preview pour le runtime 1.5.0. Le manifeste, les notes et le bundle téléchargé ont été vérifiés. Aucun téléphone n’était connecté pour la recette. [Mise à jour Expo](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/264286e6-1b56-4067-8015-e761ba08717e)

### Lot 14 — Avatars, membres et animations

- [x] Proposer deux avatars SVG, Homme et Femme, depuis le profil. Le choix Firestore suit le compte et s’affiche partout où l’avatar est utilisé. Le catalogue est dans `src/data/avatarPresets.js`. Les profils anciens et les identifiants inconnus affichent l’avatar neutre.
- [x] Ouvrir le profil au toucher d’un membre. Les administrateurs disposent d’un bouton de promotion ou de rétrogradation distinct, avec confirmation.
- [x] Ajouter des dégradés discrets aux fonds, aux boutons principaux et secondaires et aux panneaux.
- [x] Animer l’ouverture de l’app, les transitions d’écran et les panneaux en tenant compte du réglage système de réduction des animations.
- [ ] Vérifier le rendu et les transitions sur un téléphone, y compris les grands caractères et la réduction des animations.

Les modules SVG et de dégradés demandent le build natif 1.6.0. Les règles Firestore existantes permettent à chaque utilisateur de modifier son propre avatar. Le test vérifie la lecture par un autre compte, le changement de portrait, le retour à l’avatar neutre et la protection des écritures. Variantes à revoir plus tard. Étendre le catalogue, réactiver les photos ou proposer un autre style de transition.

Le lint, les 75 tests locaux et les 21 tests Firebase sur émulateur passent. Les deux nouveaux modules correspondent aux versions d’Expo SDK 57. La vérification Expo signale encore les mêmes mises à jour de dépendances SDK que sur la 1.5.0.

Les exports Android et iOS passent. L’APK Android preview 1.6.0 du commit `9778925` porte le code Android 8 et la même signature que la 1.5.0. Les modules natifs SVG et de dégradés, la configuration Firebase et le téléchargement public ont été vérifiés. L’annonce `appReleases/preview_android` affiche le lien et les notes de version. Expo indique une expiration le 24 décembre 2026 à 14 h 32, heure de Paris. Aucun téléphone n’était connecté pour la recette. [Build Android 1.6.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/af2b6822-6931-44f8-a54d-105e8ed0c6a1) · [Télécharger l’APK](https://expo.dev/artifacts/eas/03yX5Z9-P4_ZQrMKhbsoToc66M1ffAoibqQhNmdlE9o.apk)

### Lot 15 — Autorisation des notifications et discussion

- [x] Proposer une seule fois les notifications sur l’accueil d’une installation éligible. « Activer » ouvre la demande système. « Plus tard » laisse le réglage disponible dans les paramètres.
- [x] Gérer le clavier au niveau de la page du groupe pendant la discussion. La zone de saisie accepte plusieurs lignes et reste accessible pendant la sélection d’une mention.
- [x] Placer l’avatar et le nom de l’auteur à côté de chaque message. Pour les anciens messages, le nom enregistré reste disponible lorsque le membre a quitté le groupe.
- [x] Présenter les portraits du sélecteur d’avatars seuls. Les lecteurs d’écran annoncent « Avatar 1 » et « Avatar 2 ».
- [x] Appliquer un léger dégradé aux cartes navigables des défis en cours, des événements et des groupes.
- [ ] Vérifier sur appareils physiques l’autorisation système, la saisie avec le clavier ouvert et les cartes en grands caractères.

La boîte de dialogue est mémorisée par installation, comme l’autorisation système. Le 11 décembre 2026, la facturation Firebase est toujours désactivée et les fonctions d’envoi des push du lot 12 restent à déployer. Le build Android 1.6.1 utilise le redimensionnement de la fenêtre lors de l’ouverture du clavier.

Le lint, les 77 tests locaux, les 21 tests Firebase sur émulateur et les exports Android et iOS passent.

L’APK Android preview 1.6.1 du commit `cadf461` porte le code Android 9 et la même signature que la 1.6.0. Le mode de redimensionnement de la fenêtre, l’autorisation des notifications et le téléchargement public ont été vérifiés. L’annonce `appReleases/preview_android` contient le lien et les notes de version. Expo indique une expiration le 25 décembre 2026 à 15 h 03, heure de Paris. Aucun téléphone n’était connecté pour la recette. [Build Android 1.6.1](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/7c6bbb7c-7ed5-47be-9d95-fff6bab8b606) · [Télécharger l’APK](https://expo.dev/artifacts/eas/rMnpxcO3VS9cRziU0TyEhBj8stufkMcdbDSt5aSCfyU.apk)

### Lot 16 — Discussion depuis les événements et nouveaux avatars

- [x] Ouvrir la discussion du groupe depuis la fiche d’un événement et depuis les résultats. Le bouton Retour ramène à l’événement ou aux résultats.
- [x] Ajouter six portraits SVG avec des coiffures, des couleurs de cheveux et des âges variés. Les deux portraits d’origine gardent leurs identifiants. Le panneau affiche une grille sans légendes visibles et le lecteur d’écran décrit chaque portrait.
- [ ] Vérifier le retour depuis la discussion et la sélection d’un portrait sur téléphone.

Le lint, les 78 tests locaux, les 21 tests Firebase sur émulateur et l’export iOS passent. La mise à jour Android du commit `5016b6e` est publiée sur le canal preview pour le runtime 1.6.1. Les notes et le bundle téléchargé ont été vérifiés. [Mise à jour Expo](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/63591565-3c2e-4bc4-ade2-93c579d6ceba)

## Validation et limites

### Distribution aux proches — 26 novembre 2026

- [x] Bandeau sur l’accueil pour télécharger une mise à jour Expo compatible, puis redémarrer après confirmation.
- [x] Message distinct pour une nouvelle version native, avec lien HTTPS séparé par canal et plateforme (`appReleases/preview_android`, `preview_ios`, etc.). Comparaison avec le runtime installé, sans inviter à désinstaller l’application et perdre le compte anonyme.
- [x] Règles locales : lecture d’une annonce par utilisateur connecté, écritures client interdites. Documentation de publication dans le README.
- [x] Déployer les règles des annonces et renseigner le lien EAS de l’APK 1.2.0 dans `appReleases/preview_android`. Le lien de téléchargement et le document actif ont été vérifiés.
- [ ] Renseigner un lien iPhone lorsqu’un build signé sera disponible.
- [x] Publier le bandeau Android sur le runtime preview 1.1.0, depuis `maintenance/preview-1.1.0`, pour annoncer l’APK 1.2.0.
- [ ] Recette sur build preview Android/iOS : téléchargement, redémarrage, hors ligne, annonce native et ouverture du lien.

Validation du 26 novembre : lint et 21 tests locaux réussis ; les tests de règles sur émulateur incluent les permissions des annonces. Aucune publication OTA ni déploiement des règles effectué.

- `npm test` : 20 tests de régression passent le 24 novembre 2026, dont 6 pour la reprise persistante (redémarrage simulé, stockage indisponible, nettoyage échoué, concurrence, isolation des comptes et conservation des tentatives périmées).
- `npm run lint` : passe sans avertissement après réinstallation des dépendances manquantes. Syntaxe des écrans et services également vérifiée avec Babel.
- Tests Auth/Firestore : les 11 scénarios d’activités et la suite de règles existante passent ensemble sur les émulateurs (12 tests), dont la limite de 100 challenges / 8 groupes.
- Aucun déploiement Firebase, build EAS, publication OTA ou test sur téléphone effectué pendant cette revue.

Recette avant distribution : créer et rejoindre un groupe, saisir une activité, vérifier profil et classement, échanger plus de 200 messages, tester les permissions Health Connect, puis vérifier sur iOS le parcours de base et l’absence du bouton d’import Android.

### Déploiements et recette restante — 5 décembre 2026

Le runtime Android preview 1.2.0 reçoit le correctif des distances Health Connect, les invitations directes, le classement de fin de période et les badges et séries du profil. Le runtime Android preview 1.1.0 reçoit le bandeau qui annonce le nouvel APK. Les deux manifestes Expo ont été vérifiés. [Mise à jour 1.2.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/17bc6ba7-95e9-4843-bbf6-7b9d510dd8ff) · [Bandeau 1.1.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/67758f72-0da2-47c6-8d6b-fb7b0d95b9c0)

Le lint, 44 tests locaux, 18 tests Auth/Firestore sur émulateur et les exports Android et iOS ont réussi. L’audit npm des dépendances de production ne signale plus d’alerte critique après la mise à jour des dépendances indirectes. Les alertes hautes et modérées restent à traiter.

- [ ] Sur Android 1.2.0, télécharger et appliquer la mise à jour, puis comparer la distance d’une course qui posait problème à celle affichée par l’application de la montre. Vérifier la saisie manuelle si la source ne transmet aucune distance.
- [ ] Avec deux comptes, envoyer puis accepter une invitation directe, vérifier le résultat d’un challenge terminé et récupérer un profil lié par e-mail sur un autre téléphone.
- [ ] Vérifier le GPS écran verrouillé et la reprise d’une activité après une coupure réseau. Tester le bandeau de mise à niveau sur un APK 1.1.0 encore installé.
- [ ] Confirmer que les anciens testeurs ont migré avant d’activer les groupes privés. Les fonctions de nettoyage restent liées à la décision sur Blaze et les essais iPhone à un build signé.

### Enregistrement automatique et pas — 5 décembre 2026

- [x] Élargir le catalogue des activités et regrouper les choix par catégorie. Health Connect utilise la distance pour les sports en kilomètres et la durée pour les sports chronométrés.
- [x] Enregistrer dès l’arrêt du GPS et attribuer les activités aux challenges compatibles par type, unité et période de réalisation. Une saisie dans un challenge personnalisé reste liée à ce challenge. La copie locale permet de reprendre après une coupure.
- [x] Avec l’accord de l’utilisateur, synchroniser les nouvelles séances Health Connect à l’ouverture. Une séance déjà importée ou déjà capturée par le GPS intégré ne contribue pas une seconde fois. L’accueil montre la dernière activité enregistrée avec ses informations et ses challenges.
- [x] Afficher les pas du jour et permettre la saisie manuelle. Après activation de la synchronisation des pas, un seul total agrégé par journée terminée est enregistré à l’ouverture suivante. Il est attribué à la période qui contient la fin de la journée. L’autorisation Android `READ_STEPS` nécessite l’APK 1.3.0.
- [ ] Valider sur téléphone l’arrêt GPS, le récapitulatif au retour à l’accueil, l’import d’une séance chronométrée et la synchronisation des pas après changement de jour.

La mise à jour Android preview 1.2.0 livre le catalogue, l’enregistrement automatique et le récapitulatif. L’APK preview 1.3.0 porte le code de version Android 2 et son manifeste contient `READ_STEPS`. Les 51 tests locaux, les 20 tests Firebase sur émulateur, le lint et les exports Android et iOS passent. [Mise à jour 1.2.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/421e2d73-bbbd-4902-8c3f-dda2b19661c3) · [Build Android 1.3.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/92c96152-d5de-46d1-b39f-eae8c425d036)

### Installation Android 1.3.1 — 5 décembre 2026

L’APK preview 1.3.1 contient la nouvelle icône et porte le code de version Android 3. Son identifiant et sa signature correspondent aux APK 1.2.0 et 1.3.0. Le document Firestore `appReleases/preview_android` pointe vers le téléchargement vérifié. [Build Android 1.3.1](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/2c94420d-b469-48b3-ae81-0a06867e7447)

Le bandeau « Installation requise » a été publié pour les runtimes Android preview 1.2.0 et 1.3.0 à partir de `9164d47` et `9b6e3a6`, avec le composant de `27af9c5`. Les deux manifestes Expo sont vérifiés. Le bandeau indique d’installer par-dessus l’app actuelle, puis d’appuyer sur « Ouvrir ». [Bandeau 1.2.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/073bc4e6-d52b-4c36-82a3-027b6e8be23f) · [Bandeau 1.3.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/updates/0eb3b5ae-5445-498d-9c77-5dcb988111f2)

### Ascent 1.3.2 — 5 décembre 2026

Le nom Ascent évoque l’ascension vers un sommet commun. L’APK Android preview 1.3.2 affiche « Ascent » sous l’icône et dans l’application. Le manifeste et la signature ont été vérifiés. Firestore annonce cet APK aux anciennes versions preview compatibles avec le bandeau. [Build Android 1.3.2](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/6da46eac-02ec-48bb-94c5-1cf583c71cfe)

### CoPeak 1.3.3 — 5 décembre 2026

CoPeak affiche le slogan « together we rise » à l’écran de bienvenue. La page d’un événement affiche une montagne pour la progression globale et le temps restant en haut de la carte. Chaque objectif pèse autant dans la moyenne. Le marqueur atteint le sommet quand tous les objectifs sont atteints et repart du pied de la montagne à la période suivante.

Les 53 tests locaux, les 20 tests Firebase sur émulateur et les exports Android et iOS passent. L’APK Android preview 1.3.3 porte le code de version 5 et la signature des versions précédentes. Firestore annonce l’APK aux anciennes versions preview. [Build Android 1.3.3](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/2e90d84a-3ca8-4b51-a499-dd540918f21e)

### CoPeak 1.4.0 — 9 décembre 2026

L’APK Android preview du commit `b04459c` contient la refonte du lot 8. Le contrôle de l’APK confirme la version et le runtime 1.4.0, le code Android 6, les permissions Health Connect et la même signature et le même identifiant que la 1.3.3. Le lint et les 66 tests locaux passent sur ce commit. Ouvrir le lien sur Android et installer l’APK par-dessus CoPeak pour conserver le compte et les données de l’app. [Build Android 1.4.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/4d8f1a75-476e-4fbb-8f96-f366624e82ec)

Le 9 décembre, l’annonce `appReleases/preview_android` dans Firestore est passée de la 1.3.3 à la 1.4.0. La relecture confirme la nouvelle version et le lien de téléchargement de l’APK. Les installations preview Android qui disposent du bandeau peuvent proposer la mise à niveau sur l’accueil.

### CoPeak 1.5.0 — 9 décembre 2026

L’APK Android preview du commit `607c74e` contient les lots 9 à 12. Il a le même identifiant et la même signature que la version 1.4.0. Le contrôle confirme le code Android 7, le runtime 1.5.0, le canal preview, la configuration Firebase Android et les permissions des notifications et de lecture des pas. Le lint, les 70 tests locaux, les 21 tests Auth, Firestore et Storage et les 6 tests serveur sur émulateur passent. [Build Android 1.5.0](https://expo.dev/accounts/yann-kerveadou/projects/challenge-app/builds/69e511b9-e361-42f4-9a87-5135cff9e709)

L’annonce Firestore `appReleases/preview_android` a été publiée et relue. Elle pointe vers l’APK signé 1.5.0 pour le bandeau d’installation sur l’accueil. Installer l’APK par-dessus CoPeak pour garder le compte et les données de l’app. Expo indique une expiration le 23 décembre 2026 à 16 h 43, heure de Paris. Aucun téléphone n’était connecté pour la recette. [Télécharger l’APK 1.5.0](https://expo.dev/artifacts/eas/zI_ZoARCeDxIllovdWgcl0VnzVlG2R47ecE_b3HdcI0.apk)

Les règles Firestore sont actives. Les photos de profil attendent la création du bucket Storage et la publication de ses règles. Les notifications push, les rappels et la suppression de compte attendent le déploiement des fonctions sur le plan Blaze.
