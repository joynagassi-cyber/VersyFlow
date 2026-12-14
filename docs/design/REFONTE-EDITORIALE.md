# VersyFlow — refonte spirituelle et éditoriale

Date : 25 novembre 2026 · Statut : proposition, non validée visuellement.

## 1. Le contrat

**Une bibliothèque vivante pour lire, garder et retrouver la Parole. Pas un tableau de performance spirituelle.**

Le Playbook fixe la qualité d'usage ; il ne dicte pas une esthétique spirituelle. Les choix éditoriaux ci-dessous sont une proposition de direction artistique, pas des prescriptions attribuées au livre.

Sources fournies : _UX/UI Playbook FR_, 182 pages, notamment sections 04 (charge cognitive, p. 15), 06 (hiérarchie, p. 18), 07 (états, p. 20), 13 (mobile, p. 34), 21–28 (typographie, couleur, grille, composants, imagerie, microcopie, p. 51–64), 30–32 (wireframes et tests, p. 69–71). _Kit bonus FR_, 26 pages : fiche 01 (audit, p. 2), 04 (handoff, p. 8), 08–12 (agent et limites). Extraction du livre principal partiellement altérée par l'encodage des polices : ne pas considérer ce document comme une transcription intégrale.

## 2. Diagnostic : ce qui est établi, ce qui ne l'est pas

| Statut                | Preuve                                                                                             | Conséquence                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Vérifié dans le code  | `app/(tabs)/index.tsx` : huit `quickActions`, trois compteurs, série avec flamme                   | Beaucoup de portes d'entrée secondaires ; les réduire avant d'ajouter du décor.                                 |
| Vérifié dans le code  | `app/(tabs)/progress.tsx` : série, tendance, maîtrise en %, temps moyen et tableau statistique     | Le contenu lui-même parle performance ; changer seulement la police ne suffit pas.                              |
| Vérifié dans le dépôt | `docs/design/PLAYBOOK-SCREENS.md` affiche 100/100 pour 85 écrans et précise ses limites statiques  | Ce score n'est pas une validation du rendu, du parcours ou de la marque.                                        |
| Vérifié par commande  | `node scripts/audit-playbook.mjs` : 46 PASS, 7 PARTIAL, 1 FAIL, 23 UNVERIFIABLE ; système : 6 PASS | Le dépôt n'est pas intégralement validé. Ne pas reprendre des déclarations historiques comme preuves actuelles. |
| Estimé                | Accumulation de tuiles, chiffres et codes compétitifs = impression « fitness »                     | Hypothèse à confronter aux captures et à des utilisateurs.                                                      |
| Non fait              | Inspection dans un navigateur, captures comparatives, contraste calculé, tests clavier/zoom        | Aucun écran déclaré livré ou visuellement conforme ici.                                                         |

Les documents existants décrivent déjà sobriété et finition premium. On ne rajoute pas une couche de CSS globale ni un nouveau catalogue de thèmes : on vérifie leur effet réel et on simplifie la composition.

## 3. Direction artistique proposée

- **Premium = hiérarchie et soin**, pas dorures, flous et ombres partout.
- **Spirituel = place laissée au texte**, pas halos, croix décoratives ou culpabilisation.
- **Éditorial = rythme de lecture**, pas toutes les fonctions enfermées dans des cartes.
- Base claire papier et encre ; alternative sombre encre et texte doux. Garder les jetons et les thèmes accessibles existants. Aucune nouvelle couleur en dur.
- Une serif de lecture et de titrage + une sans-serif fonctionnelle maximum par thème. Réutiliser les fontes locales du projet ; pas de nouvelle dépendance.
- Une seule action pleine dominante ; actions secondaires en liens ou boutons discrets. Les actions nécessaires d'une session restent toutes accessibles.
- Espacements sur une grille de 4/8 ; sections séparées par du blanc et des filets. Réserver les cartes aux vrais objets ou regroupements.
- Lecture : cible de 60–70 caractères par ligne, plafond 75 ; corps jamais réduit pour faire entrer plus de contenu. Tester à 200 %.
- Images facultatives, locales, cohérentes ; aucun texte indispensable posé sur un fond non contrôlé. Ne pas imposer une photo à chaque écran.
- Icônes Solar via les composants existants, discrètes et fonctionnelles. Pas de flammes ou trophées comme signature permanente.
- Conserver les statistiques et fonctions collectives : les rendre secondaires, ne pas supprimer leur logique métier au nom du style.

## 4. Navigation proposée — à valider avant changement de routes

Conserver la coquille responsive et les routes existantes. Proposition de lecture de la navigation : **Aujourd'hui · Bible · Mes versets · Cheminement** ; réglages et profil dans les accès utilitaires existants. C'est une hypothèse d'architecture d'information, pas une migration déjà faite. Cartographier d'abord Explorer, collections et mémoire pour éviter deux destinations concurrentes.

Sur mobile : quatre destinations si cette hypothèse est retenue. Sur bureau : mêmes destinations dans le rail ; aucune deuxième application inventée. Ne pas cacher une action fréquente uniquement pour obtenir un écran vide.

## 5. Premier écran pilote : Aujourd'hui

Fichier : `app/(tabs)/index.tsx`. Objectif : permettre de reprendre son rendez-vous avec la Parole.

### Composition cible

1. Date discrète, salut personnel court ; un seul h1.
2. Bloc éditorial principal : rubrique « Aujourd'hui », référence, texte biblique exact, traduction identifiée.
3. Action principale contextuelle : **Reprendre ma révision** si une révision est due ; sinon **Choisir un passage**. Le verset du jour conserve un lien secondaire « Lire ce passage ».
4. Une courte liste « Mes derniers passages », maximum trois entrées avec références et extraits.
5. Une ligne de cheminement facultative ; pas de grille de statistiques ni de flamme en tête de page.

Les huit raccourcis ne disparaissent pas sans remplacement : Bible via navigation ; révisions via CTA/file ; progression via cheminement ; famille via son accès existant ; traductions via réglages ; notes via la bibliothèque/mémoire. Vérifier la trouvabilité avant retrait.

### Contrat d'interaction et d'état

- Sans mémorisation : invitation brève + « Choisir un passage ». Pas de série à zéro comme premier message.
- Chargement : squelette de cette composition, pas de faux compteurs ni de zéro temporaire.
- Erreur de lecture locale : expliquer l'indisponibilité, garder le passage disponible si indépendant, offrir « Réessayer » ; distinguer erreur et collection vide.
- Contenu présent : CTA lié à la vraie file et au profil courant. Aucun chiffre fictif.
- Succès : retour calme après session, sans confettis. Limite éventuelle documentée séparément ; ne pas inventer une limite produit.
- « Mémoriser ce verset » doit transmettre le passage affiché : tester ce contrat avant de conserver ce libellé. L'accueil actuel navigue vers `/memorization/session` sans passage explicite.
- Ordre clavier identique à l'ordre visuel ; images décoratives masquées ; focus après navigation ; aucun texte utile dépendant d'une image.

### Responsive et validation

Mobile : colonne unique, marges proposées 24 px (16 si très étroit), CTA non masqué par les onglets. Bureau : lecture centrée, largeur de texte limitée ; espace latéral utilisé pour respirer, pas rempli de widgets. Valeurs à traduire avec les jetons existants.

Tester 360, 390, 768 et 1440 px, zoom 200 %, thème clair/sombre, nom de 40 caractères, verset long et langue RTL. Revue en niveaux de gris : le passage puis l'action doivent dominer, pas les compteurs.

## 6. Plan de refonte par famille

Chaque ligne est une **intention à spécifier et tester**, pas un diagnostic individuel de tous les fichiers.

| Lot / famille                                       | Objectif et action principale                               | Composition et garde-fou                                                                                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 · Coquilles                                      | Se repérer ; ouvrir une destination                         | Une navigation active, pas de dock concurrent saturé. Garder focus, zones sûres et retour.                                                                      |
| P1 · Accueil                                        | Reprendre ; CTA contextuel                                  | Voir fiche pilote.                                                                                                                                              |
| P1 · Bible / recherche / explorer                   | Trouver et lire ; ouvrir un passage                         | Index livres/chapitres lisible, recherche visible, texte au centre. Outils secondaires à la sélection.                                                          |
| P1 · Mémorisation / mémoire                         | Retenir un passage ; commencer/continuer                    | Référence, passage, un exercice à la fois. Aucun chronomètre décoratif. Conserver réponses et sortie de session.                                                |
| P1 · Révision                                       | Retrouver sans pression ; reprendre                         | File en liste, séance concentrée ; autoévaluation explicite. Bilan descriptif sans podium.                                                                      |
| P2 · Collections / notes / sémantique               | Organiser du sens ; ouvrir/créer selon contexte             | Bibliothèque et carnets, pas nuage de widgets. Graphe en vue complémentaire avec alternative liste.                                                             |
| P2 · Progression / maîtrise / statistiques / succès | Comprendre son chemin ; consulter un passage ou une période | Récit factuel, période et source ; chiffres détaillés en second niveau. Pas de jugement sur la foi à partir d'un score.                                         |
| P2 · Famille                                        | Lire ensemble ; reprendre/rejoindre/créer selon état        | Membres et passages partagés avant les points. Classements et défis conservés mais secondaires et explicitement ludiques. Aucun résultat « spirituel » calculé. |
| P3 · Onboarding                                     | Atteindre un premier passage ; continuer                    | Promesse concrète, un choix par étape. Pas de cours sur FSRS obligatoire ni consentement précoché.                                                              |
| P3 · Profils / accès                                | Choisir son espace ; sélectionner/créer                     | Formulaires sobres, labels visibles. Ne jamais promettre un compte cloud dans une application locale.                                                           |
| P3 · Réglages                                       | Régler une préférence ; enregistrer si nécessaire           | Listes groupées, aperçu réel des thèmes ; actions destructrices isolées. Expliquer sauvegarde et portée locale.                                                 |
| P3 · Notifications / erreurs / lancement            | Comprendre et continuer                                     | Messages brefs, action utile, aucun cul-de-sac ni promesse non implémentée.                                                                                     |

## 7. Fiche obligatoire pour chaque écran avant développement

Reprendre la fiche 04 du bonus, avec :

1. Fichier, route réelle (relevée dans le routeur), famille, objectif utilisateur et contexte.
2. Entrée, sortie, action primaire, actions secondaires et données nécessaires.
3. Ordre des blocs mobile/bureau ; ce qu'on retire et où cela reste accessible.
4. Tokens et composants existants ; aucune variante locale sans nécessité documentée.
5. États : vide, chargement, rempli, erreur, succès ; limite si applicable. Les états de bouton sont un contrat distinct.
6. Microcopie réelle et clés i18n ; référence biblique et traduction exactes.
7. Clavier, lecteur d'écran, focus, contraste mesuré, cibles tactiles, zoom, RTL.
8. Preuves : captures datées, commandes, tests, défauts restants et verdict vérifié/estimé/non fait.

Ne pas confondre le vocabulaire historique du dépôt (qui mentionne « limite » dans ses cinq états) avec la fiche bonus (qui liste « rempli »). Couvrir les deux lorsque pertinents, pas seulement renommer une case.

## 8. Ordre de livraison et garde-fous

1. Valider le pilote Aujourd'hui et la direction artistique sur contenu réel.
2. Construire Bible → mémorisation → révision → bilan comme un parcours continu.
3. Étendre les composants validés aux lots P2/P3 ; pas de remplacement global à l'aveugle.
4. À chaque lot : typecheck, lint ciblé, tests existants concernés, audit Playbook, puis vérification navigateur. Un script ne remplace pas la revue visuelle.
5. Pour chaque écran : tester compris en cinq secondes, action trouvable, retour sans perte, lecture longue et états dégradés. Avec quelques utilisateurs, chercher les incompréhensions ; ne pas inventer un taux de réussite statistique.

**Livré dans cette passe :** diagnostic statique initial, direction proposée, fiche pilote et inventaire de suivi. **Non livré :** nouvelle UI, maquettes validées, audit visuel complet, conformité accessibilité garantie.

## 9. Inventaire de suivi

Fichiers de pages relevés sous `app/`, hors layouts et outils de développement. Ceci n'est pas une liste garantie des routes accessibles : vérifier le routeur lors de chaque lot. Chaque page démarre à **non fait** pour la refonte et sa validation visuelle.

| Fichier                                   | Famille               | Refonte / preuve visuelle                                        |
| ----------------------------------------- | --------------------- | ---------------------------------------------------------------- |
| `app/(tabs)/auth/index.tsx`               | Accès                 | Non fait                                                         |
| `app/(tabs)/auth/login.tsx`               | Accès                 | Non fait                                                         |
| `app/(tabs)/auth/signup.tsx`              | Accès                 | Non fait                                                         |
| `app/(tabs)/explore.tsx`                  | Navigation principale | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/(tabs)/index.tsx`                    | Navigation principale | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/(tabs)/progress.tsx`                 | Navigation principale | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/(tabs)/settings.tsx`                 | Navigation principale | Non fait                                                         |
| `app/+not-found.tsx`                      | +not-found.tsx        | Non fait                                                         |
| `app/achievements/index.tsx`              | achievements          | Non fait                                                         |
| `app/analytics/dashboard.tsx`             | analytics             | Non fait                                                         |
| `app/bible/explorer.tsx`                  | bible                 | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/collections/index.tsx`               | collections           | Non fait                                                         |
| `app/comparison/result.tsx`               | comparison            | Non fait                                                         |
| `app/comparison/translation.tsx`          | comparison            | Non fait                                                         |
| `app/family/activity.tsx`                 | family                | Non fait                                                         |
| `app/family/challenges/detail.tsx`        | family                | Non fait                                                         |
| `app/family/challenges/index.tsx`         | family                | Non fait                                                         |
| `app/family/challenges/new.tsx`           | family                | Non fait                                                         |
| `app/family/challenges/results.tsx`       | family                | Non fait                                                         |
| `app/family/create.tsx`                   | family                | Non fait                                                         |
| `app/family/home.tsx`                     | family                | Non fait                                                         |
| `app/family/invite.tsx`                   | family                | Non fait                                                         |
| `app/family/join.tsx`                     | family                | Non fait                                                         |
| `app/family/leaderboard.tsx`              | family                | Non fait                                                         |
| `app/family/member.tsx`                   | family                | Non fait                                                         |
| `app/family/members.tsx`                  | family                | Non fait                                                         |
| `app/family/points.tsx`                   | family                | Non fait                                                         |
| `app/family/presentation.tsx`             | family                | Non fait                                                         |
| `app/family/profile.tsx`                  | family                | Non fait                                                         |
| `app/family/session/live.tsx`             | family                | Non fait                                                         |
| `app/family/session/prepare.tsx`          | family                | Non fait                                                         |
| `app/family/session/summary.tsx`          | family                | Non fait                                                         |
| `app/family/settings.tsx`                 | family                | Non fait                                                         |
| `app/family/sync.tsx`                     | family                | Non fait                                                         |
| `app/mastery/index.tsx`                   | mastery               | Non fait                                                         |
| `app/memorization/confirm.tsx`            | memorization          | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/memorization/flashcard.tsx`          | memorization          | Non fait                                                         |
| `app/memorization/session.tsx`            | memorization          | Non fait                                                         |
| `app/memorization/start.tsx`              | memorization          | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/memorization/workspace.tsx`          | memorization          | Non fait                                                         |
| `app/memory/flashcard.tsx`                | memory                | Non fait                                                         |
| `app/memory/recall-writing.tsx`           | memory                | Non fait                                                         |
| `app/notes.tsx`                           | notes.tsx             | Non fait                                                         |
| `app/notifications.tsx`                   | notifications.tsx     | Non fait                                                         |
| `app/onboarding/fsrs-introduction.tsx`    | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/journey.tsx`              | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/language-select.tsx`      | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/reminder-config.tsx`      | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/session-config.tsx`       | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/translation-select.tsx`   | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/onboarding/welcome.tsx`              | onboarding            | Code modifié — lot onboarding ; visuel non vérifié               |
| `app/profile/create.tsx`                  | profile               | Non fait                                                         |
| `app/profile/index.tsx`                   | profile               | Non fait                                                         |
| `app/profile/select.tsx`                  | profile               | Non fait                                                         |
| `app/review/History.tsx`                  | review                | Non fait                                                         |
| `app/review/calendar.tsx`                 | review                | Non fait                                                         |
| `app/review/queue.tsx`                    | review                | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/review/session.tsx`                  | review                | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/review/summary.tsx`                  | review                | Code modifié — voir APPLICATION-PLAYBOOK.md ; visuel non vérifié |
| `app/search/index.tsx`                    | search                | Non fait                                                         |
| `app/semantic/attach.tsx`                 | semantic              | Non fait                                                         |
| `app/semantic/community.tsx`              | semantic              | Non fait                                                         |
| `app/semantic/concept.tsx`                | semantic              | Non fait                                                         |
| `app/semantic/data.tsx`                   | semantic              | Non fait                                                         |
| `app/semantic/index.tsx`                  | semantic              | Non fait                                                         |
| `app/semantic/node.tsx`                   | semantic              | Non fait                                                         |
| `app/semantic/review.tsx`                 | semantic              | Non fait                                                         |
| `app/semantic/suggestions.tsx`            | semantic              | Non fait                                                         |
| `app/semantic/tags/new.tsx`               | semantic              | Non fait                                                         |
| `app/semantic/tags.tsx`                   | semantic              | Non fait                                                         |
| `app/semantic/tree.tsx`                   | semantic              | Non fait                                                         |
| `app/semantic/verse.tsx`                  | semantic              | Non fait                                                         |
| `app/settings/about.tsx`                  | settings              | Non fait                                                         |
| `app/settings/appearance.tsx`             | settings              | Non fait                                                         |
| `app/settings/available-translations.tsx` | settings              | Non fait                                                         |
| `app/settings/backup.tsx`                 | settings              | Non fait                                                         |
| `app/settings/data.tsx`                   | settings              | Non fait                                                         |
| `app/settings/index.tsx`                  | settings              | Non fait                                                         |
| `app/settings/languages.tsx`              | settings              | Non fait                                                         |
| `app/settings/navigation.tsx`             | settings              | Non fait                                                         |
| `app/settings/privacy.tsx`                | settings              | Non fait                                                         |
| `app/settings/reminders.tsx`              | settings              | Non fait                                                         |
| `app/settings/session.tsx`                | settings              | Non fait                                                         |
| `app/settings/theme-picker.tsx`           | settings              | Non fait                                                         |
| `app/splash.tsx`                          | splash.tsx            | Non fait                                                         |
