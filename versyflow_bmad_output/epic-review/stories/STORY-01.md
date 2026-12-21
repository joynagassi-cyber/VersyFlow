# Story 01 — Chaque notation annonce son intervalle

**ID** : REVIEW-01
**Epic** : `epic-review`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur de lecteur d'écran, je veux entendre l'intervalle de
chaque notation, afin de choisir en connaissance de cause.

## Critères d'acceptation

- Les quatre boutons exposent un nom accessible contenant le libellé et
  l'intervalle calculé par `buildRatingPreviews`.
- L'indice visuel reste affiché et n'est pas la seule source de l'intervalle.
- Le nom accessible n'est jamais réduit au seul libellé.
- La grille reste 2×2 sur mobile et 4 colonnes sur large, sans débordement.
- Aucun changement du moteur FSRS, de la persistance ou de l'ordre des choix.
- Un test composant et une preuve navigateur couvrent le comportement.

## Implémentation

- `app/review/session.tsx` : `aria-label={`${label} — ${hint}`}`.
- `tests/design/practice-playbook.test.tsx` : test d'accessibilité et regex sur
  les noms existants.
- `validation/review-audit/check.mjs` : preuve navigateur.

## Résultat

- Navigateur : **4/4** combinaisons, noms « À revoir — 10 min »,
  « Difficile — 17 j », « Bon — 22 j », « Facile — 1 mois ».
- Test ciblé : 9/9 dans `practice-playbook.test.tsx`.
- Aucune erreur console, aucun débordement.
