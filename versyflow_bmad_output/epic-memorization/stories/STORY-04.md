# Story 04 — Une fin de séance dans l'atelier

**ID** : MEM-METHOD-04
**Epic** : `epic-memorization`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur qui a noté tous les versets d'un passage, je veux voir
la séance se clore et retrouver la prochaine échéance, afin de savoir que mon
travail est enregistré.

## Critères d'acceptation

- Chaque notation réussie d'un verset est mémorisée dans l'état de la séance.
- L'ancre de découverte de `ModeReveal` n'est pas comptée comme une notation.
- Quand tous les versets sont notés, un bandeau `role="status"` apparaît avec
  « Passage terminé ! » et une action « Continuer ».
- « Continuer » ouvre `/memorization/confirm` avec la référence et l'intervalle
  FSRS réel ; aucune échéance n'est inventée.
- Le confirm accepte `interval` (atelier) et `scheduledDays` (session).
- Le bandeau reste accessible et sans débordement à 390/1440 px.

## Implémentation

- `ratedVerseNumbers` + `handleRate` dans `app/memorization/workspace.tsx`.
- `ConfirmState.scheduledDays` dans `app/memorization/confirm.tsx`.

## Résultat

- Navigateur : **cartes/fin PASS** ; le confirm affiche « Prochaine révision »
  et un intervalle réel.
- Suite complète : **303 fichiers / 2 565 tests**, 0 échec.
