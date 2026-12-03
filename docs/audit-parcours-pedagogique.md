# VersyFlow — audit du parcours pédagogique et feuille de route

## Décision et périmètre

**Recommandation : consolider une session quotidienne simple avant d'ajouter une multitude de modes.** La base comprend déjà révélation, masquage, cartes, écriture et FSRS. Le principal écart avec la vision proposée est l'orchestration personnalisée des activités, pas l'absence de tout moteur.

Référence examinée : `main` au commit `89d4c756b9621f1dc20ceceb48f8614af0f077cd`, qui inclut la PR #22. L'audit a été effectué sur une archive isolée de ce commit ; la branche de travail n'a pas été remplacée par `main`. La note jointe `Application_de_memorisation_multiplateforme.md` et la proposition détaillée dans la conversation décrivent une vision produit : elles ne constituent pas une preuve que chaque fonctionnalité existe.

Le stockage actuel sert aux **tests et itérations frontend avec données jetables**. Le backend réel, la synchronisation et le temps réel familial sont des travaux futurs. Les limites multi-onglets ne sont donc pas un préalable au prototypage pédagogique, mais devront être résolues avant toute promesse de conservation ou de synchronisation réelle.

**Statuts utilisés :** « présent » = comportement repéré dans le code lu et, lorsque précisé, couvert par des tests exécutés ; « partiel » = une brique existe, sans que toute la vision soit établie ; « non confirmé » = pas suffisamment inspecté pour conclure à l'absence ou à l'achèvement. Un audit ciblé n'est ni une certification complète du produit ni un test de toutes les plateformes.

## 1. Inventaire de l'existant

| Besoin | Statut | Observation et source |
|---|---|---|
| Révélation par mot, phrase et verset | Présent | `src/components/memorization/ModeReveal.tsx` et `src/domains/memorization/practice-passage.ts` construisent des étapes par mot, segment de phrase ou verset. Les segments de phrase reposent sur une heuristique de ponctuation et, à défaut, des groupes de mots : ce n'est pas une segmentation linguistique universelle. |
| Masquage automatique ou personnalisé | Présent, partiel pour l'adaptation | `ModeMask.tsx` propose auto/manuelle, trois niveaux et priorise les occurrences déjà oubliées. Les signaux cités dans la vision — temps disponible, difficulté globale et stabilité — ne sont pas tous établis comme pilotant ce choix. |
| Texte à trous / mot manquant | Présent | Le mode Masquer utilise des champs à remplir et une vérification. Il est inutile de recréer ce mode à partir de zéro. |
| Carte référence → passage | Présent | `ModeCards.tsx` utilise `RecallFlipCard.tsx` : référence au recto, texte au verso, puis auto-évaluation. La variante inverse n'est pas établie par ces composants. |
| Écriture du passage et de la référence | Présent, retour détaillé partiel | `ModeWrite.tsx` compare le texte, produit des différences et vérifie séparément la référence. `comparison-engine.ts` emploie un alignement par mots et normalise notamment casse, certaines ponctuations et apostrophes ; les accents ne sont pas systématiquement supprimés. La référence est comparée comme chaîne normalisée, pas démontrée comme validation structurée livre/chapitre/verset. Aucun sélecteur strict/tolérant complet n'a été établi dans le parcours examiné. |
| FSRS et révisions | Présent | `fsrs-factory.ts` utilise `TsFsrsEngine`; `review-queue-service.ts` construit une file de fiches dues et `app/review/session.tsx` présente une révision avec notation et intervalles. `src/domains/fsrs/pedagogy.ts` fournit des recommandations de note et des ajustements selon la modalité. |
| Recommandation du prochain mode | Partiel | L'atelier `app/memorization/workspace.tsx` suggère une suite fixe Révéler → Masquer → Cartes → Écrire selon un seuil. `strategy-recommender.ts` contient des règles, et la file expose `recommendedStrategy`, mais l'usage de ce champ pour sélectionner automatiquement l'activité quotidienne n'a pas été établi dans les chemins inspectés. Ne pas présenter cela comme un moteur personnalisé complet. |
| Collections | Partiel | `app/collections/index.tsx` crée et affiche des collections locales et liste les favoris. L'écran lu crée une collection vide ; une offre éditoriale 80/20, un parcours guidé et la gestion complète de ses éléments ne sont pas démontrés par ce seul écran. |
| Comparaison de traductions | Partiel | `src/services/translation-comparison-service.ts` expose un moteur dédié. L'intégration complète dans le parcours d'apprentissage et la disponibilité pour chaque traduction restent à vérifier. |
| Passage → référence, phrase suivante, remise en ordre, première lettre, détection d'erreur | Non confirmé comme parcours complet | Aucun de ces parcours n'a été établi dans les quatre composants de l'atelier lus. Cela ne démontre pas leur absence partout dans le dépôt. |
| Audio de récitation, vidéo contextuelle, thème → passage, session de groupe | Non confirmé | Pas de validation de bout en bout effectuée ; ne pas promettre ces fonctions dans le plan comme déjà livrées. |
| Familles Rappeler / Reconstruire / Vérifier / Ancrer | Vision à concevoir | L'atelier lu utilise les quatre modes Révéler / Masquer / Cartes / Écrire. Les familles proposées sont une taxonomie produit supplémentaire ; un mode peut servir plusieurs objectifs sans être dupliqué. |

### Fondations et limites transversales

- **Langues :** `npm run i18n:release-check` a retourné code 1 : les 45 locales du rapport n'ont pas de preuve enregistrée de revue humaine. Ce contrôle signale aussi qu'il n'authentifie pas lui-même les preuves et que la QA sur appareil et en contexte reste nécessaire. Cela ne signifie pas que l'interface est inutilisable dans toutes ces langues.
- **Textes bibliques :** le registre `src/domains/bible/registry.ts` distingue licence et disponibilité effective (`available`). L'affirmation « 49 traductions autorisées » vient de la demande ; cet audit ne vérifie ni le nombre effectivement chargeable ni les droits juridiques. Établir un inventaire versionné des sources, licences, jeux réellement livrés et couvertures avant publication.
- **Multilinguisme des exercices :** la segmentation `splitVerseInOrder` et le calcul par mots emploient notamment des espaces et une ponctuation ciblée. Tester explicitement scripts sans espaces, RTL, ponctuations et graphies avant de généraliser les résultats à 45 langues.
- **Profils et backend :** `LocalMemorizationService.getDueRecords` et `getAllMemorized` ignorent actuellement `profileId` ; `memorization-service-factory.ts` utilise une instance partagée. Acceptable comme limite du frontend jetable si elle est annoncée, mais une isolation par apprenant doit être définie et testée avant le mode famille réel.
- **Persistance :** le dépôt indique un fonctionnement frontend local ; les ports de dépôt sont un point de raccordement possible au futur backend, pas la preuve qu'une synchronisation ou une sécurité d'accès existe déjà.

## 2. Priorités et livrables

### P0 — Contrat de parcours et preuves, avant extension

**But :** conserver l'expérience existante et définir ce que signifie une tentative sans refondre prématurément l'application.

1. Cartographier les points d'entrée Accueil → sélection → atelier → notation → prochaine révision ; distinguer dans le modèle **passage**, **activité**, **tentative** et **session**.
2. Garder séparément : traduction et référence canoniques, type d'activité, indices utilisés, performance objective si calculable, appréciation subjective et identifiant de tentative. Ne pas traiter une note subjective comme un score objectif.
3. Définir une politique FSRS explicable : quelle action constitue une vraie révision, comment limiter les doubles notations d'un même exercice et comment utiliser la difficulté déclarée. Ne pas présumer qu'une formule combinant score et ressenti est scientifiquement validée ; conserver la possibilité de réviser ces règles.
4. Définir un jeu de tests de référence sur langues et scripts, y compris passages longs, retours arrière, échec/reprise, navigation clavier et lecteur d'écran.

**Critères de sortie :** un parcours frontend démontrable de bout en bout ; une seule mise à jour FSRS par tentative confirmée ; les résultats et la version biblique identifiés ; tests de non-régression sur les modes existants. Aucune garantie backend ou multi-onglets de production n'est revendiquée.

### P1 — Rappel utile et vérification transparente

**But :** obtenir une amélioration pédagogique visible sans multiplier les écrans.

1. **Passage → référence** : exercice distinct avec livre, chapitre et verset ; validation canonique et tolérance des alias documentée ; premier niveau guidé puis saisie libre. Les traductions restent explicitement identifiées.
2. **Écriture** : conserver le moteur existant et ajouter des réglages strict/tolérant explicites, des écarts lisibles et une comparaison de référence structurée. Pour chaque métrique, préciser son calcul ; ne pas présenter le score LCS actuel comme un pourcentage indépendant d'« ordre des mots ».
3. **Indices progressifs** : première lettre et aide sur demande, puis rappel sans indice. Utiliser une segmentation adaptée à la langue, avec repli honnête si elle n'est pas disponible.
4. **Phrase ou verset suivant** : exercice de transition reposant sur des frontières explicites ; tester les passages courts et longs.

**Critères de sortie :** tests de précision, ponctuation, graphies, références équivalentes et indices ; le ressenti reste visible et modifiable ; un résultat guidé n'est pas assimilé silencieusement à une récitation sans aide. Tester au minimum français, anglais, un script RTL et un script sans espaces avant extension.

### P2 — Reconstruire et première session recommandée

1. Ajouter **segments mélangés**, avec sélection successive accessible au clavier et au tactile ; réserver le mode mot par mot aux passages courts. Phrases mélangées et détection d'erreur suivent seulement si elles apportent une valeur observée.
2. Réutiliser la file FSRS existante pour le **quand** ; introduire un sélecteur explicable pour le **comment** : référence difficile → rappel de référence ; ordre difficile → reconstruction ; manque de données → exercice simple. Prévoir choix manuel, raisons visibles et repli stable.
3. Ne pas considérer `recommendedStrategy` ou les signaux de fatigue comme déjà branchés dans ce parcours. Tester leur alimentation et leur interprétation avant activation.
4. Afficher une estimation de durée comme estimation, non comme garantie ; limiter la charge et permettre de quitter/reprendre.

**Critères de sortie :** une session courte fonctionne sans choisir de mode ; on peut changer d'activité ; les règles ont des tests déterministes et ne transforment pas automatiquement des indices en maîtrise. Évaluer auprès d'utilisateurs avant de généraliser les recommandations.

### P3 — Collections et ancrage éditorial

1. Étendre les collections existantes : ajout/retrait de passages, ordre, lancement de session, état vide et progression calculée à partir des fiches réelles.
2. Préparer une petite collection « fondamentaux » revue humainement, avec références, contexte, traduction et provenance. « 80/20 » est un principe éditorial, pas une statistique ou une promesse spirituelle démontrée.
3. Proposer contexte et notes comme éléments facultatifs ; distinguer texte biblique, explications et interprétations, avec sources.
4. Mettre la comparaison de traductions au service de l'étude, sans changer silencieusement la traduction de mémorisation.

**Critères de sortie :** contenu vérifié et traçable, parcours de collection testable, droits confirmés pour les textes utilisés ; aucun quota de nouvelles fiches imposé contre la capacité de l'utilisateur.

### P4 — Audio, vidéo et backend famille

- **Audio :** commencer par enregistrement/réécoute et auto-évaluation, avec consentement, permissions, suppression et traitement clair des données. La reconnaissance automatique reste ultérieure.
- **Vidéo :** commencer, si souhaité, par une intégration officielle autorisée et optionnelle, attribution et validation des droits/conditions ; ne pas supposer qu'un timestamp autorise la copie ou la redistribution.
- **Backend et famille :** définir identité et isolation par profil, migrations, autorisations côté serveur, politique de conflit, mode hors ligne, reprise et temps réel. Tester la synchronisation sur plusieurs appareils et le traitement des suppressions ; ne pas transposer les garanties du stockage local à la production.

**Critères de sortie :** architecture et contrat de données approuvés ; tests d'accès croisés, offline/réconciliation et appareils réels ; politique de confidentialité et droits adaptés avant mise à disposition.

## 3. Proposition de navigation

- **Accueil :** une action « Commencer » menant à la session du jour, avec volume et durée estimés lorsque disponibles.
- **Collections :** personnelles et éditoriales, sans prétendre que les collections thématiques existent déjà.
- **Réviser :** mode recommandé et sélection manuelle. Les familles Rappeler, Reconstruire, Vérifier et Ancrer servent de catégories secondaires, pas d'obligation d'enchaîner toutes les étapes.
- **Explorer / Progression :** conserver les entrées pertinentes de l'application existante ; tester la navigation avant toute refonte globale.

Une session peut alterner les familles, mais n'a pas à inclure tous les modes. Éviter la confusion entre « mode » (activité), « famille » (objectif) et « session » (enchaînement).

## 4. Vérifications réalisées et limites

- Sur l'archive de `main` citée ci-dessus : `TZ=UTC npx vitest run` sur 7 suites ciblées (révélation, modes, comparaison, file, recommandation, intégration et pédagogie) : **96 tests réussis**. React Router a émis deux avertissements de compatibilité future.
- `npm run i18n:release-check` : **code 1**, 45 locales signalées sans preuve de revue humaine enregistrée.
- `node scripts/audit-playbook.mjs` : **43 PASS, 9 PARTIAL, 0 FAIL, 25 UNVERIFIABLE** ; résultat automatisé, pas audit manuel complet de l'interface.
- Dépendances installées sur l'archive avec `npm ci --ignore-scripts` et sans binaire Cypress ; modules natifs, builds signés, tests navigateur multi-appareils et suite complète non exécutés dans cet audit.
- Pas de vérification juridique indépendante des licences ni de validation pédagogique expérimentale. Les fonctions non inspectées ne sont pas déclarées absentes.
