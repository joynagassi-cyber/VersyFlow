# Rapport — layout inset de VersyFlow

> Mise à jour : le lot suivant remplace la personnalisation mobile à cinq onglets par cinq raccourcis + « Plus » et ajoute les couvertures de profil. Voir [Navigation, profil et thèmes](docs/design/NAVIGATION-PROFIL-THEMES.md). Les résultats ci-dessous décrivent le lot inset antérieur.

## Périmètre et décision

Gate A validé par « continue ». Aucun changement de route, dépôt, service métier ou dépendance. Sept fichiers source modifiés/ajoutés ; les autres changements de ce lot sont des tests, ce rapport et les preuves. Les modifications antérieures de la branche sont conservées.

La référence Claude demande une connexion : ses deux artboards n’ont pas pu être consultés. Le contrat textuel fourni est la référence vérifiable de ce lot, sans prétention de reproduction pixel-perfect.

## Fait, avec preuve

| Élément                   | Résultat / preuve                                                                                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens clair/sombre       | `--shell-bg`, `--panel-bg`, `--panel-border`, `--panel-radius` 16 px, `--panel-gap` 10 px, `--card-bg`, `--card-radius` 14 px, `--nav-active-bg` centralisés dans globals.css et reliés aux palettes existantes. Aucune valeur ajoutée dans les écrans.                                     |
| Desktop/tablette          | Un seul panneau, sidebar transparente sur le shell teinté, pastille active claire en thème clair et adaptée en sombre ; réglages hors du menu défilant, ancrés au pied. Scroll conservé dans les écrans du panneau.                                                                         |
| Bascule responsive        | Seuil réel et media queries alignés à 768 px ; 767 px = mobile, 768 px = rail. Seuil bureau 1100 px conservé.                                                                                                                                                                               |
| Cartes                    | Matériau commun sans bordure ni ombre, groupes séparés par des filets ; surfaces internes opaques pour éviter les superpositions glass. Les contours de champs, états sélectionnés et focus ne sont pas effacés.                                                                            |
| Mobile                    | Aucun panneau desktop ni sidebar. Groupes arrondis, navigation flottante de 88 px, marges latérales 16 px, bas 24 px + safe-area, rayon 22 px. Réserve basse calculée depuis les mêmes tokens. Les cinq onglets par défaut et leurs préférences sont conservés.                             |
| Glass                     | Fond dégradé et panneau/nav translucides, opacité reliée au réglage glass existant avec un socle opaque pour protéger le contraste ; blur existant conservé. Les cartes ne cumulent pas de transparences. Mode réduit/high-contrast = panneau opaque.                                       |
| Non-régression lecture    | Aucune carte ajoutée autour du lecteur biblique. Aucun écran métier réécrit.                                                                                                                                                                                                                |
| Contraste mesuré          | Textes secondaires des groupes de réglages : minimum **5,35:1**, maximum 8,50:1 sur les combinaisons testées. Le texte principal est conservé plus contrasté. Mesure du texte sur le fond opaque calculé par le navigateur, pas une estimation de palette.                                  |
| Géométrie / interactions  | 20 combinaisons clair/sombre × glass/opaque × 390/767/768/893/1440 : pas de scroll du document ni de débordement horizontal ; cartes sans bordure/ombre ; nav avec cibles ≥48 px ; dernière commande accessible au-dessus de la nav ; Tab/Entrée et repli/dépli clavier au bureau/tablette. |
| Captures réelles de rendu | **48 PNG avant/après**, issus de Chromium/Playwright en émulation de viewport, sans retouche. Accueil `/tabs/home`, liste des réglages `/tabs/settings` → Paramètres, formulaire de nom `/tabs/settings` → Profil → édition (valeur saisie, non enregistrée).                               |
| Build / contrôles         | `npm run build:mock` et `npm run typecheck` réussis ; ESLint ciblé sans erreur ni avertissement ; `git diff --check` réussi.                                                                                                                                                                |
| Tests                     | Suite `tests/design` : **106 fichiers, 748 tests réussis**. Ajouts : contrat de surface réutilisable, frontière 767/768 et position unique des réglages. Les anciens tests attendant 700 px ont été alignés sur le nouveau contrat demandé.                                                 |

## Captures avant / après

Chaque paire utilise le même viewport, le même preset et le même état de formulaire.

| Écran      | Thème | Matériau | Largeur | Avant                                                                        | Après                                                                       |
| ---------- | ----- | -------- | ------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| accueil    | light | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/accueil-light-opaque-390.png)    | [Après](docs/design/validation/inset-after/accueil-light-opaque-390.png)    |
| accueil    | light | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/accueil-light-opaque-893.png)    | [Après](docs/design/validation/inset-after/accueil-light-opaque-893.png)    |
| accueil    | light | glass    | 390 px  | [Avant](docs/design/validation/inset-before/accueil-light-glass-390.png)     | [Après](docs/design/validation/inset-after/accueil-light-glass-390.png)     |
| accueil    | light | glass    | 893 px  | [Avant](docs/design/validation/inset-before/accueil-light-glass-893.png)     | [Après](docs/design/validation/inset-after/accueil-light-glass-893.png)     |
| accueil    | dark  | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/accueil-dark-opaque-390.png)     | [Après](docs/design/validation/inset-after/accueil-dark-opaque-390.png)     |
| accueil    | dark  | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/accueil-dark-opaque-893.png)     | [Après](docs/design/validation/inset-after/accueil-dark-opaque-893.png)     |
| accueil    | dark  | glass    | 390 px  | [Avant](docs/design/validation/inset-before/accueil-dark-glass-390.png)      | [Après](docs/design/validation/inset-after/accueil-dark-glass-390.png)      |
| accueil    | dark  | glass    | 893 px  | [Avant](docs/design/validation/inset-before/accueil-dark-glass-893.png)      | [Après](docs/design/validation/inset-after/accueil-dark-glass-893.png)      |
| liste      | light | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/liste-light-opaque-390.png)      | [Après](docs/design/validation/inset-after/liste-light-opaque-390.png)      |
| liste      | light | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/liste-light-opaque-893.png)      | [Après](docs/design/validation/inset-after/liste-light-opaque-893.png)      |
| liste      | light | glass    | 390 px  | [Avant](docs/design/validation/inset-before/liste-light-glass-390.png)       | [Après](docs/design/validation/inset-after/liste-light-glass-390.png)       |
| liste      | light | glass    | 893 px  | [Avant](docs/design/validation/inset-before/liste-light-glass-893.png)       | [Après](docs/design/validation/inset-after/liste-light-glass-893.png)       |
| liste      | dark  | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/liste-dark-opaque-390.png)       | [Après](docs/design/validation/inset-after/liste-dark-opaque-390.png)       |
| liste      | dark  | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/liste-dark-opaque-893.png)       | [Après](docs/design/validation/inset-after/liste-dark-opaque-893.png)       |
| liste      | dark  | glass    | 390 px  | [Avant](docs/design/validation/inset-before/liste-dark-glass-390.png)        | [Après](docs/design/validation/inset-after/liste-dark-glass-390.png)        |
| liste      | dark  | glass    | 893 px  | [Avant](docs/design/validation/inset-before/liste-dark-glass-893.png)        | [Après](docs/design/validation/inset-after/liste-dark-glass-893.png)        |
| formulaire | light | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/formulaire-light-opaque-390.png) | [Après](docs/design/validation/inset-after/formulaire-light-opaque-390.png) |
| formulaire | light | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/formulaire-light-opaque-893.png) | [Après](docs/design/validation/inset-after/formulaire-light-opaque-893.png) |
| formulaire | light | glass    | 390 px  | [Avant](docs/design/validation/inset-before/formulaire-light-glass-390.png)  | [Après](docs/design/validation/inset-after/formulaire-light-glass-390.png)  |
| formulaire | light | glass    | 893 px  | [Avant](docs/design/validation/inset-before/formulaire-light-glass-893.png)  | [Après](docs/design/validation/inset-after/formulaire-light-glass-893.png)  |
| formulaire | dark  | opaque   | 390 px  | [Avant](docs/design/validation/inset-before/formulaire-dark-opaque-390.png)  | [Après](docs/design/validation/inset-after/formulaire-dark-opaque-390.png)  |
| formulaire | dark  | opaque   | 893 px  | [Avant](docs/design/validation/inset-before/formulaire-dark-opaque-893.png)  | [Après](docs/design/validation/inset-after/formulaire-dark-opaque-893.png)  |
| formulaire | dark  | glass    | 390 px  | [Avant](docs/design/validation/inset-before/formulaire-dark-glass-390.png)   | [Après](docs/design/validation/inset-after/formulaire-dark-glass-390.png)   |
| formulaire | dark  | glass    | 893 px  | [Avant](docs/design/validation/inset-before/formulaire-dark-glass-893.png)   | [Après](docs/design/validation/inset-after/formulaire-dark-glass-893.png)   |

## Fichiers du lot

### Source

- `src/styles/globals.css` : tokens, matériaux, breakpoint et styles des coquilles/groupes/nav.
- `src/hooks/useIsDesktop.ts` : seuil tablette 768 px.
- `src/shells/DesktopShell.tsx` : réutilise la surface de panneau.
- `src/shells/MobileShell.tsx` : classe de coquille et positionnement FAB piloté par tokens.
- `src/components/navigation/DesktopRail.tsx` : réglages au pied, navigation existante conservée.
- `src/components/navigation/BottomTabs.tsx` : matériau flottant découplé du matériau historique g1.
- `src/components/ui/InsetGroup.tsx` : primitive réutilisable panneau/groupe, sans logique métier.

### Tests / preuves

- `tests/design/{app-shells.test.ts,journeys-and-modals.test.ts,batch-navigation.test.ts,shell-routing.test.tsx,sidebar-polish.test.tsx,inset-surfaces.test.tsx}`.
- `docs/design/validation/inset-{before,after}/` : captures et résultats JSON ; `inset-after/verification.json` contient mesures, contrastes et géométrie des 20 combinaisons.
- `docs/design/validation/inset-matrix.cjs` et `inset-verify.cjs` : scripts utilisés, exécutables depuis la racine avec Playwright et Chromium disponibles. Le serveur de preview attend le port 3002.
- `RAPPORT.md`, entrée de suivi dans `docs/design/SUIVI-PAGES.md`.

## Non fait / risques résiduels

- Pas d’appareil physique iOS/Android testé : captures en navigateur Chromium émulé. Les `env(safe-area-inset-*)` sont présents mais valent zéro dans cet environnement ; encoche réelle et clavier système restent à vérifier sur appareil.
- Le preset Blue Enterprise est vérifié en clair/sombre et avec/sans fond dégradé glass. Pas de certification visuelle exhaustive de tous les presets, fonds photo, traductions, zooms ou réglages d’accessibilité. Le mappage des tokens les conserve sans changer le moteur de thèmes.
- Les préférences existantes peuvent réduire les onglets visibles : leur logique n’est pas modifiée pour imposer artificiellement quatre onglets. Les cinq onglets par défaut sont testés.
- Les pages profondes autonomes gardent leur structure existante ; la matrice couvre le formulaire intégré au dashboard, pas une migration de toutes les routes autonomes vers le shell.
- Les règles CSS historiques sont conservées pour limiter la régression. Une frontière de matériau ciblée (`background` uniquement avec `!important`) neutralise leur forte spécificité ; pas d’effacement global des bordures ni des focus. Une consolidation ultérieure de la feuille reste souhaitable.
- Pas de déploiement distant ni de certification de toute la suite du dépôt. Les travaux distincts de surlignage/barre d’actions du lecteur ne sont pas inclus.
