# Story 03 — La méthode choisie reste visible dans l'atelier

**ID** : MEM-METHOD-03
**Epic** : `epic-memorization`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant qu'utilisateur arrivé dans l'atelier, je veux voir le nom de la méthode
que j'ai choisie, afin de distinguer notamment le masquage progressif du
masquage adaptatif.

## Critères d'acceptation

- L'URL de l'atelier porte `method=<stratégie>`.
- Un libellé localisé apparaît dans l'en-tête, avec `data-method-label` pour la
  preuve.
- Le libellé ne dépend pas de la couleur seule ; il est lisible à 390 et
  1440 px.
- Les six méthodes ont une clé de libellé dans
  `MEMORIZATION_METHOD_LABEL_KEYS`.

## Implémentation

- `method` ajouté par `memorizationMethodTarget`.
- `MEMORIZATION_METHOD_LABEL_KEYS` dans le service de routage.
- `ShellHeader` de `app/memorization/workspace.tsx` reçoit `methodLabel`.

## Résultat

- Tests : clés de libellé et URL `method` couvertes.
- Navigateur : **24/24** combinaisons affichent le libellé attendu.
