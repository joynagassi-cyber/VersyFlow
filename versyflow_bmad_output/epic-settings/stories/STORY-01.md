# Story 01 — Les curseurs de confort annoncent leur valeur

**ID** : SETTINGS-01
**Epic** : `epic-settings`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur d'un lecteur d'écran, je veux entendre la valeur et l'unité du curseur, afin de régler ma lecture sans deviner.

## Critères d'acceptation

- Chaque curseur de l'onglet Texte expose `aria-valuetext`.
- La valeur annoncée est identique à la valeur visible (« 45 ch », « 0.010 em »).
- Le libellé reste porté par `aria-label`.
- Les bornes, le pas et la valeur numérique ne changent pas.
- Aucune nouvelle clé i18n, aucun réseau, aucune donnée, aucune migration.
- Un test Réglages et une preuve navigateur couvrent le comportement.

## Implémentation

- `app/settings/appearance.tsx` : `aria-valuetext={display}` sur `SliderRow`.
- `tests/design/settings-playbook.test.tsx` : contrat valeur visible = valeur annoncée.
- `validation/settings-audit/check.mjs` : 4 combinaisons.

## Résultat

- Test : **14/14**.
- Navigateur : **4/4** ; « 45 ch | 0.010 em » ; aucun débordement, aucune erreur console.
- Suite complète : **304 fichiers / 2 575 tests**, 0 échec.
