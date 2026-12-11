# Étape 3 — fond de thème, libellés et noms des thèmes

Branche `arena/a006d4c2-versyflow`. Aucun visuel n'a été généré ni remplacé :
les fonds servis sont ceux du dépôt (`public/themes`, 46 thèmes × 3 formats).

## 1. « Le thème ne s'applique qu'à la barre latérale » — trois causes mesurées

Relevé sur `1280×900`, thème image `gri-onde-soie`, mode sombre :
`html[data-bg='image']`, `--theme-image` bien résolue… et `.app-main` à
`rgb(10, 10, 10)`, rail transparent. La photo n'arrivait donc que dans les
gouttières du rail.

| #   | Cause                                                                                                                                                                                                                                                                                          | Preuve                                                                                          | Correction                                                                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **`--app-bg-image` ne pouvait jamais valoir l'image.** La propriété est déclarée `@property … initial-value: none` : `var(--app-bg-image, var(--theme-image))` renvoie donc `none`, jamais le repli. `html::before` ne peignait rien et la coque repeignait la photo **sous un voile à 92 %**. | `src/styles/globals.css`, `@property --app-bg-image`, puis `--shell-wash` (`92 %` en sombre)    | `html[data-bg='image'] { --app-bg-image: var(--theme-image, none) }` : un seul fond, peint une fois sur `html::before`                          |
| 2   | **La coque restait opaque** au-dessus de ce fond (`--shell-bg`, puis sa propre copie de l'image).                                                                                                                                                                                              | `.desktop-shell, .mobile-shell { background: var(--shell-bg) }`                                 | coque transparente en mode image ; le rail, le panneau intérieur, la barre mobile et `app-main` deviennent des verres teintés (`--panel-glass`) |
| 3   | **Le panneau intérieur était une surface pleine** (`--panel-bg` à 93 % d'opacité), donc rien ne traversait.                                                                                                                                                                                    | `html:is([data-bg='image'],…) { --panel-bg: rgba(var(--bg-rgb), calc(.88 + var(--ga) * .12)) }` | `--panel-glass` : teinte d'accent 7 % sur `rgba(bg-rgb, max(.72, calc(.88 − voile × .26)))`                                                     |

Le plancher `.72` est **lié au voile** : au preset « net » (voile 0) la photo
arriverait trop claire derrière les textes, le plancher remonte donc à `.88` ;
il redescend à `.72` dès que le voile atteint 62 %. Même logique que
`--glass-alpha-min` pour les cartes, qui restent, elles, opaques.

Les dégradés gardent leur mécanisme (`--shell-wash` calibré par
`gradientSurfaceWash`) : la coque les peint, et seul le panneau intérieur
devient translucide — un dégradé clair sans voile aurait fait tomber le texte
sous AA.

Transparence refusée (`data-transparency='reduced'`, `data-contrast='high'`) :
retour à `--panel-bg`, surfaces pleines.

## 2. « Le même libellé pour deux pages différentes »

- `/tabs/settings` (onglets Données · Préférences · Profil) garde le titre
  **Réglages** ;
- `/settings` (le hub complet) s'annonce désormais **« Tous les réglages »**,
  dans la page (`FullScreenPage`) **et** dans l'en-tête du shell
  (`DesktopHeader`), qui renvoyait encore `nav.settings` ;
- l'onglet du milieu, qui portait « Réglages » en anglais et « Paramètres » en
  français — soit le mot du titre juste au-dessus — devient **Préférences /
  Preferences**. Le contenu (langue, pages visibles, session, rappels, remise à
  zéro) est bien un jeu de préférences.

## 3. « Réglages » collé à la barre de segments

`.page-title` et `.page-title-lg` imposaient `margin: 0`, ce qui **annulait
silencieusement** les utilitaires de l'écran (`mt-2 mb-5`) : mesuré à
`914×615`, `1280×900` et `390×844`, le bas du `h1` coïncidait exactement avec le
haut de `.settings-tabs`. La remise à zéro générique est déjà celle de Tailwind
(`@tailwind base`) ; la règle est retirée, le rythme revient à l'écran.
Mesure après correction, `1280×900` : `h1` 125→156, onglets 176→225, **écart
20 px**.

## 4. Noms des thèmes — un ou deux mots

`src/theme/display-names.ts` est la source unique :

| Famille        | Avant                                                           | Après                             |
| -------------- | --------------------------------------------------------------- | --------------------------------- |
| 46 fonds image | « Onde de soie », « Dolomites Mirror Lake », « Nef de lumière » | **Soie**, **Miroir**, **Nef**     |
| 6 collections  | « Grida · Verre & Matières », « Architecture & Sanctuaires »    | **Matières**, **Sanctuaires**     |
| 24 dégradés    | « Lagune opaline », « Braises de minuit »                       | **Lagune**, **Braise**            |
| 39 couleurs    | « Neon Pink Black », « Cyan Future Teal », « Blue Enterprise »  | **Néon**, **Turquoise**, **Azur** |

Les fichiers générés (`*.generated.ts`, `vendored-themes.ts`,
`tweakcn-presets.ts`) gardent le libellé de leur source : c'est la trace de
l'import, et les scripts les réécrivent. `themeDisplayName`,
`categoryDisplayName`, `gradientDisplayName` et `presetDisplayName` lisent la
table courte et retombent sur le libellé source pour un identifiant inconnu.

Les clés `appearanceEditor.cat_*` / `theme_*` déjà traduites (fr, en, tw)
subsistent comme couche de traduction ; leurs valeurs fr/en sont alignées sur
la table courte, et un test vérifie l'égalité pour interdire la dérive.

## 5. Vérifications

| Contrôle                                                               | Résultat                                                                          |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `npx tsc --noEmit`                                                     | 0 erreur                                                                          |
| `npx eslint` (fichiers touchés)                                        | 0 erreur (1 avertissement préexistant dans un test)                               |
| `tests/design/theme-display-names.test.ts` (nouveau, 7 tests)          | 7/7                                                                               |
| `tests/design/theme-background-application.test.ts` (nouveau, 7 tests) | 7/7                                                                               |
| `npx vitest run`                                                       | **289 fichiers / 2456 tests**, tous verts                                         |
| Captures                                                               | `artifacts/visuel/phase6/qa2{5,6,7}-*.png` (bureau sombre/clair, mobile, dégradé) |

## 6. Hiérarchie du bloc d'en-tête (suite du même écran)

Capture à `914×587`, mode sombre, avant correction : sur-titre « VERSYFLOW » à
`231, 229, 228` (presque l'encre du titre), `h1` à 22 px serif fine, sélecteur de
49 px avec pastille plus sombre que sa piste. Trois niveaux dans le désordre, et
un écart titre → sélecteur réduit à 8 px.

| Élément                                | Avant                                              | Après                                                                                         |
| -------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `h1` (`.settings-heading .page-title`) | 22 px, `clamp(22px, 2.4vw, 26px)`                  | `clamp(26px, 2.8vw, 30px)` (26 px à 914, 30 px à 1280), règle posée après l'échelle canonique |
| Écart sur-titre → titre                | 8 px                                               | 12 px (`mt-3`)                                                                                |
| Écart titre → sélecteur                | 8 px                                               | **28 px** (`mb-7`)                                                                            |
| Sur-titre                              | `var(--mut)` ≈ 91 % d'encre, 12,5 px               | 55 % d'encre, 12 px, interlettrage .1em                                                       |
| Piste du sélecteur                     | `tx 8 %`, largeur max 500 px                       | `tx 6 %`, largeur max 460 px                                                                  |
| Pastille active                        | `--gc` (plus sombre que la piste → effet de puits) | `color-mix(tx 10 %, gc)` + liseré 1 px (galet posé, opaque sur photo)                         |
| Libellés inactifs                      | `--inset-secondary` (97 %)                         | `tx 78 %`                                                                                     |

Mesures après correction : `h1` 126→163, sélecteur 191→240, premier bloc 296 ;
aucun débordement horizontal à 390 px (`documentElement.scrollWidth` = viewport).
Le retrait sous le sélecteur (56 px = 32 px de `.tab-heading` + 24 px de grille)
n'est pas touché : c'est le matériau d'en-tête partagé par les quatre onglets, et
il groupe « titre + sélecteur » face au contenu.

Contrat verrouillé par `tests/design/settings-heading-hierarchy.test.ts` (6 tests) :
échelle du titre vs 14 px du sélecteur, retrait du sur-titre, écart de 28 px,
pastille jamais posée sur `--gc`, libellés inactifs en retrait.
