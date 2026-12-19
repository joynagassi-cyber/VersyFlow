# Contrat visuel — Choix de méthode et surfaces d'exercice

## Principe

Aucun nouveau système visuel. Le cycle réutilise les jetons, les coquilles et
les composants existants : `FullScreenPage`, `Tilt3DCard`, `Button`,
`ModeSwitcher`, `ModeReveal`, `ModeMask`, `ModeCards`, `ModeWrite`. Aucune
couleur, aucun rayon, aucune taille de police en dur.

## Choix de méthode

- `fieldset` + `legend` « Choisir une méthode ».
- Six cartes `Tilt3DCard`, une radio native par carte, icône Solar, titre et
  description.
- État sélectionné : bordure `border-primary` + anneau `ring-primary/40` +
  radio cochée. L'état reste lisible sans couleur (radio + texte).
- Carte non sélectionnée : surface et bordure du thème, aucun gris inventé.
- Bouton primaire unique « Commencer », pleine largeur, 48 px de haut.
- Aperçu du passage réel au-dessus des méthodes ; aucun texte de démonstration
  inventé.
- `prefers-reduced-motion` : pas d'inclinaison ni de parallaxe.

## Atelier

- En-tête : référence (h1), traduction, statut, retour.
- `ModeSwitcher` : cinq onglets (Révéler, Masquer, Cartes, Initiales, Écrire).
  L'onglet actif porte l'état ARIA et un indicateur visuel, pas seulement une
  couleur.
- Le mode cible est sélectionné à l'arrivée (`mode=mask|reveal|cards|write`).
- Le contenu de l'exercice garde sa géométrie : pas de saut au chargement.
- Le panneau « Mots à risque » reste visible en masquage adaptatif.
- Les résultats de vérification utilisent texte + icône (juste/faux), jamais la
  couleur seule.
- Les notes FSRS affichent un libellé et un intervalle prévu.

## Session (rappel actif)

- Coquille `FullScreenPage` en colonne étroite, un seul h1.
- Référence, progression « Verset X sur Y », consigne de rappel.
- Texte masqué avant révélation ; après révélation, texte serif lisible.
- Bouton « Afficher le texte » avec `aria-expanded` et `aria-controls`.
- Notes désactivées avant révélation, avec explication.
- Erreur de sauvegarde visible et reprise possible.

## Responsive

- 390 px : cartes de méthode empilées, bouton pleine largeur, notes en 2 × 2.
- 1440 px : cartes en 2 colonnes, colonne de lecture bornée, notes en 4.
- 320 px : aucune largeur fixe supérieure à 320 px, aucun débordement.
- Zones sûres respectées via les coquilles existantes.

## Mouvement

- Transitions de mode : 200–400 ms maximum, coupées en mouvement réduit.
- Aucune boucle infinie, aucun confetti.
- Le changement de mode ne doit pas provoquer de saut de mise en page.

## Preuve visuelle

Captures 390 et 1440, clair et sombre, pour : choix de méthode, atelier
`mask`, atelier `cards`, atelier `write`, session `active-recall`. Vérifier
l'absence de débordement et la lisibilité de l'état sélectionné.
