# Design — Séance de révision

## Composition

- Carte de verset avec référence, phase de mémoire et texte.
- Progression 1 / N, barre `role="progressbar"`.
- Avant révélation : bouton « Appuyez pour révéler », compteur visuel.
- Après révélation : grille de notation 2×2 sur mobile, 4 colonnes sur large.
- Chaque bouton : icône, libellé, intervalle en petit texte tabulaire.

## Contrat d'accessibilité

Le bouton de notation porte un `aria-label` composé du libellé et de
l'intervalle, par exemple « Bon — 22 j ». L'intervalle visible reste
`aria-hidden="true"` pour éviter une double annonce : il est déjà dans le nom
accessible.

## Jetons et responsive

- Aucune couleur en dur : `border-border`, `bg-surface`, `text-text-primary`,
  `text-text-muted`, `border-primary/50`.
- Cibles : `touch-target` et `min-h-12` sur les notations.
- La grille passe de `grid-cols-2` à `sm:grid-cols-4`.
- Aucun mouvement nouveau ; le mouvement réduit reste respecté.

## Ce qui ne change pas

Le moteur FSRS, les textes d'intervalle, la persistance et l'ordre des
notations ne sont pas modifiés.
