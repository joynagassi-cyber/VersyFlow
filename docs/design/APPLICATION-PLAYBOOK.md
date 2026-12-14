# Application effective du Playbook — lot 1

25 novembre 2026. Ce journal décrit des modifications de code, pas une promesse de conformité visuelle.

## 01 — Accueil (`app/(tabs)/index.tsx`)

- **§04 Charge cognitive, §06 Hiérarchie, §13 Un écran/un objectif** : retrait des huit tuiles d'actions rapides, des trois compteurs et de la flamme. Une action principale contextuelle : réviser si une file existe, sinon ouvrir le passage affiché. Les destinations restent dans la navigation existante ; notes accessibles en lien secondaire.
- **§07 États** : chargement annoncé avec squelette du passage ; erreur distincte du vide, avec relance réelle ; premier usage avec une action pour choisir un passage ; contenu limité aux trois passages récents. Pas de succès inventé sur une page de consultation, pas de limite produit inventée.
- **§21 Typographie, §23 Espacement** : serif pour le passage, sans-serif fonctionnelle, largeur bornée, rythme 8/24/40, aucun nouveau CSS global ni nouvelle couleur.
- **§27 Microcopie** : le faux « Mémoriser ce verset » sans transmission du passage devient « Lire ce passage », vers le chapitre réel. Le passage récent remplace la rotation de citations de repli non liée au parcours : il n'est plus présenté comme un « verset du jour ».
- **Kit fiche 01** : titre unique, sections nommées, liste sémantique, CTA de 48 px, nom long autorisé à revenir à la ligne.
- Preuves : cinq tests au rendu (attente, vide, erreur/reprise, chapitre, révisions dues). Les aides exportées historiques sont conservées pour compatibilité.

## 02 — Explorer (`app/(tabs)/explore.tsx`)

- **§06 / §13** : les livres passent avant la mémoire sémantique ; celle-ci reste accessible après le contenu.
- **§18 Formulaires, Kit fiche 01** : label visible relié au champ par `htmlFor`/`id`, en plus du nom accessible et du clavier de recherche.
- **§07** : le chargement de l'index a son squelette annoncé. Une traduction indisponible ou une erreur ne se fait plus passer pour une liste utilisable issue du repli statique. Action vers les traductions disponibles. La recherche sans résultat conserve sa propre action « Effacer ».
- **§23** : sections de livres séparées par des filets et du blanc, plutôt que des cartes de verre imbriquées.
- Preuves : garde statique label, recherche et état indisponible ; navigation existante par livre préservée. Erreur et indisponibilité partagent ici la même récupération (choisir une traduction) ; aucune fausse promesse de récupération cloud.

## 03 — File de révision (`app/review/queue.tsx`)

- **§07 / §27** : un échec du service n'aboutit plus à « Tout est à jour ». Message dédié, absence de modification explicitée, bouton relançant la lecture locale.
- **§06 / §13** : un CTA avant la liste ; suppression du bandeau fixé au viewport pouvant recouvrir le contenu ou la navigation.
- **§22 Couleur / §27 Microcopie** : retrait des badges rouges et des barres d'urgence ; libellés « À reprendre » et « Au programme ». L'ordre de priorité du service et les sessions par identifiant restent inchangés.
- **Honnêteté / Kit fiche 07** : retrait de la durée `nombre × 2,5 minutes`, qui n'était pas une mesure utilisateur.
- Preuves : TypeScript et lint ciblé. Test de rendu spécifique de la file encore à ajouter ; inspection tactile et clavier non faite.

## 04 — Progression (`app/(tabs)/progress.tsx`)

- **§06 / §23** : les quatre indicateurs restent disponibles, mais deviennent une grille sobre séparée par des filets, sans cartes de verre individuelles.
- **§04 Charge cognitive** : graphiques détaillés sous un `<details>` natif clavier ; retrait de la tuile flamme/série et du temps moyen de session en premier niveau. Le calendrier reste accessible par un lien explicite.
- **§07** : action « Réessayer » relançant effectivement le service à la place d'une diversion vers la Bible en cas d'erreur.
- **§27** : texte d'introduction sans objectif de vitesse ni comparaison interpersonnelle. Les statistiques mesurées, leur comparaison impossible et l'avertissement des données de démonstration sont préservés.
- Preuves : garde statique du service, de la comparaison et de l'accès progressif aux détails ; TypeScript et lint ciblé. La période et la compréhension des métriques demandent encore une revue du tableau statistique partagé.

## Vérifications et limites

- `npm run typecheck` : passé après modifications des quatre écrans.
- ESLint ciblé écrans + nouveau test : passé.
- Cinq tests comportementaux accueil : passés.
- Suite design initiale : 610 tests passés, neuf assertions échouées car elles exigeaient les anciens compteurs et classes décoratives.
- Trois fichiers de tests historiques adaptés à la suppression explicite des compteurs/cartes ; aucune règle d'accessibilité désactivée. Rejeu ciblé des six fichiers concernés : **30 tests passés**.
- Suite design complète après adaptation : **78 fichiers, 617 tests passés**.
- Prévisualisation Vite démarrée sur le port 3000. **Aucune inspection visuelle navigateur, mesure de contraste calculé ou validation de zoom/RTL n'est revendiquée.**
- Nouvelles microcopies en français et anglais ; les autres langues utilisent le fallback anglais existant. Traductions supplémentaires non faites.
- Pas de modification du moteur de mémorisation, des données persistées, de la coquille ou des routes.

## Reste du parcours

Ce lot concerne **quatre écrans**, pas toute l'application. Les autres restent non traités. Prochain lot : lecteur biblique et écrans de mémorisation, puis séance et bilan de révision. Le tableau d'inventaire du document `REFONTE-EDITORIALE.md` est un inventaire initial ; le présent journal est la référence d'avancement effective.

# Lot 2 — lecture, choix de méthode et résultats

25 novembre 2026. **Cinq écrans supplémentaires modifiés**, soit neuf fichiers d'écran sur les deux lots. Les vues livre/chapitres/lecture partagent un seul fichier ; elles ne sont pas comptées comme trois écrans livrés.

## 05 — Bible / livres, chapitres, lecture (`app/bible/explorer.tsx`)

- **§18 / fiche bonus 01 — champs** : label visible relié à la recherche, `type="search"`, effacement nommé ; état de recherche vide avec action pour effacer.
- **§07 — états** : indisponibilité du texte gérée aussi dans les vues livres et chapitres, au lieu de proposer silencieusement les métadonnées de repli comme un contenu disponible. Erreur : relancer ; traduction non livrée : choisir une autre traduction.
- **§06, §22, §23 — hiérarchie, couleur, rythme** : listes à filets, retrait des cartes et ombres par livre ; les deux Testaments utilisent la même iconographie neutre, sans code vert décoratif. Nom de la traduction visible avant le contenu.
- **§24 / accessibilité** : grille de chapitres à trois colonnes sur écran étroit, cinq ensuite ; commandes de 48 px, nom accessible « Ouvrir le chapitre … ».
- Le lecteur continu et ses comportements de sélection ne sont pas remplacés ; sa revue détaillée reste à faire. Les routes invalides et les erreurs de chargement d'un chapitre à l'intérieur de ce composant ne sont pas déclarées résolues par cette passe.

## 06 — Choisir une méthode (`app/memorization/start.tsx`)

- **§07 — états** : plus de démarrage permis pendant le chargement, en cas d'erreur ou avec un passage partiel. Vérification des coordonnées entières et de la présence de chaque verset de l'intervalle. Une longue plage invalide ne déclenche plus une boucle sur tous ses numéros.
- **§27 — microcopie** : une panne de lecture ne devient plus « Aucun verset choisi ». Message de récupération et véritable relance ; raison du blocage affichée et reliée au bouton désactivé.
- **Fiche bonus 01 / clavier** : choix exclusif par `fieldset`, `legend` et radios natifs. Navigation clavier standard, groupe nommé, état sélectionné exposé sans dépendre de la couleur.
- **§06, §22, §23** : méthodes en liste à filets, icônes discrètes ; aperçu en serif avant le choix, plutôt que six cartes et pastilles d'accent concurrentes.
- Preuves au rendu : passage partiel bloqué ; passage complet et méthode sélectionnée transmis dans l'URL. Un thème ou une traduction changée pendant une requête complète encore à tester visuellement.

## 07 — Confirmation de mémorisation (`app/memorization/confirm.tsx`)

- **§07 / honnêteté** : une ouverture directe sans contexte affiche un état vide, pas « Verset mémorisé ». Retrait du délai de trois jours par défaut et de l'appréciation devinée.
- **§27** : l'écran décrit une fin de séance, pas une maîtrise garantie. Le délai ne s'affiche que si un nombre fini et positif ou nul a réellement été transmis ; sinon invitation à consulter la file. Aucune promesse de sauvegarde ajoutée.
- **§06 / §13** : un retour à l'accueil dominant ; autre passage et révisions en actions secondaires. Retrait des confettis et des doublons du prochain rappel.
- Preuves au rendu : route sans contexte ; contexte contenant une référence mais aucun délai. La séance actuelle ne transmet pas de délai, ce qui est maintenant exprimé honnêtement.

## 08 — Séance de révision (`app/review/session.tsx`)

- **§07 — erreur** : panne de chargement distincte de la véritable file vide, avec relance.
- **§07 / fiche bonus 01 — sauvegarde** : verrou immédiat contre la double soumission ; attente annoncée, sortie désactivée pendant l'écriture ; en cas d'échec, le passage et les choix restent accessibles pour réessayer. Retrait du faux succès « prochain rappel dans un jour » après échec.
- **§22 — couleur** : quatre appréciations sur le même traitement neutre avec libellés, au lieu de quatre aplats d'état concurrents.
- **§24 / accessibilité** : deux colonnes sur petit écran, quatre ensuite ; cibles tactiles et libellés plus lisibles. Position de séance exposée par un `progressbar` nommé. Les puces de mots masqués sont décoratives pour le lecteur d'écran.
- **§27 / prévisibilité** : « Fermer » retourne à la file. L'ancien retour au verset précédent sans réinitialiser son état permettait de revoir une fiche avec le feedback du verset suivant ; ce contrôle n'est plus proposé dans l'en-tête.
- Preuves au rendu : panne puis relance ; échec d'écriture sans faux feedback, puis sauvegarde réussie sur nouvelle appréciation. Le mécanisme existant de révélation automatique à 30 secondes est conservé ; son contrôle utilisateur reste à revoir, pas déclaré conforme à toutes les contraintes de temps.

## 09 — Bilan de révision (`app/review/summary.tsx`)

- **Honnêteté / §27** : `maîtrisés / total` n'est plus étiqueté « rétention ». Suppression du pourcentage et de sa jauge plutôt que donner un nom scientifique à une autre mesure.
- **§06 / §13** : retrait de la flamme et du héros de série ; trois repères en liste de définitions, retour à la file dominant, progression en secondaire.
- **§27** : portée globale explicitée : tous les passages enregistrés, pas les résultats de la dernière séance. Le message d'erreur ne garantit plus sans preuve « Votre séance reste enregistrée ».
- **§07** : absence de statistiques traitée comme indisponibilité, pas comme trois zéros. Squelette et reprise existants conservés.
- Preuve : gardes design existantes conservées (dont `.stat-value`). Test comportemental propre à ce bilan encore à compléter.

## Vérification du lot 2

- TypeScript : passé après ajout des tests.
- ESLint ciblé sur les cinq écrans et le nouveau fichier de tests : passé.
- Suite design complète : **79 fichiers, 623 tests passés**, dont les six nouveaux tests de `practice-playbook.test.tsx`.
- Les deux assertions initialement échouées (style partagé des chiffres et format de la commande d'effacement) ont été satisfaites dans le code, sans affaiblir les tests historiques.
- Aperçu Vite toujours actif sur le port 3000. Pas de mesure de contraste calculé, de capture ni de validation visuelle navigateur revendiquée.
- Nouvelles microcopies FR/EN, fallback anglais inchangé pour les autres langues.
- **Reste à traiter** : écran d'exercice `app/memorization/session.tsx`, atelier/workspace, lecteur continu partagé en détail ; puis familles collections/notes/sémantique et paramètres. Aucun de ces écrans n'est considéré terminé par propagation des styles.

# Lot 3 — refonte de l'onboarding et séparation connexion / inscription

25 novembre 2026. Demande prioritaire : raccourcir la préparation, supprimer sa répétition après connexion et éviter le catalogue de langues à défilement long.

## Parcours réellement implémenté

Bienvenue → inscription → **1. langue → 2. Bible → 3. profil → 4. rythme → 5. rappels** → récapitulatif prêt → accueil.

**Connexion existante → accueil**, sans reprendre un checkpoint de tutoriel. Une connexion réussie enregistre une complétion locale par compte, y compris si cet utilisateur avait interrompu l'ancien parcours. Ce comportement est volontairement distinct de l'inscription. Les réglages restent modifiables ensuite dans l'application.

Les anciennes URL `journey/intro`, `bible`, `memorize`, `review`, `progress`, `family`, `share`, `colors` restent routées mais redirigent vers le profil ; les huit panneaux de découverte/personnalisation ne bloquent plus l'entrée. Le schéma des routes n'est pas supprimé, ce qui conserve les liens et checkpoints anciens. L'explication FSRS est désormais informative, sans courbe de rétention fictive ni promesse « scientifiquement prouvé » non qualifiée.

## Application explicite écran par écran

| Écran / composant        | Règles appliquées et résultat                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `welcome.tsx`            | §04 charge cognitive, §06 hiérarchie, §13 objectif unique, §27 microcopie : titre éditorial, trois usages concrets et une entrée dominante ; connexion secondaire ; conservation sur l'appareil explicitée. Retrait du grand panneau illustratif et du discours marketing obligatoire.                                                                                                    |
| `OnboardingShell.tsx`    | §06, §21, §23, §24 : même grille et rythme pour les étapes, titre serif unique dans un `main` nommé, progression cohérente sur cinq étapes, retour dans l'en-tête seulement, pied d'action sticky dans le flux avec zone sûre. Animation d'opacité de 200 ms, annulée en mouvement réduit, au lieu de mouvements de 450–500 ms.                                                           |
| `language-select.tsx`    | §04, §13, §18 : suggestions dédupliquées (langue choisie, navigateur, FR/EN), recherche visible sur noms natifs, FR/EN, nom dans la langue courante et code ; catalogue explicitement ouvrable et **huit langues par page**. Radios natifs, sélection toujours rappelée, direction RTL appliquée, message si aucun résultat et effacement. Aucune liste de 45 grosses cartes à parcourir. |
| `translation-select.tsx` | §04, §07, honnêteté : seules les traductions réellement livrées sont sélectionnables au départ ; catalogue absent expliqué dans un détail secondaire non sélectionnable. Retrait des trois filtres de style qui produisaient des listes vides et/ou un choix invisible. Choix radio avec nom complet. Langue de l'interface et langue du texte clairement distinguées.                    |
| `journey.tsx` / profil   | §13, §18 : un seul champ de nom, avatar discret, validation Zod 2–30 caractères, erreur reliée au champ et annonce ; soumission par formulaire/clavier. Pas de slogan imposé, ni choix de thème obligatoire. Protection contre la double création et sélection du profil créé.                                                                                                            |
| `session-config.tsx`     | §06, §22 : objectif expliqué comme repère par séance, pas performance spirituelle ; radios natifs nommés pour le volume, case native pour la concentration ; suppression des grandes pastilles d'icônes et du retour dupliqué.                                                                                                                                                            |
| `reminder-config.tsx`    | §07, §18, consentement : rappels désactivés au départ, indépendamment du compte précédent ; continuer sans permission de notification est possible. Fréquence et heure dans un fieldset désactivé avec explication. Sauvegarde réelle, protection double soumission, erreur de reprise, limite Web conservée.                                                                             |
| `journey.tsx` / prêt     | §06, §27 : état final sobre, profil vérifié par le parcours de sauvegarde existant ; pas de confettis ni de compteur de mérite. Entrée dans l'espace dominante, réglages ultérieurs rappelés.                                                                                                                                                                                             |
| `auth/login.tsx`         | Prévisibilité du parcours : après connexion réussie, mémorisation durable par identité et accès direct à l'accueil ; aucune reprise de l'ancien checkpoint. Une connexion échouée ne termine rien.                                                                                                                                                                                        |
| `auth/signup.tsx`        | Isolation : un nouveau compte ne récupère pas le statut terminé d'un autre compte. Il reprend sa propre préparation ou rejoint l'accueil s'il a déjà son marqueur.                                                                                                                                                                                                                        |

## Pourquoi l'onboarding ne se rejoue plus

- `src/onboarding/completion.ts` ajoute un témoin versionné **par identifiant de compte**, distinct des préférences réinitialisables.
- Connexion réussie et fin de préparation écrivent ce témoin ; déconnexion et reset des préférences ne le suppriment pas.
- `useOnboardingCompleted` aligne garde de l'application, redirection racine et accès aux URL d'onboarding.
- Le layout redirige un espace terminé vers l'accueil avant d'enregistrer une nouvelle étape. Il n'efface plus le témoin « prêt » à chaque changement d'écran (cause de fragilité au retour/rechargement).
- Au démarrage, le drapeau historique est migré pour l'identité connue ; le marqueur permet également de restaurer la complétion après un reset des préférences.
- **Portée : stockage local sur cet appareil.** Effacer les données du navigateur ou changer d'appareil n'est pas une synchronisation de compte ; aucune garantie cloud n'est revendiquée.

## Preuves et limites

- Tests comportementaux ajoutés : persistance après déconnexion/reset/restauration ; compte différent et marqueur corrompu ; migration historique ; URL directe terminée ; conservation de l'état prêt ; connexion réussie/échouée ; nouveau compte ; recherche multilingue et pagination ; résultat vide ; rappels non précochés ; fin sans notifications ; validation et création de profil.
- Les deux tests historiques imposant l'ancien carrousel et les anciennes coquilles ont été adaptés au nouveau contrat (redirection vers le profil, titre possédé par la coquille commune), sans retirer la vérification du titre unique.
- **82 fichiers / 643 tests passés** : suite `tests/design` complète + `tests/unit/navigation-routes.test.ts`.
- TypeScript et lint ciblé : passés. Build Vite mock : passé.
- Aperçu toujours actif sur le port 3000. **Inspection réelle navigateur, captures, contraste calculé et tests de zoom non faits.** Les tests DOM ne constituent pas une validation visuelle ni un test manuel clavier.
- La suite des autres familles reste à traiter : écran d'exercice de mémorisation, atelier/workspace, lecteur continu détaillé, puis collections et sémantique. Cette priorité onboarding ne les déclare pas livrés.

## Correction prioritaire — démarrage et Bible sans carte

- Le premier affichage HTML et le repli React d’amorçage montrent désormais la marque et un statut d’ouverture honnête, sans simuler des cartes/onglets d’un écran encore inconnu.
- Le manuscrit et le lecteur continu sont des pages ouvertes : aucune classe `bible-card`/`reading-card`, aucun fond de carte, bord ou ombre englobante. Le livre, la traduction et le chapitre forment un en-tête éditorial partagé avec l’attente. Les numéros de verset discrets sont liés au premier mot pour éviter un exposant isolé en fin de ligne.
- Le squelette de texte annonce le livre et le chapitre réels, également lors du chargement de route. `useBibleBooks` possède déjà un repli canonique pendant la lecture de l’index. Les états en attente, absent et erreur sont distincts ; un rejet affiche une reprise, pas un squelette infini. Le cache du lecteur est qualifié par traduction.
- Correction de l’enregistrement i18next des groupes `reader`, `editorial`, `practice`, `setup` : auparavant des clés présentes dans les fichiers de langue n’étaient pas réellement chargées.
- Validation : **84 fichiers / 649 tests passés**, TypeScript passé, lint ciblé sans erreur, build mock passé, `git diff --check` passé. Nouveaux tests : attente→texte, erreur→reprise, chapitre absent, changement de traduction, contexte de route et ressources i18next réelles.
- Contrôle Chromium effectif sur l’aperçu reconstruit port 3000 : captures ordinateur 930×740 et mobile 390×844 en clair ; attente réseau ralentie et texte chargé en sombre. Pas d’erreur JavaScript ; aucun débordement horizontal mobile. Surface `.reader-document` calculée : transparente, bord 0px, ombre none ; aucune carte dans le lecteur. Captures temporaires sous `.cache/reader-qa` (non versionnées). Cette inspection ne remplace pas une campagne exhaustive contraste/zoom/clavier.

## Choix du verset et cartographie des chapitres

- Le choix d’un chapitre dans l’explorateur ouvre maintenant une étape « Choisir le verset » (`?chooseVerse=1`). Les numéros proposés viennent du texte effectivement lu, pas d’une plage supposée ; attente, erreur et reprise sont traitées.
- Choisir un verset ouvre le manuscrit à l’URL partageable `?verse=N`. Après arrivée du texte et restauration de route, le verset est révélé dans la zone de lecture ; un fond léger et un trait fin le repèrent pendant 2,2 secondes. Ce repère statique (compatible mouvement réduit) est indépendant des surlignages sauvegardés et n’ouvre pas la barre de sélection. Les URL historiques de chapitre sans requête restent lisibles directement ; précédent/suivant reste une navigation de lecture.
- Les boutons de chapitre utilisent désormais les numéros réels de `chapterVerseCounts`, et non un tableau reconstruit à partir d’un compteur.
- Audit exhaustif du jeu livré LSG : **66 livres, 1 189 chapitres** ; chaque livre correspond au canon, chaque chapitre annoncé a son fichier avec le bon numéro et le bon nombre de versets. Genèse : **50 chapitres, tous présents**, dont 46–50. Test automatisé conservé pour détecter les futures régressions. Cette vérification ne prétend pas valider les traductions non livrées.
- Cause d’affichage corrigée dans `FullScreenPage` : la page Ionic était forcée en `display:block` par les styles globaux ; son contenu occupait 100 % de hauteur en plus de l’en-tête, ce qui pouvait masquer le bas des grilles. Coquille désormais explicitement flex verticale, contenu `flex-1 min-h-0` et marge de fin des grilles Bible.
- Vérification Chromium mobile 390×844 : chapitre 50 accessible, choix du verset 26, URL Genèse 50:26, repère visible puis retiré, zéro sélection persistante et zéro erreur JavaScript. En-tête maintenu (64px), zone défilante de 780px, aucune translation du document.
- **86 fichiers / 653 tests passés** (design + routes unitaires), typecheck et build mock passés, lint ciblé sans erreur, diff-check passé. Aperçu port 3000 reconstruit.

## Correction après capture — surfaces communes et fin de grille

La capture utilisateur montre encore une capsule d’en-tête et une grille arrêtée visuellement à 45. Le jeu de données ne manque pas des chapitres 46–50 ; l’affichage et la version effectivement ouverte doivent donc être distingués. Impossible de déterminer à partir de la capture seule le bundle chargé chez l’utilisateur ; aucune attribution certaine au cache n’est faite.

- Coquille `FullScreenPage` bornée explicitement à `100dvh`, en colonne flex non débordante ; seul le contenu `flex-1 min-h-0` défile. Cela évite de dépendre d’une chaîne d’ancêtres Ionic à hauteur implicite.
- En-têtes profonds : barre ancrée bord à bord, zéro rayon, zéro ombre, bouton retour sans pastille remplie. En-têtes d’onglets ouverts, sans carte englobante ni padding latéral imbriqué.
- Modification de la recette existante commune, pas ajout d’une feuille CSS : `g1/g2/g3`, `glass/card-glass/surface-glass`, composant `Card`, `StatCard` et cartes historiques `bg-surface` à ombre. Rayons réduits (8px de base pour le contenu), règles fines, suppression du reflet/ombre lourde, y compris au survol. Les fonds photo gardent des surfaces lisibles ; les bordures de choix et focus ne sont pas supprimées. Les dialogues/contrôles spécialisés ne sont pas tous refondus individuellement.
- Preuve navigateur **sur le build reconstruit port 3000** : 930×574, molette normale jusqu’en bas, assertions indépendantes que le dernier bouton est intégralement entre l’en-tête et le bas de fenêtre ; Genèse 50, Psaumes 150, Apocalypse 22, en clair et sombre. Capture conservée : `docs/design/validation/genese-50-chapitres.png`.
- Captures mobiles 390×844 : accueil, Bible, réglages, dans les deux modes. Valeurs calculées des titres d’onglets : radius 0, border 0, shadow none. Pas d’erreur JavaScript dans ce parcours. Ce contrôle représentatif n’est pas un audit visuel de toutes les routes ni de tous les thèmes photo.
- Anciens tests qui imposaient l’aspect verre/padding-carte adaptés au nouveau contrat ; calculs de contraste existants conservés. **87 fichiers / 656 tests passent** (design + routes), typecheck/build mock/lint ciblé/diff-check passés. Nouveau test partagé pour matériau Card et bornes de la coquille.

## Fiabilisation de l’arrivée sur le verset choisi

- Ancienne logique : une référence « arrivé » était écrite avant l’exécution de `requestAnimationFrame`. Un nettoyage d’effet (notamment StrictMode) pouvait annuler le défilement et empêcher son redémarrage. Le simple `scrollIntoView` d’un élément inline ne garantissait pas non plus une position stable après la mise en page.
- Nouveau hook `useVerseArrival` : effet annulable et rejouable, attente bornée des polices + deux frames de mise en page, position du premier rectangle du verset relativement au seul conteneur défilant. Pas de défilement des ancêtres. Corrections de redimensionnement bornées à 1,2s ; arrêt immédiat des corrections au geste utilisateur. Le marqueur indépendant de la sélection dure 2,8s après l’arrivée.
- En mode chapitre, espace de fin permettant au dernier verset d’arriver dans la partie haute de lecture, comme un verset intermédiaire, au lieu de rester coincé en bas.
- Tests : montage StrictMode avec texte déjà prêt, attente→texte, changement de verset du même chapitre, interaction manuelle, disparition du repère sans sélection persistante. **88 fichiers / 659 tests passent** (design + routes), typecheck/lint ciblé/build mock/diff-check passés.
- Chromium : matrice de 8 ouvertures directes (Genèse 1:16 et 1:31 × 390×844/930×574 × chapitre/continu), position visible et stable après 1,65s ; parcours choix du verset→lecture et disparition du repère. Même matrice exécutée sur le serveur dev StrictMode avec lecture du chapitre retardée de 700ms. Assertions réussies, zéro erreur JS. Cela couvre ces scénarios, pas tous les navigateurs mobiles réels.

# Lot 3 — exercices, collections et repères sémantiques

## Neuf pages reprises dans le code

- `memorization/session` : rappel avant affichage du texte, référence localisée, appréciation après révélation, une action principale à la fois ; appréciations neutres plutôt qu’un classement rouge/vert. Le bouton Continuer attend une appréciation enregistrée. Échecs d’enregistrement affichés ; le départ attend la sauvegarde. Réinitialisation/reprise de chargement en fonction du passage et de la traduction. Pas de nouvelle mécanique de points.
- `memorization/flashcard` : entraînement libre explicite, référence seule avant révélation, fin réelle du parcours ; suppression des cartes empilées de taille fixe, du glissement imposé et de la « maîtrise » seulement stockée en mémoire. L’écran indique qu’il ne modifie pas FSRS. Chargement, échec/reprise, vide avec choix d’un vrai passage.
- `memorization/workspace` : un seul défilement, en-tête sobre, nom long autorisé, comparer/retour 48px. Sélecteur des quatre exercices dans le flux et traduit, état actif `aria-pressed`, plus de pilule flottante couvrant le texte. Lecture échouée avec vraie relance.
- Les quatre composants d’exercice partagés : surfaces ouvertes ; retrait des confettis et reflets ; révélation/retournement uniquement au geste, sans compte à rebours de 30s ; appréciation des cartes indisponible avant révélation, recommandation seulement après sauvegarde réussie ; erreurs de sauvegarde dans Cartes/Écrire. Écrire a un label visible de textarea. Correction du découpage de deux versets qui pouvait tronquer leurs dernières phrases.
- `collections/index` : deux vues réelles (collections/favoris), retrait de « En mémorisation » qui déduisait l’état de l’icône ; formulaire nommé au clavier, limite 60 caractères expliquée, doublon refusé, saisie conservée si stockage impossible. **Réessayer ne supprime plus le stockage corrompu.** Schéma de validation conservant les métadonnées historiques ; compteurs dérivés des versets présents et non d’un ancien compteur. Favoris et références ouvrent le verset exact.
- `semantic/index` : introduction courte, concepts personnels avant les données fournies, rangées ouvertes avec séparateurs, aucun second scroller, toutes les communautés du résultat sont accessibles.
- `semantic/tags` : rangées plutôt que cartes imbriquées, actions 48px, état d’erreur indépendant du vide ; pas de CTA de création principal doublonné dans l’état vide.
- `semantic/concept` et `semantic/community` : erreur de lecture distincte d’un identifiant introuvable, vraie reprise et retour utile vers les repères, surfaces de liste ouvertes. Les fiches introuvables ne parlent plus d’un « verset non disponible ».
- `semantic/verse` : ne charge plus tout le corpus pour un seul verset ; lecture paresseuse du chapitre, remise à zéro entre références/traductions, squelette dans le texte, absence/erreur indiquée avec reprise. Les identifiants de livres commençant par un chiffre sont acceptés.

## Corrections transversales découvertes au rendu

- Enregistrement des groupes de traduction présents mais absents d’i18next (notamment tree, shell, appearanceEditor, notes, etc.). Textes du lot en FR/EN ; autres langues via fallback existant, sans prétendre les avoir traduites.
- Placeholders `session.verseOf` normalisés pour i18next dans les fichiers de langue concernés : plus de `{current}`/`{total}` bruts.
- `.touch-target` avait une spécificité qui écrasait `display:flex` : chevrons et libellés s’empilaient au lieu d’être sur une ligne. La recette de repli utilise désormais `:where` ; les dimensions minimales sont conservées et les mises en page explicites reprennent la main.
- Audit : zéro échantillon de contraste ne peut plus être déclaré PASS avec « Infinity:1 ». B01/B02 deviennent explicitement non vérifiables si aucune paire n’est résolue. Audit obtenu : **45 PASS, 7 PARTIAL, 0 FAIL, 25 UNVERIFIABLE** ; ce n’est pas une certification visuelle/accessibilité globale.

## Preuves et limites de ce lot

- **91 fichiers de tests / 674 tests passent** (`tests/design` et routes unitaires). Nouveaux tests comportementaux : non-destruction des collections, erreur de sauvegarde conservant le nom, doublon, création, favoris erreur/reprise/verset exact, cinq reprises des hooks sémantiques, carte libre/fin, révélation sans minuterie, passage deux versets non tronqué, sauvegarde refusée avant recommandation, sélecteur nommé/actif.
- TypeScript, lint ciblé et build mock passent ; `git diff --check` passé. Le test de démarrage attend désormais le vrai montage d’`ion-app`, pas un sommeil fixe, puis démonte la racine React pour éviter les commits après destruction de jsdom.
- Chromium sur le build du port 3000 : neuf destinations à 390×844 et 1100×800, dans les deux modes clair/sombre ; un h1 par rendu, pas de débordement horizontal du document, zéro erreur JavaScript. Les fiches concept/communauté ont été contrôlées sur leur état « identifiant absent », **pas sur un détail complet chargé**. L’atelier a été attendu chargé, sélection d’Écrire et saisie au champ ; séance : texte initialement masqué, affichage, appréciation Bon enregistrée et Continuer activé. Captures représentatives en `docs/design/validation/`.
- Pas de vérification exhaustive sur appareil natif, VoiceOver/TalkBack, zoom200% ou tous les thèmes photo. Le moteur FSRS n’a pas été remplacé. Le mode cartes de l’atelier conserve son retournement existant ; ce lot ne prétend pas une réécriture complète de toutes ses interactions.
- **Le travail de revue dédiée reste ouvert** pour les familles restantes : variantes `app/memory/*`, famille, recherche/notes/notifications, réglages détaillés, statistiques détaillées, traductions/comparaison, succès/maîtrise et autres écrans sémantiques. L’application des primitives communes à ces pages ne vaut pas revue page par page. Voir `SUIVI-PAGES.md`.

## Correction fonctionnelle — mémorisation multi-versets (25 novembre 2026)

Signalement utilisateur : Révéler mélangeait les propositions (Genèse 3:15), et l’atelier ne gérait pas réellement les sélections multiples.

- Suppression de la distribution circulaire des fragments : découpage contigu, restitution exacte du texte source et limites numérotées de chaque verset. Possibilité de masquer le dernier fragment et de recommencer.
- Transmission des numéros réellement sélectionnés depuis la Bible ; prise en charge des plages et des sélections disjointes, y compris les anciennes URL de référence. Chargement atomique : aucun passage partiel présenté comme complet.
- Révéler porte sur tout le passage. Masquer, Cartes et Écrire proposent une navigation explicite entre ses versets ; l’appréciation concerne le verset actif, avec son propre moteur et son propre enregistrement.
- Cartes affiche le texte actuel, jamais celui d’un ancien enregistrement. Appréciation impossible avant révélation, état de sauvegarde et échec visibles. Nouvelle tentative de sauvegarde sans appliquer deux fois le calcul FSRS dans l’atelier.

Validation : TypeScript et build mock réussis ; lint ciblé sans avertissement ; 93 fichiers / 680 tests réussis. Nouveaux tests : conservation exacte de tous les versets LSG livrés, révélation de Genèse 3:15–17, remise à zéro, sélections disjointes, rappel des cartes, notation du verset actif, échec atomique et reprise de sauvegarde. Vérification navigateur mock à 390 et 1100 px : texte révélé strictement identique à la source, trois limites correctes, aucun débordement horizontal, Cartes et Écrire sur le verset 17 sélectionné, aucune erreur JavaScript. Capture : `validation/reveler-multi-versets.png`.

Limites : cette vérification ne vaut pas certification de tous les modes/écrans en production, ni de la synchronisation distante ; les modes autres que Révéler travaillent verset par verset, et non par notation globale du passage.

## Accueil déplacé et référence HTML fournie (25 novembre 2026)

Demande : placer l’accueil existant dans Mémorisation et appliquer les styles du fichier « VersyFlow — 3 accueils + 3 accueils Famille.html ».

Référence analysée : six planches embarquées (Accueil, exercice de mémorisation, Famille ; mobile 390 × 844 et bureau 1440 × 900). Le HTML a été décompressé en cache ignoré pour lire les maquettes ; aucun script tiers ou fonte embarquée n’a été intégré dans l’application.

Livré :

- Ancien accueil déplacé dans `app/(tabs)/memorization.tsx`, route `/tabs/memorization` : passage récent, reprise, liste de trois passages et accès aux outils. Les passages ouvrent leur atelier avec leurs coordonnées réelles.
- Nouvel accueil : semaine, passage prioritaire, révisions dues, reprise des passages et lien Famille. Grille latérale au bureau, empilement mobile ; titres sans-serif, texte biblique serif, surfaces du thème et bloc principal contrasté. Aucun compteur d’exemple ou objectif de maquette fictif.
- Famille : avatars des membres, calendrier d’activité locale, défi actif, activité de la famille sélectionnée et réactions enregistrées. États hors connexion, vide, chargement et erreur distincts ; une famille existante reste sélectionnable même si elle est seule. Création, invitation et adhésion passent par leurs écrans dédiés.
- Onglet Mémorisation ajouté (cinq au total), libellé mobile court « Mémoire », entrée de menu mise à jour et migration des anciennes préférences de navigation. Le FAB redondant est absent des deux hubs.
- Source du calendrier corrigée : `LocalMemorizationService.getAllReviewLogs` lit désormais le dépôt des événements du compte courant, au lieu d’hériter du stockage parent neutre. Les données restent à la portée compte du service existant ; aucune promesse d’isolation supplémentaire par profil.

Validation : TypeScript réussi ; build mock réussi ; suite de 97 fichiers / 695 tests réussie. Douze nouveaux tests de rendu/source des événements, plus trois tests de navigation et migration. Lint ciblé des nouveaux écrans/hooks/navigation/tests sans erreur ni avertissement ; le fichier de service existant comporte six avertissements hors de la méthode ajoutée (non présentés comme corrigés). `git diff --check` réussi.

Navigateur mock : Accueil, hub Mémorisation et Famille vide à 390 et 1440 px, en clair et sombre ; un seul h1, aucune erreur JavaScript et aucun débordement horizontal de la page. Famille remplie vérifiée aux deux largeurs, avec famille et identité du jeu de démonstration explicitement activées pour la vérification ; aucune donnée réelle utilisée. Captures `validation/accueil-reference-{mobile,bureau}.png` et `validation/famille-reference-mobile.png`.

Périmètre : adaptation des deux accueils et déplacement du hub, pas une reproduction pixel à pixel de la navigation du prototype. L’atelier multi-versets corrigé au lot précédent conserve ses comportements ; les quatre exercices n’ont pas été remplacés par le contenu statique de la planche. Pas de certification globale de contraste, zoom 200 % ou synchronisation distante dans ce lot.

## Menu mobile — refonte du tiroir (25 novembre 2026)

Signalement : menu mobile trop long, sans hiérarchie, outils et compte repoussés hors écran (capture utilisateur `image-5.png`).

- Nouveau tiroir modal : surface opaque du thème, contour discret, marges de sécurité, largeur adaptée au téléphone. Suppression du grand inventaire plat ; icônes sobres et libellés alignés.
- Parcours principaux visibles : Accueil, Bible, Mémorisation, Révisions, Famille. Recherche directe. Outils regroupés dans Bibliothèque & étude et Progression & activité ; les groupes secondaires sont dépliables et le groupe de la destination courante s’ouvre automatiquement.
- Identité et accès au profil en haut. Apparence et Réglages dans un pied fixe. Thèmes d’image et connexion/déconnexion restent dans Compte. Préférences de visibilité respectées ; aucune destination existante supprimée.
- Une seule zone de défilement, en-tête et pied toujours accessibles. Cibles de 48 px, libellés traduits, destination courante annoncée, commandes non montées quand le menu est fermé.
- Radix Dialog existant réutilisé pour le focus captif, Échap, clic extérieur et isolation du contenu de fond. Retour du focus à l’ouverture d’origine lors d’une simple fermeture ; la navigation conserve la gestion de focus des routes. Le menu se ferme lors d’un changement de route ou du démontage de la coquille mobile. Déclencheur relié au dialogue par `aria-controls`, `aria-expanded`, `aria-haspopup`.

Validation : 98 fichiers / 702 tests réussis, dont sept nouveaux tests comportementaux du menu ; TypeScript, lint ciblé, build mock et `git diff --check` réussis. Navigateur mock : 320 × 568, 390 × 844 et 500 × 581, chaque fois en clair et sombre ; limites du tiroir dans le viewport, aucune page débordante, aucun focus sorti du dialogue sur 32 Tab successifs, fermeture par Échap avec retour au déclencheur, clic extérieur et navigation vers Mémorisation vérifiés. Aucune erreur JavaScript détectée. Captures : `validation/menu-mobile-{clair,sombre}.png`.

Limites : pas de nouvelle certification globale de contraste, lecteur d’écran, RTL ou zoom 200 % dans ce lot. Le rail de bureau est inchangé.

## Suite du playbook — priorité Thème et apparence (25 novembre 2026)

Demande : poursuivre les pages restantes, en priorité Apparence, et retirer l’icône de rouleau maladroite au bureau.

### Code repris

1. **Icône et accès Apparence.** `ThemeAppearanceIcon` est une seule palette Solar de 20 px, sans rouleau ni étincelle superposée. Le raccourci d’en-tête (export historique `BackgroundPanel`) ouvre l’éditeur complet même sans image active. Le panneau Glass flottant et son second flux de réglages ont été retirés ; les contrôles restent dans l’éditeur. Dans le hub d’onglet, le rouleau qui décorait « Tous les réglages » est remplacé par un engrenage : la palette désigne l’apparence, pas les paramètres généraux. La galerie reste accessible dans le hub complet et le menu.
2. **Apparence.** Mode Clair/Sombre/Système exposé immédiatement, présentation compacte en trois colonnes, sections séparées sans cartes empilées, cibles de 48 px et catégories d’images limitées au premier groupe par défaut. Aperçu mobile dépliable pour ne pas repousser toutes les commandes ; aperçu latéral au bureau. Le montage d’un second accueil (et de ses lectures de données personnelles) a été remplacé par un aperçu de lecture indépendant suivant police, taille, interligne et espacement. Comparer le mode dans l’aperçu reste distinct d’Appliquer.
3. **Galerie des thèmes.** Les deux anciens boutons clair/sombre déclenchaient la même action : ils règlent désormais réellement le mode choisi et retirent le fond image. L’image active porte `aria-pressed` ; catégories ouvrables/repliables, reliées à leurs régions ; catégorie de l’image active ouverte au départ.
4. **Langues.** Recherche par nom/code, suggestions, listes de huit choix maximum et pagination. Choix radio ; changement i18n attendu avant sauvegarde, attente et erreur explicites, direction RTL actualisée. Pas de changement de traduction biblique implicite.
5. **Navigation.** Interrupteurs partagés nommés et état annoncé, onglet Mémorisation enfin configurable, icône de cette destination corrigée ; sections ouvertes plutôt que cartes.
6. **À propos.** Version issue du paquet, informations locales factuelles, vrai lien vers le dépôt avec protection de la nouvelle fenêtre. Retrait des liens de support/confidentialité d’exemple et du bouton qui pouvait afficher « rappel planifié » lorsque rien n’avait été planifié ; accès au vrai réglage Rappels à la place.
7. **Confidentialité.** Retrait des deux consentements en mémoire sans effet ni persistance ; notice honnête sur le fonctionnement local et accès concrets à la sauvegarde et aux outils de données. Pas de fausse promesse de suppression de compte distant.
8. **Traductions disponibles (correctif ciblé).** Le chargement des statistiques forçait le détail à se rouvrir juste après fermeture. Chargement et ouverture sont maintenant indépendants ; cache des valeurs nulles, attente distincte d’« indisponible », état de repli annoncé et cible agrandie. Ce correctif ne remplace pas la revue complète de tous les états de téléchargement.

### Preuves et limites

- Suite design + navigation : 99 fichiers / 713 tests réussis, dont onze nouveaux tests de comportement des réglages. TypeScript, lint ciblé, build mock et `git diff --check` réussis.
- Navigateur mock : sept routes à 390 et 1440 px en clair et sombre (28 rendus), un seul h1 et aucun débordement horizontal de page ; onglet Texte et curseurs visités, recherche de langue par code, repli des détails de traduction et raccourci Apparence vérifiés. Un seul SVG dans le bouton de raccourci. Aucune erreur JavaScript détectée.
- Captures : `validation/apparence-bureau-sombre.png`, `validation/apparence-mobile-clair.png`, `validation/icone-apparence-bureau.png`.
- Audit recalculé : **43 PASS / 9 PARTIAL / 0 FAIL / 25 UNVERIFIABLE**, système **6 PASS**. Le contrôle H01 ne déduit plus une certification clavier globale d’un mot « Escape » dans le code (Radix le gère hors du composant) : résultat PARTIAL. K01 ne réclame plus des consentements inexistants pour des services non proposés ; la vérification juridique/collecte reste PARTIAL, pas un PASS inventé. Tailles d’icône de 18 px restantes dans le pied du tiroir corrigées à 20 px.
- **Ce n’est pas la fin de la revue des pages.** Les autres familles (comparaison, profils, notes, recherche, sous-écrans familiaux, etc.) gardent leur statut individuel dans `SUIVI-PAGES.md`. Les tests de ce lot ne certifient pas le contraste global, le zoom 200 %, les lecteurs d’écran, les plateformes natives ou l’ensemble des interactions des 99 fichiers. Les réglages de collecte inexistants n’ont pas été transformés en fonctionnalités fictives.
