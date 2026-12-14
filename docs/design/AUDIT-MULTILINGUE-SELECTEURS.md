# Audit des sélecteurs et poursuite de la revue multilingue

## Correction du défaut signalé

La capture montrait le menu natif du système ouvert depuis « Active version language ». Ce contrôle appartenait à `app/comparison/translation.tsx` : il n’était pas couvert par la précédente vérification de la fenêtre « Ajouter une version ».

Il est remplacé par `LanguageChoice`, construit sur les composants Dialog/Input et les icônes du design system déjà présents :

- déclencheur d’au moins 48 px, texte normal et traduit, couleurs du thème ;
- fenêtre limitée à 480 px de large et 680 px de haut, toujours bornée par le viewport ;
- recherche visible hors de la zone de défilement, recherche insensible aux accents par code/nom localisé/nom connu ;
- choix sélectionné explicite, fermeture par Échap, piège de focus et retour au déclencheur via le Dialog partagé ;
- retour au choix automatique, y compris après une recherche sans résultat ;
- langues localisées par Intl.DisplayNames plutôt qu’une liste en capitales ;
- regroupement canonique des codes ISO et anciennes étiquettes françaises du catalogue : `fr` et `Français` ne créent plus deux groupes différents. Danois/Latin/Suédois/Tagalog/Ukrainien sont également reconnus, même sans être proposés comme langues d’interface.

Le choix n’altère pas la langue de l’interface ni la traduction Bible persistée : il change le groupe de versions comparées comme auparavant. La géométrie du squelette de cette route a été relevée à nouveau aux quatre largeurs après le changement.

Le dernier `select` natif visible repéré dans les composants produit, celui du verset analysé dans `ForgettingCurve`, utilise désormais le Select Radix partagé. Les sélecteurs techniques cachés créés par Radix ne sont pas des menus système visibles. L’atelier de développement conserve son contrôle technique.

## Campagnes exécutées

### Sélecteur de comparaison : 6 cas navigateur

| Largeur | Interface   | Thèmes          |
| ------- | ----------- | --------------- |
| 320 px  | arabe / RTL | clair et sombre |
| 390 px  | français    | clair et sombre |
| 1440 px | anglais     | clair et sombre |

Chaque cas vérifie : fenêtre entièrement dans le viewport, absence de select natif dans la fenêtre, recherche « anglais », sélection effective, fermeture Échap, retour du focus, recherche vide de résultats et retour au choix automatique. Captures `validation/audit-multilingual/picker-*.png` ; résultats `language-picker.json`. Cette campagne a été rejouée après le dernier build du contrôle.

### Matrice initiale de routes : 285 passages

`audit-route-matrix.cjs` parcourt 95 URL/scénarios dans trois configurations : 390 FR clair, 1440 EN sombre, 320 AR sombre. Les routes dynamiques sont concrétisées avec un livre/chapitre connu ou un identifiant volontairement absent pour les membres/défis. Un scénario de comparaison contient Jean 3:16. Les trois combinaisons ne constituent pas le produit cartésien de toutes les langues, thèmes et largeurs.

Résultat des contrôles exécutés :

- 0 exception JavaScript relevée ;
- 0 débordement horizontal documentaire ;
- 0 clé brute détectée par le motif de clés surveillé ;
- direction `ltr` en FR/EN et `rtl` en AR ;
- aucun cas avec plusieurs h1 visibles selon le filtre utilisé.

**16 redirections par configuration** sont consignées dans le JSON, soit 48 des 285 passages. En particulier les 7 routes d’onboarding redirigent vers l’accueil avec le compte marqué onboardé : elles ne prouvent pas le rendu de l’onboarding. Les autres comprennent les anciennes routes Bible, l’alias Profil et quelques alias métier. Les 237 passages sans changement de pathname ne sont pas 237 écrans uniques et ne certifient pas les interactions de chacun.

Après correction du Select de courbe mémoire et de la normalisation des langues, 15 recontrôles ont été exécutés : Progression, Maîtrise, Analytics, Historique et Comparaison avec référence, dans les trois configurations. Aucun problème mesuré. Fichiers `rechecks.json` / `rechecks-summary.json`.

### États dynamiques Collections : 6 cas navigateur

FR 390 / EN 1440 / AR 320 :

- stockage volontairement corrompu → alerte visible → réessai → données corrompues conservées (pas d’effacement silencieux) ;
- stockage vide → création avec nom long / arabe → sauvegarde → tentative de doublon → alerte visible.

Aucun débordement documentaire sur ces six cas. Les écritures sont locales au navigateur de test, dans son espace mock. Les tests de composants existants vérifient également l’échec d’écriture avec conservation de la saisie ; ce scénario n’est pas déclaré testé en navigateur ici.

### Tests et build

- 3 nouveaux tests de composant pour le sélecteur : normalisation, déduplication/recherche/sélection, recherche sans résultat et automatique.
- 2 tests du parseur de routes : JSX multiligne, imbrication, gardes sans chemin, routes absolues, commentaires et éléments JSX imbriqués.
- Campagne design complète : **112 fichiers / 768 tests réussis**. Un premier passage avait révélé un faux positif du contrôle statique de boutons : il reconnaissait `Dialog.Trigger asChild` mais pas l’alias partagé `DialogTrigger asChild`. L’équivalence a été ajoutée ; le comportement est couvert par les tests de clic et navigateur, sans ajout d’un gestionnaire artificiel.
- TypeScript et lint ciblé réussis ; build mock réussi ; diff-check réussi.
- Audit heuristique global : 43 PASS, 9 PARTIAL, 25 UNVERIFIABLE. Ce n’est pas une certification visuelle.

## Fiabilisation de l’inventaire

Deux scripts supposaient que les attributs `<Route>` tenaient sur une ligne. Depuis le formatage multiligne, ils signalaient à tort des écrans/parcours absents. Ils lisent désormais l’AST JSX avec TypeScript, sans dépendance ajoutée :

- `screen-coverage.mjs` : **60/60 prototypes rattachés** à une destination existante ;
- `journey-inventory.mjs` : **16/16 parcours rattachés** à routes/fichiers/tests selon ses critères statiques ;
- 101 chemins déclarés détectés, avant retrait des parents, alias et routes techniques.

Ces résultats prouvent une correspondance structurelle, pas la réussite métier de tous les parcours.

## Ce qui reste ouvert — ne pas transformer l’inventaire en certification

`REGISTRE-92-ECRANS.md` liste les **92 fichiers TSX de `app/` : 86 candidats écran, 2 coquilles et 4 ateliers techniques**. Les redirections ne sont pas des écrans indépendants. Le registre indique explicitement les preuves encore manquantes pour les états, langues et contenus.

L’audit statique `audit-screens.mjs` a aussi été exécuté. Son auto-test signale encore trois mutations mal reconnues ; ses scores ne doivent donc pas être utilisés comme validation des cinq états. Ses alertes Collections/Mémorisation/Profil exigent une revue contextuelle : Collections possède des branches `status === 'loading'` / erreur, Mémorisation possède une branche `failed`, et Profil est désormais une redirection. Ces faux diagnostics ne sont pas corrigés en ajoutant des états inutiles dans l’interface.

Restent notamment à exercer systématiquement : onboarding non terminé, authentification réelle, hors ligne / réseau lent / reconnexion, échecs des services distants, familles et défis réellement remplis, données très volumineuses, traductions Bible chargées à distance, variantes de polices et de tailles, et **toutes** les langues d’interface. La recherche de clés brutes ne détecte pas tous les replis en anglais, les traductions approximatives ni tous les glyphes manquants. Les captures arabes du navigateur sandbox ne constituent pas une certification typographique sur appareils physiques.

## Reproduction

```sh
# Build stable servi sur 3000 ; ne pas reconstruire pendant une campagne.
npm run build:mock
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/audit-route-matrix.cjs
LD_LIBRARY_PATH=/tmp/al2023/lib node docs/design/validation/audit-multilingual/language-picker.cjs
LD_LIBRARY_PATH=/tmp/al2023/lib node docs/design/validation/audit-multilingual/collection-states.cjs
node --test scripts/design/route-inventory.test.mjs
node scripts/screen-coverage.mjs
node scripts/journey-inventory.mjs
npx vitest run tests/design
```
