# Story 01 — Le verset introuvable est annoncé

**ID** : ERROR-02
**Epic** : `epic-errors-verse`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur qui suit un lien vers un verset absent, je veux entendre que ce verset n'est pas disponible, afin de comprendre pourquoi il manque et de continuer ma lecture.

## Critères d'acceptation

- Un `?verse=` absent du chapitre affiche « Verset non disponible dans cette traduction ».
- Le message est dans `role="status"` avec `aria-live="polite"`.
- Le chapitre reste visible et le bouton retour reste disponible.
- Un chapitre introuvable porte aussi `role="status"`.
- Aucune nouvelle clé i18n, aucun réseau, aucune donnée, aucune migration.
- Un test et une preuve navigateur couvrent le comportement.

## Implémentation

- `src/components/bible/ContinuousBibleReader.tsx` : `initialVerseMissing`, message inline, retour inchangé.
- `tests/design/verse-not-found.test.ts` : contrat de la région de statut.
- `validation/errors-verse-audit/check.mjs` : 4 combinaisons.

## Résultat

- Test : **1/1**.
- Navigateur : **4/4** ; message annoncé, chapitre Jean 3, retour disponible.
- Suite complète : **306 fichiers / 2 577 tests**, 0 échec.
