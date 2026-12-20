# Expérience — Cas d'erreur

## Persona et intention

Marie suit un lien cassé. Elle voit « Cette page n'existe pas » et peut revenir à l'accueil. Son onglet et son lecteur d'écran doivent annoncer la même chose.

## Parcours

1. Lien inconnu → route attrape-tout.
2. La page affiche le `h1` « Cette page n'existe pas ».
3. Le titre du document devient « Cette page n'existe pas — VersyFlow ».
4. « Retour à l'accueil » mène à `/tabs/home`.
5. Le titre précédent est restauré quand on quitte la page.

## États

- **Erreur** : titre explicite, `h1`, explication, reprise.
- **Retour** : la navigation vers l'accueil restaure le titre de l'application.
- **Chargement** : non applicable ; la page est statique.

## Accessibilité

- Le `h1` et le titre du document disent la même chose.
- La marque reste dans le titre.
- La reprise est un lien nommé « Retour à l'accueil ».
- Aucune information portée par la couleur seule.

## Preuve attendue

Un lecteur d'écran ou un onglet lit « Cette page n'existe pas — VersyFlow » ; le lien de reprise pointe vers `/tabs/home`.
