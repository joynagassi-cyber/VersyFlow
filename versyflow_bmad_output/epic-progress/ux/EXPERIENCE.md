# Expérience — Suivi de Progression

## Persona et intention

Marie veut savoir si sa régularité tient. La tuile « Série » doit dire **7 jours**, pas seulement **7**. Le chiffre seul oblige à deviner l'unité ; l'unité rend la lecture immédiate et annonçable.

## Parcours

1. Onglet Progression → quatre chiffres (versets, maîtrisés, à réviser, série).
2. Lecture de la série : « 7 jours ».
3. Tendance hebdomadaire, maîtrise, prochaine révision.
4. Statistiques détaillées à la demande.

## États

- **Chargement** : squelette de la grille.
- **Vide** : « Votre progression commence ici » + Commencer.
- **Erreur** : statistiques indisponibles + Réessayer.
- **Succès** : quatre tuiles, série avec unité.
- **Démo** : données fictives, série « 7 jours », notice annoncée.

## Accessibilité

- Le nom accessible de la tuile contient le libellé et l'unité : « Série 7 jours ».
- L'unité est du texte, pas une couleur ni une icône seule.
- Le chiffre reste à 44 px, l'unité à 16 px ; la grille ne déborde pas à 390 px.
- La notice de démo reste `role="status"`.

## Preuve attendue

Un lecteur d'écran doit entendre « Série 7 jours ». La preuve navigateur vérifie la tuile à 390 et 1440 px, en clair et en sombre.
