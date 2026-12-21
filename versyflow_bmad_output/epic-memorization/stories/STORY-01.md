# Story 01 — Chaque méthode de mémorisation ouvre la surface qui l'exécute

**ID** : MEM-METHOD-01
**Epic** : `epic-memorization`
**Priorité** : P0 — cœur produit
**Statut** : construite et vérifiée le 2026-12-19
**Estimation** : 0,5–1 jour
**Dépendances** : aucune ; l'atelier et la session existent déjà.

## Récit

En tant qu'utilisateur qui a choisi une méthode, je veux que l'écran suivant
pratique réellement cette méthode, afin que mon choix ait un sens et que je
puisse mémoriser comme je l'ai décidé.

## Contexte

La sonde du 2026-12-19 montre que « Masquage progressif », « Cartes » et
« Écriture » ouvrent tous `/memorization/session` avec le même geste
« Afficher le texte ». Le paramètre `strategy` est transmis mais jamais joué.
L'atelier, lui, implémente déjà les modes et note en FSRS.

## Critères d'acceptation

1. **AC1 — Table unique.** `app/memorization/start.tsx` n'écrit plus
   `/memorization/session` en dur ; il appelle
   `memorizationMethodTarget(method, coords)`.
2. **AC2 — Correspondance exacte.**
   - `progressive-masking` → `/memorization/workspace?mode=mask…`
   - `incremental-reveal` → `/memorization/workspace?mode=reveal…`
   - `active-recall` → `/memorization/session?strategy=active-recall…`
   - `flashcard` → `/memorization/workspace?mode=cards…`
   - `recall-writing` → `/memorization/workspace?mode=write…`
   - `smart-masking` → `/memorization/workspace?mode=mask…`
3. **AC3 — Coordonnées conservées.** L'URL cible contient `bookId`, `chapter`,
   `translationId` et la sélection de versets (`verses` pour l'atelier,
   `verseStart`/`verseEnd` pour la session).
4. **AC4 — Plages.** Un verset `16` produit `verses=16` ; une plage `16-17`
   produit `verses=16-17` (et `verseStart=16&verseEnd=17` pour la session).
5. **AC5 — Rappel actif.** Seul `active-recall` ouvre la session planifiée ;
   elle conserve son écran de confirmation et sa notation FSRS.
6. **AC6 — Repli sûr.** Une méthode inconnue retombe sur le rappel actif sans
   crash ; une méthode connue ne retombe jamais silencieusement sur une autre.
7. **AC7 — Copie honnête.** La description FR/EN du masquage progressif décrit
   les paliers réels de l'atelier, pas « du dernier au premier ».
8. **AC8 — Tests.** Test unitaire de la table (six méthodes, un verset, une
   plage, traduction) ; test d'écran mis à jour pour chaque radio ;
   `npm run typecheck`, `npm run lint`, `npm test` passent.
9. **AC9 — Preuve navigateur.** Six méthodes × 390/1440 px × clair/sombre :
   URL cible, repère de surface, action principale, zéro `pageerror`, zéro
   erreur console, zéro débordement horizontal. Parcours « Cartes » complet
   avec notation et rechargement.
10. **AC10 — Contraintes Playbook.** Aucune couleur en dur, un seul `h1` par
    écran, cibles ≥ 48 px, focus visible, mouvement réduit respecté.

## Notes d'implémentation

- Nouveau module `src/services/memorization-method-route.ts` :
  - type `MemorizationMethod`, `MemorizationMethodCoords`,
    `MemorizationMethodTarget` ;
  - `isMemorizationMethod(value)` ;
  - `memorizationMethodTarget(method, coords)` ;
  - construction d'URL avec `URLSearchParams`, aucun import React.
- `app/memorization/start.tsx` :
  - lit `translationId` depuis `useSettingsStore` (défaut `lsg`) ;
  - remplace la construction manuelle par `navigate(target.href)` ;
  - conserve l'aperçu réel et l'état désactivé du bouton.
- `src/i18n/locales/fr.ts` et `en.ts` :
  - `memory.methodProgressiveDesc` = « Les mots se masquent par paliers ;
    retrouvez-les dans les cases. » / « Words are masked in stages; fill them
    back in the boxes. »
- Tests :
  - `tests/design/memorization-method-route.test.ts` (table pure) ;
  - `tests/design/practice-playbook.test.tsx` (chaque radio → URL attendue).
- Preuve :
  - `validation/memorization-methods/check.mjs` ;
  - résultats et captures dans `validation/memorization-methods/` et
    `versyflow_bmad_output/epic-memorization/evidence/`.

## Hors périmètre

- Redirection des anciens liens de session portant une autre stratégie.
- Nom de la méthode dans l'en-tête de l'atelier.
- Écran de confirmation après une séance dans l'atelier.
- Refonte visuelle de l'atelier ou de la session.
- Appareils natifs, lecteurs d'écran, 45 langues, Verse Moments.

## Définition de fini

- Les dix critères sont satisfaits et vérifiés.
- La matrice navigateur est verte et archivée.
- Le test d'écran existant ne décrit plus l'ancien comportement.
- Aucune régression sur les tests de mémorisation, de révision et de navigation.
- La revue BMad (code + UX) est faite et les suites sont notées.


## Résultat (2026-12-19)

- Table `src/services/memorization-method-route.ts` ajoutée.
- `app/memorization/start.tsx` route les six méthodes ; plus de route codée en
  dur vers la session.
- Copie FR/EN du masquage progressif corrigée.
- Tests : `tests/design/memorization-method-route.test.ts` et mise à jour de
  `tests/design/practice-playbook.test.tsx`.
- Typecheck : OK. Lint : 0 erreur (831 avertissements préexistants).
- Suite complète : **303 fichiers / 2 561 tests**, 0 échec.
- Build : OK.
- Preuve navigateur : **24/24** méthodes (390/1440 × clair/sombre), plus le
  parcours Cartes avec notation et rechargement. Résumé :
  `validation/memorization-methods/summary.json`.
