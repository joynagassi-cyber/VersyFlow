# Design — Contrôle du récit d'accueil

## Composition

- Bouton « Mettre en pause » / « Reprendre » dans la barre du haut, à droite.
- Même matériau que les liens fantômes existants (`wfs-ghost`).
- Cible tactile `touch-target`, hauteur 42 px.
- Barre de progression : animation figée pendant la pause.

## Contrat visuel

Aucune nouvelle surface, aucun nouveau couleur. Le bouton est du texte, pas une icône seule. Le libellé change avec l'état ; `aria-pressed` porte l'état aux technologies d'assistance.

## Responsive

- 390 px : la barre garde la marque et le bouton ; aucun débordement.
- 1440 px : le bouton reste à droite de la barre.
- Le zoom 200 % ne doit pas couper le libellé.

## Mouvement

La pause fige l'animation de la barre ; la reprise la relance depuis la scène courante. Aucun mouvement nouveau.

## Interdits

- Pas de bouton icône sans nom.
- Pas de nouvelle clé i18n dans les 45 locales : la copie est dans `welcome-copy`.
- Pas de saut au début lors de la reprise.
