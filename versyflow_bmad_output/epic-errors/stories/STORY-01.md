# Story 01 — La page 404 annonce son titre

**ID** : ERROR-01
**Epic** : `epic-errors`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur qui suit un lien cassé, je veux que l'onglet et le lecteur d'écran annoncent la page d'erreur, afin de comprendre où je suis et de revenir.

## Critères d'acceptation

- La page 404 expose un `h1` « Cette page n'existe pas ».
- `document.title` vaut « Cette page n'existe pas — VersyFlow ».
- Le titre précédent est restauré au démontage.
- « Retour à l'accueil » pointe vers `/tabs/home`.
- Aucun changement visuel, aucune nouvelle clé i18n, aucun réseau, aucune donnée, aucune migration.
- Un test et une preuve navigateur couvrent le comportement.

## Implémentation

- `app/+not-found.tsx` : effet `document.title` avec restauration.
- `tests/design/not-found-title.test.tsx` : `h1`, lien, titre.
- `validation/errors-audit/check.mjs` : 4 combinaisons.

## Résultat

- Test : **1/1**.
- Navigateur : **4/4** ; titre « Cette page n'existe pas — VersyFlow » ; reprise `/tabs/home`.
- Suite complète : **305 fichiers / 2 576 tests**, 0 échec.
