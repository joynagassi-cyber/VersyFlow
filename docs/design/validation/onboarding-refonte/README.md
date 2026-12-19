# Onboarding — captures avant / après

Écran : `/onboarding/welcome`, scène de démonstration (puis finale).
Date : 2026-12-18. Serveur local en mode `mock` (`npm run dev`).

## Ce qui change

**Avant.** La démonstration enchaînait seule quatre modes (révéler, masquer,
cartes, initiales) puis s'arrêtait : le cinquième mode, l'écriture, n'était
jamais montré. Aucun contrôle ne permettait de revenir sur un mode ou de
s'arrêter pour lire. Les captures « avant » masquent les pastilles ajoutées :
le contenu de la démo et la mise en page sont ceux de l'écran précédent.

**Après.** Cinq pastilles sélectionnables (révéler, masquer, cartes, initiales,
écrire) sous la légende. Un clic arrête l'enchaînement et fige la démo sur le
mode choisi ; la pastille active porte un bord et un texte contrastés. La
carte de notation montre les quatre crans (À revoir, Difficile, Bon, Facile).
La finale propose « Revoir » et garde l'appareil de démonstration.

## Vues

| Vue                           | Fichier                     |
| ----------------------------- | --------------------------- |
| Mobile 390 × 844, avant       | `before-mobile-cartes.png`  |
| Mobile 390 × 844, après       | `after-mobile-cartes.png`   |
| Petit mobile 375 × 667, après | `after-small-cartes.png`    |
| Bureau 1440 × 900, avant      | `before-desktop-cartes.png` |
| Bureau 1440 × 900, après      | `after-desktop-cartes.png`  |
| Mobile, finale                | `after-mobile-finale.png`   |
| Bureau, finale                | `after-desktop-finale.png`  |

## Reproduire

1. `npm run dev`, ouvrir `/onboarding/welcome`.
2. Attendre la scène de démonstration (environ 18 s) ou cliquer sur « Passer »
   pour aller à la finale.
3. Cliquer sur « Cartes » : l'enchaînement s'arrête, la légende et l'appareil
   passent au mode cartes.

Vérifications : `npx vitest run tests/design/welcome-story.test.tsx` (2 tests),
`node scripts/audit-playbook.mjs` (0 FAIL).
