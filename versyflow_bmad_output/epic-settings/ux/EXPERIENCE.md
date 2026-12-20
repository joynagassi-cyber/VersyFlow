# Expérience — Réglages

## Persona et intention

Marie règle la taille et la longueur de lecture. Elle voit « 45 ch » et « 0.010 em ». Un lecteur d'écran doit entendre la même chose, pas un nombre nu.

## Parcours

1. Réglages → Apparence.
2. Onglet Texte.
3. Curseur « Longueur de ligne » : la valeur visible et annoncée est « 45 ch ».
4. Curseur « Interlettrage » : la valeur visible et annoncée est « 0.010 em ».
5. Les autres onglets et réglages ne changent pas.

## États

- **Succès** : les curseurs affichent et annoncent la même valeur avec unité.
- **Chargement / erreur** : gérés par l'écran Apparence existant.
- **Limite** : les bornes et le pas restent ceux du curseur.

## Accessibilité

- `aria-label` porte le nom du réglage.
- `aria-valuetext` porte la valeur visible avec son unité.
- Le texte visible reste la source de vérité ; aucune information par la couleur seule.
- La cible du curseur reste de 48 px de haut.

## Preuve attendue

Un lecteur d'écran annonce « Longueur de ligne, 45 ch » et « Interlettrage, 0.010 em ». La preuve navigateur compare `aria-valuetext` au texte visible.
