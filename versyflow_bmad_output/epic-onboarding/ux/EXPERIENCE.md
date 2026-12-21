# Expérience — Onboarding

## Persona et intention

Marie découvre VersyFlow. Le récit lui montre la courbe de l'oubli, la révision au bon moment, puis l'application. Elle veut pouvoir s'arrêter pour lire, puis reprendre sans recommencer.

## Parcours

1. Accueil : récit en cinq temps, entrée « Préparer mon espace » ou « J'ai déjà un espace ».
2. Pause : le récit s'arrête, la légende reste stable, la barre de progression se fige.
3. Reprise : le récit continue depuis la scène courante.
4. « Passer » : saute à la fin et arrête le récit.
5. Entrée : inscription ou connexion.

## États

- **Lecture** : le récit avance automatiquement.
- **Pause** : le bouton affiche « Reprendre », la scène ne bouge plus.
- **Reprise** : le bouton affiche « Mettre en pause », la scène suivante arrive.
- **Fin** : « Revoir » remplace « Passer » ; le contrôle pause disparaît.
- **Mouvement réduit** : les animations CSS sont coupées ; le contrôle reste disponible.

## Accessibilité

- Le bouton a un nom visible et un état `aria-pressed`.
- La pause fige la légende et la barre de progression.
- « Passer » reste un arrêt explicite.
- Les actions d'entrée restent disponibles dès la première seconde.
- Aucune information portée par la couleur seule.

## Preuve attendue

Un lecteur d'écran entend « Mettre en pause » puis « Reprendre » ; la scène ne change pas pendant la pause et avance après la reprise.
