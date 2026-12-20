# Design — Page 404

## Composition

- Logo, « 404 » décoratif, `h1`, explication, bouton de retour.
- Aucun changement de surface, de typographie ou d'espacement.

## Contrat visuel

Le titre du document n'a pas de rendu visuel ; il porte l'identité de la page aux onglets et aux technologies d'assistance. Le `h1` reste la source visible.

## Responsive

- 390 px : contenu centré, aucun débordement.
- 1440 px : même composition.
- Le zoom 200 % ne coupe pas le titre.

## Interdits

- Pas de nouveau titre visible.
- Pas de nouvelle clé i18n : `notFound.title` existe.
- Pas de titre qui reste après le démontage.
