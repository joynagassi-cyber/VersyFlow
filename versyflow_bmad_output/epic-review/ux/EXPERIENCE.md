# Expérience — Révision FSRS

## Persona et intention

Marie revient réviser. Elle veut savoir, avant de choisir une notation, ce que
chaque choix fera à sa prochaine échéance. L'écran doit rendre cette
conséquence lisible et annonçable, pas seulement décorative.

## Parcours

1. File de révision : 5 versets dus, avec une reprise douce de 4 versets.
2. Séance : une carte, un compteur, une révélation manuelle ou automatique.
3. Après révélation : quatre notations, chacune avec son intervalle.
4. Notation : sauvegarde, retour visuel, carte suivante ou bilan.

## États

- **Chargement** : squelette de séance.
- **Erreur** : message de lecture, action « Réessayer ».
- **Vide** : « Tout est à jour », retour à la file.
- **Succès** : intervalle affiché après notation.
- **Limite** : sauvegarde échouée, action « Réessayer » sans confirmer à tort.

## Accessibilité

- Le nom accessible d'une notation contient le libellé **et** l'intervalle.
- L'indice visuel reste présent ; il n'est plus la seule source de l'intervalle.
- Les quatre boutons gardent une cible de 48 px et un ordre de lecture stable.
- Le compte à rebours de révélation automatique est encore visuel : suite
  ouverte, car un lecteur d'écran ne sait pas quand la révélation arrive.

## Preuve attendue

Un lecteur d'écran doit pouvoir comparer les quatre conséquences avant de
noter. La preuve navigateur vérifie le nom accessible de chaque bouton.
