# Story 02 — Les anciens liens de session retrouvent leur méthode

**ID** : MEM-METHOD-02
**Epic** : `epic-memorization`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur qui rouvre un ancien lien de session, je veux retrouver
la méthode que j'avais choisie, afin de ne pas retomber sur un rappel générique.

## Critères d'acceptation

- Un lien `/memorization/session?strategy=flashcard…` redirige vers
  `/memorization/workspace?...&mode=cards&method=flashcard`.
- `progressive-masking`, `incremental-reveal`, `recall-writing` et
  `smart-masking` suivent la même table.
- `active-recall` reste dans la session planifiée.
- Une stratégie absente ou inconnue reste dans la session, sans crash.
- La redirection utilise `replace` pour ne pas polluer l'historique.
- Les coordonnées (`bookId`, `chapter`, `verseStart`, `verseEnd`,
  `translationId`) sont conservées.

## Implémentation

- `sessionStrategyRedirect(method, coords)` dans
  `src/services/memorization-method-route.ts`.
- `app/memorization/session.tsx` rend `<Navigate replace />` avant chargement
  si la méthode est connue et non active.

## Résultat

- Tests unitaires : 3 cas (redirection, rappel actif, inconnu).
- Navigateur : **6/6 anciens liens** conformes, `active-recall` inclus.
- Aucun `pageerror`, aucune erreur console, aucun débordement.
