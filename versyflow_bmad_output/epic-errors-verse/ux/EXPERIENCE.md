# Expérience — Verset introuvable

## Persona et intention

Marie suit un lien `Jean 3:999`. Le chapitre existe, le verset non. Elle doit comprendre pourquoi le verset demandé n'apparaît pas, sans perdre le chapitre ni le chemin de retour.

## Parcours

1. URL `/bible/explorer/joh/3?verse=999`.
2. Le chapitre Jean 3 s'affiche.
3. Une région de statut annonce « Verset non disponible dans cette traduction ».
4. Le bouton retour reste disponible.
5. Marie peut lire le chapitre ou revenir à la liste.

## États

- **Verset absent** : message annoncé, chapitre visible.
- **Chapitre absent** : message annoncé, retour disponible.
- **Chargement** : squelette existant.
- **Erreur de chargement** : message et réessai existants.

## Accessibilité

- Le message est un `role="status"` avec `aria-live="polite"`.
- Le message est du texte, pas une couleur ni une icône seule.
- Le chapitre et le retour restent utilisables.
- Aucune information portée par la couleur seule.

## Preuve attendue

Un lecteur d'écran entend « Verset non disponible dans cette traduction » ; la page garde le titre Jean 3 et un bouton Retour.
