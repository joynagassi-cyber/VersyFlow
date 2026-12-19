# Étude — le lecteur Bible de YouVersion

Page étudiée : <https://www.bible.com/fr/bible/93/MRK.7.LSG> (Marc 7, Louis Segond 1910).
Date des captures : 18–19 décembre 2026.

## Méthode et limites

- Captures desktop directes avec Chromium/Playwright, viewport 1440 × 900, locale `fr-FR`.
- Captures mobile 390 × 844 et tablette 820 × 1180 via Microlink, parce que le site live a déclenché un CAPTCHA Fastly après quelques chargements. Le rendu est celui de la page publique actuelle ; le navigateur de capture était en `en-US`, d’où le bandeau « Choose your language » en anglais sur certaines images. Le contenu reste en français.
- Analyse du DOM sauvegardé (473 858 octets, 878 éléments), des classes Tailwind, des attributs ARIA et des mesures prises sur les captures.
- Les overlays non capturés (sélecteur de version, réglages « AA », menu « … ») sont décrits à partir des contrôles présents dans le DOM, pas inventés.
- Aucun compte n’a été utilisé ; la page est consultée comme un visiteur.

## Captures

| Écran                                        | Image                                     |
| -------------------------------------------- | ----------------------------------------- |
| Desktop 1440, lecteur + rail + compagnon     | ![Desktop 1440](desktop-1440.png)         |
| Détail du compagnon                          | ![Compagnon](desktop-companion.png)       |
| Mobile 390, lecteur propre                   | ![Mobile 390](mobile-390.png)             |
| Barre supérieure + barre contextuelle mobile | ![Barre mobile](mobile-toolbar.png)       |
| Feuille d’actions d’un verset (mobile)       | ![Actions verset](mobile-verse-sheet.png) |
| Fin de chapitre, versets populaires, footer  | ![Footer mobile](mobile-footer.png)       |
| Tablette 820, navigation flottante           | ![Tablette 820](tablet-820.jpg)           |
| Page mobile complète                         | ![Mobile complète](mobile-full.jpg)       |

---

## 1. Le récit de la page

La page est construite autour d’un seul objectif : **lire le texte biblique**. Tout le reste est soit un contrôle de contexte, soit une aide à la compréhension, soit une action sur un verset.

1. **Arrivée.** Header compact, titre de chapitre centré, texte qui commence tout de suite. Aucun carrousel, aucune carte promotionnelle dans la colonne de lecture.
2. **Lecture.** Le texte est en serif, colonne étroite, numéros de versets discrets, paroles de Jésus en rouge, poésie indentée, notes de référence en exposant.
3. **Action.** Un tap sur un verset ouvre une feuille basse : surligner, noter, comparer, copier, partager.
4. **Étude.** Le panneau « Compagnon » propose un onglet Explorer (à propos du livre/chapitre, passages associés, versets populaires, plans) et un onglet Notes.
5. **Fin de chapitre.** En savoir plus sur la version, fil d’Ariane, versets populaires, puis footer.
6. **Navigation.** Rail à gauche sur desktop, barre basse sur mobile, pilule flottante sur tablette. Le header donne recherche, sélecteur de livre, compagnon, menu et compte.

La hiérarchie visuelle est très stable : **un seul titre fort (le chapitre)**, un texte qui domine, des contrôles qui restent petits et discrets. C’est exactement l’inverse d’un tableau de bord : l’écran est un livre, pas une application.

---

## 2. Construction de la mise en page

### Desktop ≥ 1024 px

Grille à trois zones :

```text
[ rail 235 px ][ colonne de lecture 600 px ][ compagnon 288 px ]
```

- Le rail et le compagnon sont `sticky`, le texte défile seul.
- La colonne de lecture est un `max-w-[600px]` dans un conteneur `max-w-[888px]`.
- Le compagnon est une carte blanche, bord `#EDEBEB`, rayon 16 px, avec onglets, recherche, sections et cartes.
- Les flèches chapitre précédent/suivant sont des boutons ronds de 48 px placés **à l’extérieur** de la colonne, pas sur le texte.
- Le header est sticky en desktop ; le rail peut être réduit en icônes (`rail-collapsed`), avec une transition de 200 ms et `motion-reduce:transition-none`.

### Tablette 768–1023 px

- Plus de rail ni de compagnon visibles.
- Header : logo, recherche, langue, menu, compte.
- Barre contextuelle collante sous le header : sélecteur « Marc 7 », version, audio, parallèle, réglages.
- Barre de navigation basse **flottante** : `md:w-[376px]`, `md:rounded-24`, ombre, 4 destinations.
- Le compagnon s’ouvre via le bouton « Compagnon » (panneau/drawer).

### Mobile < 768 px

- Header : logo, recherche (48 px), compagnon (32 px, icône livre), menu (40 px), compte (40 px).
- Barre contextuelle collante : « Marc 7 ▾ », « LSG », lecture audio, « AA ».
- Barre basse pleine largeur, 4 destinations, `min-h-[64px]`, icônes 24 px, libellés 11 px, `padding-bottom` avec `env(safe-area-inset-bottom)`.
- Le contenu est padded pour ne pas finir sous les barres : `pbe-[calc(var(--tabbar-h)+var(--audio-bar-h))]`.

### Le système de variables

La page ne code pas les hauteurs en dur dans chaque écran. Elle utilise des variables de layout :

- `--rail-w`, `--companion-w` ;
- `--tabbar-h`, `--audio-bar-h` ;
- `topbar`, `min-h-toolbar` ;
- une échelle de `z-index` : `z-sticky`, `z-docked`, `z-banner`, `z-dropdown`, `z-toast`, `z-skipLink`.

C’est ce qui permet à la feuille d’actions de s’aligner entre le rail et le compagnon (`start-[var(--rail-w)] end-[var(--companion-w)]`) et de rester au-dessus de la barre audio (`bottom-[var(--audio-bar-h)]`). Pour VersyFlow, c’est la partie la plus réutilisable : **les barres persistantes doivent être des variables, pas des marges magiques**.

---

## 3. Typographie

| Rôle                         | Police                         | Taille / interligne                          |
| ---------------------------- | ------------------------------ | -------------------------------------------- |
| Texte biblique               | Source Serif 4, Georgia, Times | 20 px / 34 px (1,7)                          |
| Titre de chapitre            | Source Serif 4 Bold            | 31 px mobile, 39 px desktop, interligne 1,15 |
| Titres de section            | Aktiv Grotesk Bold             | ≈ 18 px                                      |
| UI, navigation               | Aktiv Grotesk                  | 11–16 px                                     |
| Notes de bas de page         | serif italique                 | ≈ 13 px                                      |
| Numéros de versets           | serif                          | ≈ 12 px, gris, en exposant                   |
| Puces « versets populaires » | Aktiv Grotesk                  | **10 px**                                    |

Le choix est cohérent : **serif pour le texte sacré, sans-serif pour l’outil**. Le contraste entre les deux crée une hiérarchie immédiate sans multiplier les couleurs.

Le point critique est la largeur de ligne :

- Desktop : 600 px / 20 px ≈ **60–65 caractères par ligne**, dans la fourchette confortable.
- Mobile : 390 px − 48 px de padding = 342 px / 20 px ≈ **25–30 caractères par ligne**, sous la recommandation de 45–80.
- Conséquence mesurée : le même chapitre fait ≈ 3 745 px de haut en desktop (4,2 écrans) et ≈ 6 089 px en mobile (7,2 écrans), soit **+72 % de défilement**.

YouVersion assume ce choix : gros texte, lisible, mais long. Pour VersyFlow, il vaut mieux une taille responsive (`18 px` mobile, `20 px` desktop) ou un réglage de taille par défaut plus fin, tout en gardant la possibilité de grossir.

---

## 4. Couleur et contraste

| Usage                      | Valeur observée                                       | Contraste sur blanc |
| -------------------------- | ----------------------------------------------------- | ------------------- |
| Texte courant              | `#121212`                                             | 18,73:1             |
| Texte secondaire           | ≈ `#6B6B6B`                                           | 5,33:1              |
| Rouge des paroles de Jésus | `#FF3D4D`                                             | **3,48:1**          |
| Fond du rail               | `#F6F4F4`                                             | —                   |
| Bord du compagnon          | `#EDEBEB`                                             | —                   |
| Surlignages                | `#FFFE00`, `#5DFF79`, `#00D6FF`, `#FFC66F`, `#FF95EF` | —                   |

Le rouge `#FF3D4D` est **le point faible** : à 20 px en graisse normale, il n’atteint pas le 4,5:1 exigé pour le texte courant. Il passe pour un composant non textuel ou un focus (3:1), pas pour un paragraphe. Il est aussi **porteur d’information par la couleur seule** : rien dans le DOM n’annonce « paroles de Jésus » ; un lecteur daltonien perd la distinction, et un lecteur d’écran ne l’entend pas.

Pour VersyFlow : garder le rouge framboise vif pour les icônes, bordures et états, mais utiliser une variante plus sombre (≥ 4,5:1) pour le texte, et ajouter un indice non coloré (petit libellé, icône, ou réglage « lettres rouges » désactivable).

---

## 5. Navigation et accès

### Desktop

- Rail : Accueil, Bible, Verset du jour, Récentes (Marc 7 LSG), Vidéos, Plans.
- Fil d’Ariane : Français / version / Marc 7.
- Header : recherche globale, sélecteur de livre, version, audio, compagnon, plus, « Obtenir l’app », compte.
- Le compagnon est un bouton sombre, visuellement actif : c’est la porte vers l’étude.

### Mobile

- Header : logo, recherche (48 px), sélecteur de livre, compagnon (32 px), menu (40 px), compte (40 px).
- Barre contextuelle : chapitre, version, audio, parallèle, réglages (tous 32 px).
- Barre basse : Accueil, Bible, Aujourd’hui, Plans (64 px de haut, icônes 24 px, libellés 11 px).
- Le menu contient les destinations secondaires (Vidéos, etc.).

### Tablette

- Même header que mobile.
- Barre basse flottante de 376 px, arrondie, centrée, avec ombre : elle donne une impression d’objet, mais elle **recouvre le texte** au milieu de la lecture.
- Le compagnon s’ouvre en drawer.

### Raccourcis et deep links

- `aria-keyshortcuts="B"` pour le sélecteur de livre, `"C"` pour le compagnon.
- Chaque verset a un `id` (`MRK.7.1`) et une route dédiée (`/fr/bible/93/MRK.7.21.LSG`) : partage, lien direct, retour au verset.
- Le texte est rendu côté serveur avec `data-usfm`, ce qui permet des ancres stables et un rendu immédiat avant l’hydratation.

---

## 6. Le lecteur et les actions sur un verset

Le HTML du texte est un pipeline USFM :

- `cat7xG_verse` + `data-usfm` + `id` pour chaque verset ;
- `cat7xG_label` pour le numéro ;
- `cat7xG_content` pour le texte ;
- `cat7xG_wj` pour les paroles de Jésus ;
- `cat7xG_q` pour la poésie ;
- `cat7xG_note cat7xG_x` pour les références croisées ;
- `cat7xG_heading` pour les titres de section.

**Problème sémantique** : les 7 titres de section sont des `<span>`, pas des `<h2>`. Un lecteur d’écran ne peut donc pas naviguer de section en section. Le seul `<h1>` est le titre du chapitre ; les autres titres sont dans le compagnon.

**Problème clavier** : les 50 versets ne sont ni focusables ni boutons (`0` verset avec `tabindex` ou `role`). La feuille d’actions est très bien construite une fois ouverte (`inert` quand fermée, boutons 56 px, fermeture 48 px, `aria-label`), mais **on ne peut pas l’ouvrir au clavier**. C’est un accès réservé au pointeur/tactile.

La feuille mobile contient :

- en-tête « Marc 7 : LSG » + fermeture 48 px ;
- 5 pastilles de surlignage dans un `fieldset` avec `legend` « Surbrillance » ;
- 3 actions : Comparer, Copier, Partager ;
- l’action **Note est masquée sous `lg`** (`hidden lg:flex`) : parité mobile incomplète.

Les libellés des couleurs sont « Couleur de surlignage 1 » à « 5 ». Un lecteur d’écran ne sait pas quelle couleur il choisit. Il faudrait « Jaune », « Vert », « Bleu », « Orange », « Rose », ou « Surligner en jaune ».

---

## 7. Le compagnon

Le panneau de droite est une carte d’étude, pas un mur d’options :

- onglets **Explorer / Notes** (`role="tablist"`, `aria-selected`, `aria-controls`) ;
- recherche locale « Trouver des versets contenant… » ;
- **À propos de ce livre** et **À propos de ce chapitre** ;
- **Continuer à explorer** avec un compteur (« 3 plans ») ;
- **Passages associés** : 4 cartes, titre + référence (Matthieu 15:1–9, etc.) ;
- **Populaires** : « Cette semaine », puces Marc 7:21, 7:22, 7:23, 7:15.

Sur mobile, ce contenu n’est pas perdu : les versets populaires réapparaissent en bas de chapitre ; le reste est accessible via le bouton Compagnon. C’est une bonne stratégie de **divulgation progressive** : la lecture reste propre, l’étude est à un tap.

Le point à surveiller est la densité : le panneau est riche, mais il reste optionnel et fermable. Pour VersyFlow, un équivalent « Compagnon » pourrait contenir : sens du passage, mots-clés, versets parallèles, notes personnelles, et un lien « Mémoriser ce passage ».

---

## 8. Accessibilité — forces et faiblesses

### Forces

- Lien d’évitement « Aller au contenu » vers `#main`, `main` avec `tabindex="-1"`.
- `lang="fr"`, `dir="ltr"`, `viewport-fit=cover`, zoom autorisé.
- Points de repère nommés : `nav aria-label="Navigation principale"`, `"Fil d'Ariane"`, `"Navigation rapide"`.
- 31 `aria-label`, 12 `aria-expanded`, 7 `aria-haspopup`, 3 `aria-current`, 2 `aria-selected`.
- Onglets du compagnon avec `role`, `aria-controls`, `aria-selected`.
- Feuille d’actions avec `inert` + `aria-hidden` quand fermée.
- `aria-keyshortcuts`, focus visible, `motion-reduce`, propriétés logiques (`ps`, `pe`, `mbs`, `mbe`) et variantes RTL.
- Cibles généreuses : barre basse 64 px, actions de feuille 56 px, fermeture 48 px, recherche mobile 48 px.
- Texte SSR, donc lisible avant l’exécution des 62 scripts.

### Faiblesses

| Sévérité | Constat                                                                                                               | Preuve                                                        |
| -------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Critique | Rouge `#FF3D4D` à 20 px : 3,48:1 sur blanc, sous 4,5:1 ; information « paroles de Jésus » portée par la couleur seule | mesure de contraste + DOM `cat7xG_wj` sans équivalent textuel |
| Élevée   | Titres de section en `<span>`, pas en `<h2>`                                                                          | 7 `cat7xG_heading`, aucun heading correspondant               |
| Élevée   | Versets non focusables : actions inaccessibles au clavier                                                             | 0 verset avec `tabindex`/`role`                               |
| Élevée   | Barre contextuelle mobile : chapitre, version, audio, parallèle, « AA » à 32 px                                       | classes `size-8` / `h-8`                                      |
| Moyenne  | Puces « versets populaires » à 10 px, `min-h-5` (≈ 20 px)                                                             | classes `text-10`, `min-h-5`                                  |
| Moyenne  | Libellés de surlignage génériques (« Couleur 1…5 »)                                                                   | `aria-label` observés                                         |
| Moyenne  | Bandeau cookies avec un seul « OK », pas de refus/gestion                                                             | capture mobile/tablette                                       |
| Moyenne  | Flèches chapitre et barre basse flottante recouvrent le texte                                                         | captures mobile/tablette                                      |
| Moyenne  | 20 px sur 342 px de large : 25–30 caractères/ligne, 7,2 écrans de lecture                                             | mesures                                                       |
| Faible   | « Note » absent de la feuille mobile                                                                                  | `hidden lg:flex`                                              |
| Faible   | Libellés de 10–11 px (barre basse, puces)                                                                             | classes `text-10`, `text-11`                                  |

---

## 9. Bandeaux et consentement

Deux bandeaux apparaissent selon le contexte :

1. **Suggestion de langue** : pilule noire avec globe, bouton blanc « Choose your language » et croix. Elle est basée sur la langue du navigateur/géolocalisation ; dans nos captures `en-US`, elle est en anglais sur une page française. Sur mobile, elle recouvre la barre contextuelle ; sur desktop, elle recouvre le compagnon.
2. **Cookies** : carte blanche en bas, texte explicatif, lien « Politique de confidentialité », bouton noir « OK ». Sur mobile et tablette, elle recouvre le texte et la navigation. **Il n’y a pas de « Refuser » ni de « Gérer »** : le consentement n’est pas librement donné, et l’expérience de première visite est bloquée.

Pour VersyFlow, qui est local-first, le bon modèle est : pas de bandeau cookies si aucun traceur ; si un jour il y a de l’analytics, un bandeau non bloquant avec « Accepter », « Refuser » et « Gérer » de même poids visuel, hors de la colonne de lecture.

---

## 10. Poids et technique

- 473 858 octets de HTML, 878 éléments, 33 boutons, 51 liens, 2 champs de recherche, 1 image.
- 62 `<script>`, 5 feuilles de style, préchargement de Source Serif 4, Typekit pour Aktiv Grotesk/IvyPresto.
- Next.js/React avec rendu serveur et payload RSC ; Headless UI pour les popovers/onglets.
- New Relic, Google Tag Manager : instrumentation réelle, mais poids et dépendances tierces.
- Texte biblique rendu côté serveur : le contenu est lisible avant l’hydratation, ce qui est un vrai avantage perçu.
- Le compagnon et les menus sont client-side ; la feuille d’actions est présente dans le DOM mais `inert` jusqu’à l’ouverture.

Leçon pour VersyFlow : **rendre le texte immédiatement**, charger les outils ensuite. Une app locale peut faire encore mieux : pas de payload RSC de 474 Ko, pas de 62 scripts, pas de Typekit externe. Garder le rendu du chapitre en statique/SSG et auto-héberger les polices.

---

## 11. Ce qu’on garde pour VersyFlow

### Priorité 0 — à faire avant d’ajouter des écrans

1. **Un vrai mode lecture** : colonne de 600 px, serif pour le texte, sans-serif pour l’UI, 18 px mobile / 20 px desktop, interligne 1,6–1,7, 45–75 caractères par ligne.
2. **Une barre contextuelle collante** : passage, version, « Aa », audio. Cibles ≥ 44 px, pas 32 px.
3. **Une feuille d’actions verset** : « Mémoriser », « Marquer comme appris », « Note », « Écouter », « Partager », « Comparer ». Accessible au clavier, avec des libellés de couleur explicites.
4. **Un token de rouge texte** : garder le framboise vif pour les accents, utiliser une variante sombre ≥ 4,5:1 pour le texte. Ne jamais coder l’information par la couleur seule.

### Priorité 1 — la structure qui fait gagner du temps

5. **Compagnon** : panneau latéral desktop, drawer mobile, onglets « Explorer » / « Notes », sections « À propos », « Passages associés », « Versets populaires ». Fermable.
6. **Deep links par verset** : `id` stable, route partageable, retour au verset.
7. **Navigation responsive** : rail desktop, 4 destinations en bas sur mobile (64 px), pilule flottante sur tablette. Safe-area, 5 entrées maximum.
8. **Mode plein écran** : masquer rail/compagnon/footer, garder une sortie visible, mémoriser le choix.
9. **Barre audio persistante** : variable `--audio-bar-h`, contenu paddé, feuille d’actions décalée au-dessus.

### Priorité 2 — la profondeur, sans bruit

10. **Versets populaires / passages associés** en fin de chapitre, pas dans la colonne de lecture.
11. **Plans / parcours** comme « Continuer à explorer », avec un compteur.
12. **Bandeaux non bloquants** : langue et consentement hors de la colonne de lecture, avec refus aussi visible que l’acceptation.

### Ce qu’il ne faut pas copier

- Le rouge `#FF3D4D` pour un paragraphe de 20 px.
- Les puces à 10 px et les contrôles de barre à 32 px.
- Les titres de section en `<span>`.
- Les actions verset réservées au tactile.
- Les flèches chapitre fixes qui recouvrent le texte.
- Le bandeau cookies avec un seul « OK ».
- Le 20 px par défaut sur 390 px de large, qui allonge le chapitre de 72 %.

---

## 12. Prochaine étape proposée

Transformer cette étude en un lot design VersyFlow, dans cet ordre :

1. **Lecteur** : mode lecture, colonne 600 px, typographie responsive, barre contextuelle.
2. **Action verset** : feuille avec mémorisation, note, écoute, partage ; clavier + contrastes.
3. **Compagnon** : panneau latéral / drawer, contenu contextuel et passages associés.
4. **Navigation** : rail desktop, barre basse mobile, pilule tablette, plein écran.
5. **Audit** : contraste, cibles 44 px, titres sémantiques, focus, `prefers-reduced-motion`.

Les captures sont dans ce dossier ; les originaux haute résolution sont dans `/tmp/youversion/`.

---

## 13. Mise en œuvre dans VersyFlow (lot design)

Le lecteur Bible de VersyFlow reprend maintenant les quatre apports les plus
utiles de l’étude, sans copier les défauts relevés.

### 13.1 Ce qui a changé

| Zone                  | Avant                                               | Après                                                                                                                         |
| --------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| En-tête               | Grand titre « Marc » + « Chapitre 7 » dans le texte | En-tête de page « Marc 7 » + retour ; pour un chapitre structuré, le texte ouvre directement sur son premier titre de section |
| Barre contextuelle    | Réglages éparpillés, pas de traduction visible      | Barre collante : traduction (`LSG`), `Aa`, mode focus, compagnon ; cibles 44 px                                               |
| Compagnon             | Absent                                              | Panneau latéral ≥ 1100 px, feuille basse en dessous ; verset sélectionné, concepts, note, passages liés, mémoriser, comparer  |
| Sélection d’un verset | Barre flottante desktop uniquement                  | Même barre, transformée en **feuille d’actions mobile** : référence + « Mémoriser » + 8 actions sur deux rangées              |
| Colonne de lecture    | Titre et texte mêlés, largeur variable              | Coquille lecteur pleine largeur, mesure de lecture `62ch`, compagnon à droite, rail conservé                                  |
| Navigation mobile     | Recherche/profil absents de l’en-tête               | Recherche et profil ajoutés à l’en-tête mobile, sans retirer d’entrée de la barre basse                                       |

### 13.2 Captures après modification

| Écran                                        | Image                                                 |
| -------------------------------------------- | ----------------------------------------------------- |
| Desktop 1440, lecteur + compagnon            | ![Après desktop](after-desktop.png)                   |
| Desktop 1440, verset sélectionné + compagnon | ![Après sélection](after-desktop-selection.png)       |
| Tablette 820, rail + lecture                 | ![Après tablette](after-tablet.png)                   |
| Mobile 390, lecteur                          | ![Après mobile](after-mobile.png)                     |
| Mobile 390, feuille d’actions d’un verset    | ![Après feuille verset](after-mobile-sheet.png)       |
| Mobile 390, compagnon en feuille             | ![Après compagnon mobile](after-mobile-companion.png) |

### 13.3 Décisions de design

- **Un seul titre fort** : l’en-tête porte le passage ; le titre de chapitre
  reste dans le flux pour l’accessibilité et pour les chapitres suivants, mais
  il est compact pour le chapitre d’arrivée.
- **La lecture d’abord** : le texte commence haut, sans carte ni carrousel ;
  la barre d’outils est discrète et collante.
- **Divulgation progressive** : le compagnon est visible sur grand écran et
  devient une feuille sur mobile ; il ne vole jamais la largeur du texte.
- **Une action primaire** : « Mémoriser » est le seul bouton plein dans la
  feuille d’actions et dans le compagnon ; les autres actions sont des
  commandes secondaires nommées.
- **Zéro couleur en dur** : les nouveaux styles passent par `--acc`, `--tx`,
  `--mut`, `--surface`, `--bd` ; le framboise reste un accent, jamais un fond
  de texte courant.
- **Cibles** : 44 px minimum pour la barre, la feuille et le compagnon ;
  `prefers-reduced-motion` conservé.

### 13.4 Validation

| Contrôle                 | Résultat                                  |
| ------------------------ | ----------------------------------------- |
| `npm run typecheck`      | OK                                        |
| `npm test`               | 301 fichiers, 2 528 tests, 0 échec        |
| `npm run playbook:audit` | 42 PASS, 10 PARTIAL, 0 FAIL ; système 6/6 |
| `npm run build`          | OK (Vite)                                 |

Le lecteur et la mémorisation n’utilisent plus `Array.prototype.toSorted`,
indisponible avant Safari 16.4 : la copie triée passe par `[...tableau].sort()`.
Les identifiants v4 passent par `src/lib/uuid.ts` : `crypto.randomUUID()` est
absent hors contexte sécurisé (une URL HTTP sur le réseau local, par exemple)
et dans les anciens navigateurs ; le helper retombe sur
`crypto.getRandomValues()` puis `Math.random`. Des tests de compatibilité
verrouillent ces deux règles.

Le compagnon charge désormais uniquement le chapitre affiché pour ses tags
sémantiques (`loadBibleChapter`) au lieu de reconstruire tout le canon
(`loadTranslationBooks`) : ouvrir un chapitre ne déclenche plus 300 requêtes
de chapitres avant d’afficher le choix du verset.

### 13.5 Rendu éditorial du texte

Le texte seul ne donne ni titres de section, ni références de parallèles, ni
découpage en paragraphes. Ces informations sont portées par
`src/domains/bible/reader-sections.ts` et rendues par `ManuscriptView` :

- **Titre de chapitre** centré, puis **titres de section** en serif, `h2`
  relié à sa section par `aria-labelledby` ; le titre de chapitre compact
  disparaît quand un titre de section prend le relais.
- **Référence de parallèles** en serif italique, sous le titre.
- **Paragraphes** avec première ligne indentée (`0,9 em`), pour retrouver le
  rythme d’une page imprimée plutôt qu’un bloc unique.
- **Numéros de versets** en exposant, gris et à `0,68 em` : ils restent
  cliquables, mais ne concurrencent plus le texte ni le surlignage.
- Le repli reste inchangé pour les chapitres sans structure vérifiée : un seul
  flux, sans titre inventé.

| Écran                         | Image                                               |
| ----------------------------- | --------------------------------------------------- |
| Desktop 1440, rendu éditorial | ![Typographie claire](reader-typography-light.png)  |
| Desktop 1440, thème sombre    | ![Typographie sombre](reader-typography-dark.png)   |
| Mobile 390                    | ![Typographie mobile](reader-typography-mobile.png) |

La structure est renseignée pour **Marc 7** dans ce lot, à partir des titres
et références visibles dans la capture YouVersion. Les autres chapitres
conservent le flux simple tant qu’une structure vérifiée n’est pas fournie :
aucun titre n’est inventé à partir du texte.

Les points volontairement laissés de côté dans ce lot : audio, plans de
lecture, versets populaires, et la barre de navigation flottante de tablette.
Ils supposent des données ou des services qui n’existent pas encore dans le
mode local ; le lecteur et le compagnon sont prêts à les accueillir.
