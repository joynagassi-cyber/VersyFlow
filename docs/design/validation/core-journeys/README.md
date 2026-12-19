# Parcours cœur — captures avant / après

Date : 2026-12-18. Serveur local en mode `mock`.

## Accueil et mémorisation

| Vue                       | Avant                             | Après                            |
| ------------------------- | --------------------------------- | -------------------------------- |
| Accueil, bureau 1440      | `before-desktop-accueil.png`      | `after-desktop-accueil.png`      |
| Accueil, mobile 390       | `before-mobile-accueil.png`       | `after-mobile-accueil.png`       |
| Mémorisation, bureau 1440 | `before-desktop-memorisation.png` | `after-desktop-memorisation.png` |
| Bible, bureau 1440        | `before-desktop-bible.png`        | `after-desktop-bible.png`        |

La mémorisation passe en deux colonnes sur grand écran : le passage et ses
actions à gauche, les versets récents à droite, sans largeur maximale qui
laissait une bande vide. La Bible affiche les livres sur deux colonnes dès
`md`, et les vues de listes utilisent la colonne large.

## États honnêtes

| Vue                   | Avant                     | Après                    |
| --------------------- | ------------------------- | ------------------------ |
| Session sans passage  | `before-session-vide.png` | `after-session-vide.png` |
| Révision, bureau 1440 | `before-revision.png`     | `after-revision.png`     |

Une session ouverte sans passage affichait « Le passage complet n'a pas pu être
lu » : un échec technique pour une absence de choix. Elle affiche maintenant
« Aucune séance à afficher », explique qu'il faut ouvrir un passage depuis la
Bible, et propose « Choisir un passage ». La carte de révision est centrée
verticalement sur grand écran au lieu de flotter en haut avec un vide dessous.

## Reproduire

- Accueil : `/tabs/home`
- Mémorisation : `/tabs/memorization`
- Bible : `/bible/explorer`
- Session sans passage : `/memorization/session`
- Révision : `/review/session`

Vérifications : `npx tsc -p tsconfig.app.json --noEmit` (0 erreur),
`npx vitest run` (298 fichiers, 2523 tests), `node scripts/audit-playbook.mjs`
(42 PASS, 0 FAIL).
