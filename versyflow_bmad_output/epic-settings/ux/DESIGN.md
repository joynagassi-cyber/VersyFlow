# Design — Curseurs de confort

## Composition

- Libellé à gauche, valeur visible à droite.
- Curseur natif `input[type=range]`, hauteur 48 px.
- Valeur visible : « 45 ch », « 0.010 em ».

## Contrat visuel

Aucun changement de surface, de typographie ou d'espacement. `aria-valuetext` reprend exactement le texte de `.appearance-slider-value` ; le rendu reste identique.

## Responsive

- 390 px : libellé et valeur tiennent sur une ligne ; aucun débordement.
- 1440 px : même disposition.
- Le zoom 200 % ne coupe pas l'unité.

## Interdits

- Pas de valeur annoncée différente de la valeur visible.
- Pas de nouvelle clé i18n.
- Pas de couleur pour porter l'unité.
