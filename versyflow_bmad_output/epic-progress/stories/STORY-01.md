# Story 01 — La série affiche et annonce son unité

**ID** : PROGRESS-01
**Epic** : `epic-progress`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur qui suit sa régularité, je veux lire « 7 jours » et non « 7 », afin de comprendre immédiatement ce que la série mesure.

## Critères d'acceptation

- La quatrième tuile affiche « Série » et la valeur « 7 jours ».
- Le nom accessible contient le libellé et l'unité : « Série 7 jours ».
- Les vraies données affichent « Série 0 jours » (ou la valeur réelle) avec l'unité.
- Les trois autres tuiles ne changent pas.
- La grille reste 4 colonnes desktop / 2 colonnes mobile, sans débordement.
- Aucune nouvelle clé i18n : `progress.days` est réutilisée.
- Aucun réseau, aucune donnée, aucune migration.
- Un test de contrat et une preuve navigateur couvrent le comportement.

## Implémentation

- `app/(tabs)/progress.tsx` : `unit: t('progress.days', 'jours')`, rendu inline.
- `tests/design/demo-progress.test.ts` : contrat de l'unité.
- `validation/progress-audit/check.mjs` : 4 combinaisons × démo.

## Résultat

- Contrat : **2/2**.
- Navigateur : **4/4** ; « Série 7 jours » ; aucun débordement, aucune erreur console.
- Suite complète : **304 fichiers / 2 573 tests**, 0 échec.
