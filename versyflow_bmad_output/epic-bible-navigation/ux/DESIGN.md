# Design — Recherche de livre

## Composition

- Libellé visible au-dessus du champ, icône de recherche à gauche.
- Champ `type="search"`, bouton d'effacement à droite.
- Sections « Ancien Testament » / « Nouveau Testament » avec compteur.
- Cartes de livre : nom, nombre de chapitres, chevron.
- Région `role="status"` visuellement masquée pour le nombre de résultats.

## Contrat visuel

Aucun changement de couleur, d'espacement ou de hiérarchie. La recherche reste dans la même zone ; la liste filtrée garde ses sections et ses cartes. Le compteur est du texte, pas une couleur ni une icône seule.

## Responsive

- Mobile : une colonne, cartes pleine largeur, cibles 48 px.
- Desktop : deux colonnes, le panneau compagnon reste indépendant.
- Aucun débordement horizontal à 390 px ; vérifié à 1440 px.

## Mouvement

Aucun mouvement nouveau. Le filtrage est instantané ; le squelette de chargement existant reste la seule animation d'attente.

## Interdits

- Pas de nouvelle clé i18n : l'annonce réutilise `bible.bookCount`.
- Pas de recherche réseau ni de table de correspondance inventée : `BOOK_ALIASES` et `USFM_TO_VFLOW` sont les sources existantes.
- Pas de résultat coloré sans texte.
