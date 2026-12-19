# Story 01 — La recherche de livre comprend noms, abréviations et codes

**ID** : BIBLE-01
**Epic** : `epic-bible-navigation`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'étudiant qui connaît les abréviations de sa Bible, je veux taper « Gn », « Mt » ou « JHN » et trouver le livre, afin de ne pas dépendre du nom complet ni du code interne.

## Critères d'acceptation

- `Gn` trouve Genèse ; `Mt` trouve Matthieu ; `Jn` trouve Jean.
- `JHN` trouve Jean ; `MRK` trouve Marc ; `JOH` trouve Jean.
- `genese` trouve Genèse (casse et accents ignorés).
- `Jean` renvoie Jean, 1 Jean, 2 Jean et 3 Jean ; `1 Jean` ne renvoie que 1 Jean.
- `Jn` ne renvoie pas les épîtres (pas de faux positif via `1JN`).
- Le nombre de résultats positifs est annoncé dans une région `role="status"`.
- L'état vide « Aucun livre trouvé » reste annoncé et actionnable.
- Aucun nouveau réseau, aucune donnée, aucune migration, aucune nouvelle clé i18n.
- Un test unitaire et une preuve navigateur couvrent le comportement.

## Implémentation

- `src/domains/bible/book-search.ts` : `normalizeBookSearch`, `filterBibleBooks`.
- `app/bible/explorer.tsx` : filtre remplacé, région `role="status"` avec `bible.bookCount`.
- `tests/unit/bible-book-search.test.ts` : 6 tests.
- `validation/bible-audit/check.mjs` : 4 combinaisons × 6 requêtes.

## Résultat

- Unitaire : **6/6**.
- Navigateur : **4/4** ; annonces « 1 livre » / « 4 livres » ; aucun débordement, aucune erreur console.
- Suite complète : **304 fichiers / 2 572 tests**, 0 échec.
