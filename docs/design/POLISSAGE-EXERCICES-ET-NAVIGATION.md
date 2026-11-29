# Exercices, accueil, navigation et apparence — corrections des captures

## Livré

- **Écrire** : titre neutre « Rappel par écriture », plus de référence dans l’en-tête ni de bouton Comparer. En multi-versets, navigation par position, sans vrai numéro ni référence offerts en indice. Le texte original reste absent avant vérification.
- **Cartes** : composant partagé par l’atelier et les flashcards libres. Deux faces montées sur un rotor `preserve-3d`, perspective, `rotateY(180deg)`, faces arrière masquées. Transition 380 ms, supprimée en mouvement réduit. La face cachée est exclue de l’arbre d’accessibilité ; aucune face n’a de commande focalisable. La notation reste bloquée avant dévoilement et conserve ses garanties de sauvegarde.
- **Révéler** : niveaux Mot par mot / Par groupe / Verset entier. Une pression révèle une unité choisie. Tout changement de niveau remet la progression et la recommandation à zéro. Ordre, espaces, ponctuation et sélection exacte conservés.
- **Accueil** : la grande surface inversée texte/fond, blanche en sombre, devient une composition éditoriale transparente. Calendrier et surfaces secondaires plus sobres ; le jour courant utilise une teinte du thème au lieu d’un aplat blanc.
- **Sidebar** : panneau pleine hauteur, légèrement teinté par le thème, sans capsule flottante ni ombre décorative. Actif souligné par couleur et état accessible ; boutons 48 px. Icône de repli/dépliage visible en tête, reliée à la navigation. Commande disponible aussi sur tablette ; état et largeur synchronisés via le store et `--rail`. Les destinations et préférences de visibilité restent inchangées.
- **Réglages** : symbole de curseurs Solar pour les réglages généraux (rail, menu mobile, ligne « Tous les réglages »). Palette dédiée à Apparence : deux destinations, deux signes distincts, pas d’icônes superposées.
- **Apparence** : atelier de lecture à deux colonnes sur grand écran, spécimen autonome, mode compact, onglets sobres, recherche de palettes, sélection courte extensible aux 39 thèmes. Le thème choisi reste dans la sélection courte. Aucune fausse miniature Accueil, ni double sélecteur Clair/Sombre ou bouton Appliquer. « Matière » remplace le jargon Glass dans la navigation.
- **Force et courage** : références publiques complètes, « 3 versets » interpolé. Les alias stockés (`php`) restent compatibles avec les données ; ils deviennent `Philippiens` à l’écran et `phil` pour la recherche du texte. Seuls les versets de la sélection visible sont lus, pas le corpus complet. Le détail de verset accepte aussi ces alias.

## Preuves

- Suite design + quatre suites Bible ciblées + parité i18n : **109 fichiers / 789 tests réussis** (`/tmp/vf-batch-final3-tests.log`). Les avertissements attendus de React Router et de tests existants ne sont pas une certification de tout le dépôt.
- TypeScript et ESLint ciblé réussis. Build mock reconstruit et servi dans le nouvel aperçu **VersyFlow — interface actualisée**, port 3002, écoute `0.0.0.0`.
- Chromium, largeurs **390 / 893 / 1440 px**, mode sombre : référence absente en Écrire ; matrice 3D intermédiaire puis rotation finale constatées ; changement de granularité et remise à zéro ; accueil sans carte blanche ; sidebar repliable/dépliable à 893 et 1440 px, bouton contenu dans le rail de 72 px, retour à 236 px ; recherche de thème effective ; absence de l’ancien bouton Appliquer ; références complètes et texte Philippiens chargé. Aucun débordement horizontal constaté sur Apparence, aucune erreur JavaScript.
- Même parcours en clair avec **mouvement réduit** : mêmes comportements ; durée de transition de carte mesurée à `0s`.
- Tests de traduction utilisant le vrai chargement i18next : le nouveau namespace est effectivement enregistré et les textes ne ressortent pas sous forme de clés techniques.

## Captures

Dans `validation/` : `accueil-sidebar-editorial.png`, `ecriture-sans-reference.png`, `carte-rotation-3d.png`, `revelation-niveaux.png`, `apparence-atelier-lecture.png`, `concept-references-completes.png`.

Une image statique ne prouve pas l’animation : celle-ci a été contrôlée via la matrice calculée du rotor dans le navigateur, pas déduite de la capture.

## Limites

Les captures utilisateur correspondaient encore à l’ancienne présentation. Le nouveau point d’aperçu montre le build vérifié ; aucun déploiement distant n’a été effectué et aucune mise à jour d’un site externe n’est revendiquée. FR/EN et les parcours décrits sont validés ; pas de certification universelle des 45 langues, plateformes natives, lecteurs d’écran ou contrastes de tous les presets.
