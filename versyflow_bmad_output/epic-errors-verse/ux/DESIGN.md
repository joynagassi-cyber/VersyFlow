# Design — Message verset introuvable

## Composition

- Message au-dessus du manuscrit, aligné avec la marge de lecture.
- Texte secondaire `text-sm text-text-muted`.
- Aucun nouveau panneau, aucune nouvelle couleur.

## Contrat visuel

Le chapitre reste la surface principale. Le message est une note discrète, pas une page d'erreur plein écran. Le retour reste dans l'en-tête existant.

## Responsive

- 390 px : le message tient sur une ligne ou deux, sans débordement.
- 1440 px : même position, même mesure.
- Le zoom 200 % ne coupe pas le message.

## Interdits

- Pas de toast qui disparaît avant lecture.
- Pas de redirection automatique qui efface le chapitre.
- Pas de nouvelle clé i18n : `errors.verseNotFound` existe.
