# Suite globale — correction des contrats de contrôle

Date : 25 novembre 2026. Suite des trois fichiers en échec relevés dans `AUDIT-FORMULAIRES-FAMILLE.md`.

## Corrections apportées

### Inventaire des routes : un seul moteur de tests

`scripts/design/route-inventory.test.mjs` importait `test` depuis `node:test` alors que `vitest run` le collectait. Ses assertions s’exécutaient dans un autre moteur, puis Vitest signalait l’absence de suite. Il utilise désormais `test` de Vitest, comme le reste de la campagne. Les deux assertions existantes (routes imbriquées/multilignes et exclusion des faux éléments) sont conservées.

### Isolation du laboratoire : contrôler la structure JSX

Le contrôle de production cherchait littéralement `<Route path=…` sur une ligne et calculait la proximité textuelle d’une garde. Le JSX formaté sur plusieurs lignes faisait échouer cette recherche alors que la garde était présente.

Le test inspecte maintenant l’AST TypeScript : il exige exactement une route de laboratoire et une garde `import.meta.env.DEV` dans l’ascendance effective d’un opérateur `&&`. Il vérifie aussi l’import paresseux du laboratoire sous garde DEV. Les contre-exemples couvrent une route non gardée, une garde voisine sans rapport, un commentaire, un opérateur `||` et une condition qui peut être vraie en production. Le contrôle ne se satisfait donc plus d’une simple proximité textuelle.

Ce contrôle de source n’est pas présenté comme une analyse exhaustive de sécurité du bundle ou du graphe d’imports.

### Traductions : mieux mesurer, sans dissimuler le dépassement

Le test intitulé « aucune clé orpheline » ne prouvait pas cette propriété : il comparait simplement le nombre de clés déclarées à un inventaire regex partiel. Le seuil de **125 % reste inchangé**.

Un collecteur AST complète maintenant les références indirectes : littéraux de tableaux/propriétés et templates utilisés directement comme premier argument d’un appel de traduction. Les dictionnaires eux-mêmes sont exclus. Les templates ordinaires de construction de chemins ou de clés internes ne sont pas utilisés pour gonfler le dénominateur. Des tests vérifient ces distinctions et l’exclusion des commentaires.

**Le budget reste en échec** : 1 961 clés FR déclarées pour 1 549 références potentielles, soit 126,60 %, au-dessus de 125 %. L’inventaire détaillé contient 412 candidates non référencées dans `validation/test-contracts/key-references.json`. Il ne s’agit pas de 412 suppressions autorisées : des accès dynamiques peuvent échapper à ce collecteur et une référence statique ne prouve pas qu’un texte est réellement affiché.

Aucune traduction n’a été supprimée pour faire passer le ratio. Les contrôles d’existence des clés en FR et EN restent actifs. Le nom du test décrit désormais honnêtement le budget mesuré.

## Vérifications

TypeScript et ESLint ciblé réussis. Aucun code produit ni style d’écran n’a été changé dans ce lot. Le build navigateur et ses captures ne sont donc pas revendiqués comme nouvellement exécutés.

Suite globale finale, `npx vitest run` : **236 fichiers réussis, 1 fichier en échec ; 2 039 tests réussis, 1 test en échec**, en 207,78 s. L’unique échec est le budget de références de traduction décrit ci-dessus. Les deux tests d’inventaire de routes sont maintenant effectivement comptabilisés par Vitest. La suite design conserve ses 804 tests réussis dans cette exécution globale. `git diff --check` réussit également.

## Suite ouverte

- Examiner les candidates de traduction par famille de fonctionnalités, avec vérification des accès dynamiques avant toute suppression.
- Poursuivre l’audit des états et contenus des écrans ; ces corrections de tests ne ferment aucune nouvelle ligne du registre des 92 écrans.
- Un contrôle source complémentaire a relevé que les résultats de défi affichent encore un bloc « Badge d’équipe » et un bonus fixe. Le lien entre ce bloc et une récompense effectivement persistée doit être vérifié ; les corrections des formulaires ne suffisent pas à certifier les récompenses de l’écran de résultats.
