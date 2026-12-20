# Design — Tuile de série

## Composition

- Libellé « Série » en petit texte.
- Valeur « 7 » en 44 px, unité « jours » en 16 px, même ligne.
- Unité en `text-text-muted`, poids semibold.
- Grille : 4 colonnes desktop, 2 colonnes mobile.

## Contrat visuel

Aucun changement de surface, de rayon, de padding ou de hiérarchie. L'unité est inline dans le chiffre, plus petite et plus discrète ; elle ne crée pas une seconde ligne. Aucune couleur littérale : `text-text-muted` et les jetons existants.

## Responsive

- 390 px : deux colonnes, tuile « Série 7 jours » lisible sans débordement.
- 1440 px : quatre colonnes, même hauteur de tuile.
- Le zoom 200 % ne doit pas couper l'unité.

## Mouvement

Aucun mouvement nouveau. Le chiffre et l'unité sont statiques.

## Interdits

- Pas de nouvelle clé i18n : `progress.days` est déjà traduite.
- Pas d'unité portée par la couleur seule.
- Pas de changement des autres tuiles.
