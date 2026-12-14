# VersyFlow — Dossier « Premium »

**Objet :** faire percevoir VersyFlow comme une app premium dès les premières secondes, sur tout l'écosystème (iOS, Android, macOS, Windows, Linux).
**Périmètre :** typographie de lecture, mouvement et micro-animations, skeletons et états, haptique, microcopy, moments signature, qualité.
**Version :** 0.8 — 28 novembre 2026 — document vivant, à faire avancer par décisions (voir §13).
**Changements v0.2 :** vérifications typographiques ajoutées (axe `opsz` de Source Serif 4, risques opsz/basse vision, WebKit, diacritiques africains), pistes D1 en discussion (§4.2), sources complétées (§15). Aucune décision n'a été modifiée.
**Changements v0.3 :** décisions D2 à D6 validées (voir §13) ; **D1 reste ouverte**.
**Changements v0.4 :** décisions D7 à D10 validées (voir §13) ; durées des jetons de mouvement recalculées ; ressort `tap` raidi ; jetons `linear()` générés (Annexe A) ; support View Transitions vérifié.
**Changements v0.5 :** « Test des 30 secondes » rendu exécutable par l'agent dans Chromium (critères mesurables, seuils, périmètre humain résiduel), suite à un commentaire de relecture.
**Changements v0.6 :** D11 reformulée suite à un commentaire de relecture : un squelette conçu pour **chaque** écran, affiché seulement au-delà du délai de 200 ms (§6.2, §6.3, §11.3). D11 validée en v0.7.
**Changements v0.7 :** D11 validée (§13).
**Changements v0.8 :** §7.1 corrigé : il existe un contournement non standard pour l'haptique web sur iOS Safari (interrupteur HTML), fragile ; D12 en discussion.

---

## 0. Comment lire ce document

- Pour chaque décision : **Recommandation principale** (fort impact), puis **Alternatives**.
- Notation : **Impact** ★ à ★★★ · **Effort** S / M / L.
- Niveaux de confiance : **[Établi]** vérifié dans une source citée en §15 · **[Probable]** cohérent avec les pratiques courantes, non vérifié ici · **[À vérifier]** à tester avant d'engager.
- Aucune décision de ce document ne touche à la logique métier (FSRS, sync, données). Tout reste en couche de présentation.

---

## 1. Résumé exécutif : les 10 leviers, classés

| #   | Levier                                                                                                                                                    | Impact | Effort |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| 1   | **Système typographique du verset** (police par défaut, interlignage, numéros de versets, longueur de ligne, `text-wrap`)                                 | ★★★    | M      |
| 2   | **Le verset est un objet persistant** : il ne saute jamais quand on change de mode (transition d'élément partagé)                                         | ★★★    | M      |
| 3   | **4 jetons de mouvement** (ressorts en CSS pur) + une seule animation « héroïne » par écran                                                               | ★★★    | M      |
| 4   | **Politique de skeletons** : un squelette conçu pour chaque écran, affiché seulement au-delà de 200 ms, durée minimale, fidélité de forme, fondu enchaîné | ★★     | S      |
| 5   | **Matrice d'états complète** (vide, première utilisation, erreur, hors-ligne…) × thèmes × tailles × FR/EN                                                 | ★★★    | L      |
| 6   | **Microcopy** : voix, lexique unique, moteur de typographie française (espaces insécables)                                                                | ★★★    | M      |
| 7   | **Haptique sémantique** via Capacitor, avec réglage, sans dépendre d'elle                                                                                 | ★★     | S      |
| 8   | **Barre flottante de modes** : étiquette du mode actif, cibles tactiles, masquage clavier, sans swipe de bord                                             | ★★     | S      |
| 9   | **5 moments signature** (premier lancement, verset validé, fin de session, retour, récap Famille)                                                         | ★★★    | M      |
| 10  | **Budgets de performance + garde-fous Android d'entrée de gamme**                                                                                         | ★★★    | M      |

**Pari central :** le luxe d'une app monochrome ne vient pas de la couleur. Il vient de la typographie, de l'espace, de la précision du mouvement et de la qualité des états rares.

---

## 2. Les 7 lois du premium appliquées à VersyFlow

1. **Retenue.** L'accent est rare : il n'apparaît que sur l'interactif, et un seul moment « plein » par session (le verset validé).
2. **Continuité.** Rien n'apparaît ni ne disparaît sans trajectoire. Le verset est le fil rouge de tous les modes.
3. **Précision.** Rayons concentriques (rayon intérieur = rayon extérieur − marge), bordures de 1 px à faible opacité, alignement optique des icônes, échelle d'espacement 4/8.
4. **Réactivité.** Retour visuel à une action en moins de 100 ms, mouvement interruptible, aucun saut de mise en page.
5. **Calme.** Pas de confettis, pas de rebond partout, pas de clignotements. Le registre est contemplatif.
6. **Cohérence.** Un seul jeu de jetons (espacement, durée, ressort, ton) appliqué partout.
7. **Soin des bords.** Les états vide, erreur, hors-ligne et première utilisation sont aussi soignés que l'écran plein.

**Test des 30 secondes — exécuté par l'agent dans Chromium** (avant chaque jalon, en clair et en sombre, viewport mobile ≈ 390 × 844, `prefers-reduced-motion` testé en _no-preference_ puis _reduce_, CPU bridé ×4 pour approcher un appareil d'entrée de gamme **[Probable : approximation, pas un substitut à un vrai appareil]**).

| #   | Critère                                                    | Vérification par l'agent                                                                                                                                                                                                                                                                                                   | Seuil de réussite                                                                                              |
| --- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Le premier écran apparaît sans saut ni scintillement       | `PerformanceObserver` sur `layout-shift` du chargement jusqu'à 3 s ; captures à 0, 100, 250 et 500 ms comparées image à image                                                                                                                                                                                              | CLS = 0 sur les écrans à données locales ; aucune image intermédiaire vide, clignotante ou changeant de police |
| 2   | Le verset est la chose la plus belle de l'écran            | Proxys mesurés : verset = texte le plus grand de l'écran hors titre de page ; contraste ≥ 7:1 (WCAG AAA) ; captures clair/sombre jointes au rapport                                                                                                                                                                        | Proxys réussis ; **jugement final : toi, sur les captures**                                                    |
| 3   | Changer de mode ne fait jamais « sauter » le texte         | `getBoundingClientRect()` du verset avant, pendant (échantillons ≈ 16 ms) et après chacun des 4 modes                                                                                                                                                                                                                      | Position inchangée à ± 1 px pendant tout le changement ; CLS = 0                                               |
| 4   | Aucune animation ne dépasse 600 ms ni ne bloque une action | `document.getAnimations()` (durée + délai) sur chaque parcours ; durée de `ViewTransition.finished` ; clic envoyé en cours d'animation                                                                                                                                                                                     | Animations ≤ 600 ms ; view transitions ≤ 400 ms (D8) ; réponse visuelle au clic < 100 ms (loi n° 4)            |
| 5   | Aucun texte technique, aucun point d'exclamation superflu  | Extraction du texte visible de chaque écran de la matrice d'états (FR et EN), **hors conteneur du verset** : `!`, `undefined`, `null`, `NaN`, `[object`, `{{`, clés de traduction brutes, codes d'erreur, traces, mots interdits du lexique (« Oups »), mots en MAJUSCULES, espace ordinaire avant `: ; ! ? »` en français | 0 occurrence, hors liste blanche validée                                                                       |
| 6   | Un écran vide donne envie d'agir                           | Sur chaque état `vide` et `première utilisation` : action principale visible, cible ≥ 44 × 44 px, libellé commençant par un verbe, aucun cul-de-sac                                                                                                                                                                        | Structure conforme ; **ton : toi**                                                                             |
| 7   | Un mot faux ne donne pas envie de fermer l'app             | Scénario scripté en masquage avec un mot faux : icône + texte (jamais la couleur seule), ni modale ni toast, message disant ce qui est sauf et quoi faire, action de reprise présente, retour ≤ 600 ms                                                                                                                     | Structure conforme ; **ton : toi**                                                                             |

- **Limite du critère 4 :** les animations pilotées en JavaScript par Motion peuvent ne pas apparaître dans `getAnimations()` **[Probable]** ; compléter par un enregistrement vidéo et une trace de performance.
- **Rapport de l'agent :** tableau réussite/échec par critère et par écran, valeurs mesurées, captures. L'agent ne modifie rien ; il s'arrête et attend ta validation.
- **Reste à faire sur vrai appareil (hors portée de Chromium) :** rendu WebKit/iOS (repli des View Transitions sur iOS ≤ 17, comportement d'`opsz`), Android System WebView ancienne, 60 images/s sur entrée de gamme (Tecno, Infinix, Samsung), haptique, clavier virtuel et zones sûres, lisibilité en plein soleil. Un moteur WebKit ou Firefox peut être ajouté au même scénario si l'outil de l'agent le permet **[Probable]**.

---

## 3. Hypothèses sur la stack

- **React** (web app responsive). **[À vérifier]** : emballage Capacitor pour iOS/Android ? Desktop via PWA installable ou conteneur ?
- Implications :
  - Capacitor couvre iOS, Android et le web, pas le desktop natif. Le desktop passe par une PWA ou un conteneur séparé.
  - Les WebViews dépendent du moteur de chaque OS. Sur Android, la version de **Android System WebView** peut être ancienne sur les appareils d'entrée de gamme **[Probable]** : tout effet moderne doit avoir une version de repli.
- Principe directeur (guide Vercel) : privilégier **CSS > Web Animations API > bibliothèques JS** pour les animations.

---

## 4. Typographie

### 4.1 Constat sur l'existant

Réglages actuels : _Police du thème_ (Lora « Littéraire », Spectral « Raffiné »), _Police des passages_ (Source Serif 4, Lora, EB Garamond, Crimson Pro, Merriweather, Playfair Display), _Présentation_ (Texte ensemble / Versets en blocs), _Défilement_ (Lecture continue / Chapitre par chapitre), _Taille_.

**Points forts :** l'échantillon est affiché avec un vrai verset (Psaume 23:1) et la référence ; les polices sont libres (OFL) pour la plupart.
**Points faibles :**

- Six polices de verset + deux polices de thème = **huit choix**. Trop de choix dilue l'impression de maîtrise (les liseuses de référence proposent peu d'options, bien dessinées).
- Playfair Display est une police de **titrage** à fort contraste (traits fins) ; elle n'est pas faite pour le texte courant. **[Établi]** (documentation du paquet : adaptée aux titres).
- Aucune indication de ce que chaque police **change** pour l'usage (lisibilité, ambiance).

| Police                        | Nature                                                                                                                                                                                              | Verdict VersyFlow                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Literata** (à ajouter)      | Police variable (graisse 200–900, axe de taille optique 7–72), conçue pour la lecture sur écran, licence OFL **[Établi]**                                                                           | **Défaut proposé**                                                                                             |
| **Source Serif 4**            | Sérif de texte d'Adobe                                                                                                                                                                              | Valeur sûre ; défaut alternatif sans migration. Axe de taille optique `opsz` (5 tailles optiques) **[Établi]** |
| **Spectral**                  | Conçue par Production Type pour Google Fonts, pensée pour la lecture longue sur écran ; 7 graisses + italiques, petites capitales ; licence OFL **[Établi]**. Non variable → limiter à 2-3 graisses | « Raffiné »                                                                                                    |
| **Lora**                      | Sérif contemporaine à tracé calligraphique                                                                                                                                                          | « Littéraire » **[Probable]**                                                                                  |
| **Merriweather**              | Sérif robuste, grande hauteur d'œil                                                                                                                                                                 | « Lisible » (basse vision, écrans peu denses) **[Probable]**                                                   |
| **EB Garamond / Crimson Pro** | Inspirées de Garamond ; traits fins                                                                                                                                                                 | Beau en grande taille ; à tester à petite taille sur écrans peu denses **[À vérifier]**                        |
| **Playfair Display**          | Titrage, fort contraste **[Établi]**                                                                                                                                                                | **Retirer des passages** ; usage éventuel : titre ≥ 28 px                                                      |

### 4.2 D1 — Police du verset

- **Recommandation principale (★★★ · M) :** défaut = **Literata**, avec l'axe de taille optique activé automatiquement (`font-optical-sizing: auto`). Réduire la liste à **5 personnalités nommées par caractère, pas par nom de police** :
  1. **Lecture** — Literata (défaut)
  2. **Classique** — Source Serif 4
  3. **Raffiné** — Spectral
  4. **Littéraire** — Lora
  5. **Lisible** — Merriweather
- **Alternative A (zéro migration) :** garder la liste actuelle sans Playfair, défaut Source Serif 4. Gain de polish plus faible.
- **Alternative B (retenue maximale) :** 3 choix seulement (Lecture, Raffiné, Lisible).
- Chaque option affiche le même verset réel dans sa police, avec un sous-titre humain (« Confortable et neutre », « Élégante et posée »…).

**Points de vigilance (v0.2, vérifiés) :**

- **`opsz` et basse vision.** Les navigateurs font correspondre la valeur d'`opsz` à la taille CSS en px **[Établi]**. En taille XL, Literata et Source Serif 4 basculent donc vers une coupe plus fine et plus contrastée. Piste : lier `opsz` aux jetons de taille (S/M/L/XL) via une variable CSS, avec un plafond à calibrer sur appareil, plutôt que `auto`.
- **WebKit.** Des bugs sur `opsz` ont existé (valeur par défaut rendue à la taille courante) **[Établi]**. Test opsz obligatoire sur WebView iOS (phase 2).
- **Diacritiques africains.** Le risque est dans les paires base/signe (ex. ɛ + ton), pas seulement dans la présence des glyphes **[Établi]**. Chaîne de test : `ɖ ɛ ɔ ŋ ƒ ʋ ɣ Ɖ Ɛ Ɔ Ŋ Ƒ Ʋ Ɣ ɛ́ ɛ̀ ɔ́ ɔ̀ ɛ̃ ɔ̃ ọ̀ ẹ́ ṣ gb kp hw xw ny`, à passer sur chaque candidate (outils : Wakamai Fondue, shaperglot).
- Couverture de Literata : 521 langues annoncées (Fontsource) ; **ne prouve pas** les paires base/signe ci-dessus **[À vérifier]**. Plage `opsz` de Literata (7–72) **[À vérifier]**.

**Pistes en discussion (aucune décision) :**

- Passer de 5 à 4 personnalités en retirant **Lora** (registre proche de Literata).
- Tester **Newsreader** (serif de lecture à l'écran, axes `opsz` + graisse, OFL) pour le slot « Raffiné » ; sous-ensembles Google Fonts limités à latin + vietnamien, couverture africaine **[À vérifier]**.
- Repli africain : Noto Serif (retenu) ; **Charis SIL** à tester **[Probable]**.
- Page comparative (Psaume 23:1, alias test, tailles S/M/XL, clair/sombre) pour trancher D1 sur pièce.

### 4.3 D2 — Police du thème et de l'interface

- **Recommandation principale (★★ · S) :**
  - **Interface** (boutons, navigation, étiquettes) en **police système** de chaque OS : gratuite en octets, rendu natif.
  - **« Voix » de l'app** (verset, références, grands titres) : **la même sérif** que le verset, pour une identité unique.
  - Supprimer le réglage séparé « Police du thème ». **[Validé v0.3]**
  - **Texte libre (alias du mode Famille) :** pile de polices explicite (voix sérif → repli africain testé → système), sans dépendre de la police système : le repli des polices système pour ɖ ɛ ɔ ŋ ƒ ʋ ɣ n'est pas vérifié, notamment sur les surcouches Tecno/Infinix **[À vérifier sur appareil]**.
  - Tester `tabular-nums` sur la police système de chaque OS (intervalles FSRS, compteurs) **[À vérifier]**.
- **Alternative :** sans-serif de marque embarquée (Inter, Geist…) pour une cohérence parfaite entre OS, au prix d'octets et d'un rendu moins « natif ».
- Garde-fou : fixer les hauteurs de ligne en jetons, car les polices système ont des métriques différentes d'un OS à l'autre.

### 4.4 D3 — Présentation des versets

- **Recommandation principale (★★★ · M) :** ajouter un 3ᵉ choix **« Automatique (recommandé) »** :
  - livres narratifs et épîtres → **Texte ensemble** (paragraphes continus) ;
  - Psaumes, Proverbes, Job, Cantique des cantiques, Ecclésiaste, Lamentations → **Versets en blocs** (un verset par ligne). Règle par livre en v1 ; coupures de poésie de la source à vérifier. **[Validé v0.3]**
- **Numéros de versets :** petits, en exposant, en encre tertiaire, avec espace insécable derrière ; **réglage Afficher/Masquer, **visibles par défaut** (les numéros servent de repère de sélection pour la mémorisation) (les éditions « Reader's Bible » et plusieurs apps proposent un texte sans numéros pour la lecture continue **[Établi]**).
- **Alternative :** conserver les deux modes actuels sans mode automatique ; ajouter seulement l'interrupteur de numéros.
- **À vérifier :** le texte source contient-il des coupures de poésie ? Sinon, « versets en blocs » reste la meilleure approximation.

### 4.5 D4 — Défilement des chapitres

- **Recommandation principale (★★ · M) :** défaut **Chapitre par chapitre** (plus contemplatif), avec :
  - glissement horizontal entre chapitres via une transition animée, chapitre suivant préchargé ;
  - position de lecture mémorisée par chapitre ;
  - mince ligne de progression ;
  - en **Lecture continue**, rendu paresseux des chapitres hors écran (`content-visibility: auto` ou liste virtualisée) pour tenir 60 fps sur Android d'entrée de gamme **[Probable]**.
- **Alternative :** défaut en lecture continue pour les lecteurs avancés.

### 4.6 D5 — Taille et réglages de lecture

- **Recommandation principale (★★ · S) :**
  - **5 crans nommés** (noms à définir), sans curseur continu, avec **aperçu en direct sur le vrai verset** ; chaque cran fixe taille, interlignage et `opsz` (table de jetons à calibrer sur appareil) **[Validé v0.3]** ;
  - respecter l'échelle de police du système (Dynamic Type / taille de police Android) : tailles en `rem`, jamais en `px` fixes ;
  - interlignage qui s'ajuste légèrement avec la taille ;
  - largeur de colonne en `ch` (≈ 45 à 75 caractères) ;
  - mémoriser un **profil de lecture** (police + taille + interligne + numéros) comme un seul « Style ».
- **Alternative :** laisser le réglage de taille purement système.

### 4.7 D6 — Règles typographiques fines (à appliquer partout)

- Texte du verset : **aligné à gauche**, sans justification ni césure ; interlignage de 1,55 à 1,7.
- `text-wrap: balance` pour les titres, `text-wrap: pretty` pour les paragraphes (évite les mots orphelins) **[Probable]**.
- `font-variant-numeric: tabular-nums` pour compteurs, séries, intervalles ; chiffres alignés **[Établi]** (guide Vercel).
- `font-synthesis: none` : jamais de gras ou d'italique « fabriqués ».
- `font-optical-sizing` est actif par défaut **[Établi]** : l'écrire ne suffit pas ; le levier est le contrôle d'`opsz` (voir §4.2).
- Références (« Psaume 23:1 ») : espace insécable entre livre et numéro, chiffres alignés.
- Guillemets, apostrophes et points de suspension typographiques (’ « » …).

**Chargement des polices :**

- auto-héberger via Fontsource (paquets OFL) ; ne précharger que la **police par défaut** ;
- sous-ensembles latin + latin étendu ; `font-display: swap` avec **police de repli à métriques corrigées** (`size-adjust`, `ascent-override`) pour éviter le saut de mise en page ;
- budget initial : **une seule famille** dans le bundle de démarrage ; les autres chargées au premier choix puis mises en cache pour l'offline ; poids exact **[À mesurer]**.

**Couverture des caractères (Bénin et Afrique de l'Ouest) :**

- Les alias du mode Famille sont en texte libre : tester **ɖ ɛ ɔ ŋ ƒ ʋ ɣ** et les tons (ọ̀, ɛ́) sur chaque police.
- Prévoir **Noto Serif** en repli pour ces caractères (couverture d'environ 772 langues, dont l'éwé **[Établi]**) via `unicode-range`. **[À vérifier]** avec une chaîne de test.

---

## 5. Mouvement

### 5.1 Jetons de mouvement (4)

Les ressorts sont du modèle masse-ressort-amortisseur standard. Le coefficient d'amortissement ζ = amortissement / (2 × √(raideur × masse)) donne le caractère : ζ = 1 → sans rebond ; ζ < 1 → rebond léger.

| Jeton             | Usage                                               | Paramètres proposés                                               | ζ      | Durée indicative                                           |
| ----------------- | --------------------------------------------------- | ----------------------------------------------------------------- | ------ | ---------------------------------------------------------- |
| `motion-tap`      | pression de bouton, case, bascule                   | masse 1 · raideur 700 · amortissement 53                          | 1,0    | 90 % à ≈ 150 ms · stabilisé à ≈ 220 ms                     |
| `motion-standard` | apparition de cartes, calendrier, éléments de liste | masse 1 · raideur 300 · amortissement 26                          | ≈ 0,75 | 90 % à ≈ 160 ms · stabilisé à ≈ 330 ms (dépassement 2,8 %) |
| `motion-panel`    | sheets, barre de modes, barre latérale              | masse 1 · raideur 180 · amortissement 24                          | ≈ 0,9  | 90 % à ≈ 250 ms · stabilisé à ≈ 345 ms (dépassement 0,2 %) |
| `motion-reveal`   | révélation du verset, diff, moments signature       | courbe d'entrée douce (type ease-out quint) + décalage entre mots | n/a    | 400-600 ms                                                 |

- Sorties : environ 65 % de la durée de l'entrée.
- **Recalcul v0.4 (modèle masse-ressort-amortisseur, intégration numérique) :** les ζ du dossier sont exacts ; `tap` (raideur 400) atteignait 90 % en 194 ms, au-delà de la durée visée, d'où la raideur portée à 700. La durée perçue correspond au passage à 90 % ; « stabilisé » = écart permanent < 2 %. Valeurs toujours à valider sur appareil. **[Validé v0.4]**
- **Mise en œuvre sans bibliothèque :** la fonction CSS `linear()` approxime un ressort en CSS pur. Support : Chrome 113, Edge 113, Firefox 112, Safari 17.2 **[Établi]**. Générer les points avec l'outil « linear easing generator », les stocker dans des variables CSS, et prévoir un repli `cubic-bezier` pour les WebViews anciennes.
- Valeurs à **valider sur appareil réel** : ce sont des points de départ, pas des vérités.

### 5.2 Règles de mouvement

- Animer uniquement **position (transform) et opacité** ; jamais flou, ombre ni hauteur. Pour replier une hauteur : technique `grid-template-rows` 0fr → 1fr **[Probable]**.
- Toute animation est **interruptible** par l'utilisateur, **input-driven** (pas d'autoplay), avec une **origine de transformation** cohérente avec ce qui la déclenche **[Établi]** (guide Vercel).
- **Une animation héroïne par écran.**
- **Trois niveaux de mouvement** : _Complet_, _Réduit_ (fondus ≤ 150 ms à la place des déplacements), _Aucun_ ; initialisé depuis `prefers-reduced-motion`, modifiable dans les réglages. Dégradation automatique vers _Réduit_ si les images tombent sous un seuil : **à sens unique dans la session** (jamais de retour automatique vers _Complet_), avec hystérésis, et réversible dans les Réglages. **[Validé v0.4]**

### 5.3 Stack technique en trois niveaux

1. **CSS** : survol, pression, fondus, glissements, ressorts via `linear()`. Coût JS nul.
2. **View Transitions (même document)** : navigation entre écrans et éléments partagés (carte du verset → page de mémorisation ; verset persistant entre modes). **Baseline « Newly available » depuis le 14 octobre 2025** dans les trois moteurs **[Établi]**. Dans une WebView iOS, la disponibilité dépend de la version d'iOS (Safari 18+) **[À vérifier]** ; repli = fondu.
3. **Motion** (ex-Framer Motion) pour ce que le CSS ne fait pas bien : sorties animées, gestes, glisser, réorganisation. **Obligatoire :** `LazyMotion` + composant `m` (≈ 5-6 Ko au départ), `domAnimation` (+24 Ko) ; `domMax` (+38 Ko) chargé **seulement** sur les écrans à glisser ou à mise en page animée (Famille, arbre). Le composant `motion` complet pèse environ 34 à 43 Ko **[Établi]**.

- **Alternatives :** React Spring (non évalué ici) ; ou Motion complet partout (plus simple, plus lourd).
- **Notes de support View Transitions (v0.4) :** même document : Chrome/Edge 111, Firefox 144, Safari 18 ; iOS ≤ 17.7 : non supporté, donc repli en fondu **[Établi]**. `view-transition-class` : Safari 18.2 minimum ; groupes imbriqués : Chrome 140 seulement **[Établi]** → ne pas en dépendre. Version Android System WebView des appareils de référence **[À vérifier sur appareil]**.
- **Interruptibilité :** une view transition de document bloque probablement les événements de pointeur sur tout le document pendant sa durée **[Probable]**. Usage réservé aux changements de mode et de page, durée ≤ 400 ms, appel direct à `document.startViewTransition` avec détection et repli en fondu ; les éléments qui doivent rester interruptibles (sheets, barre de modes, classement) passent par CSS ou Motion. **[Validé v0.4]**
- **Sheets (D9) :** `vaul` en **version figée**, derrière un composant `Sheet` interne (ouvert, crans, fermeture) pour pouvoir le remplacer sans toucher aux écrans. Raison : `vaul` gère le glisser en événements de pointeur natifs, sans Motion ; un sheet maison sur Motion imposerait `domMax` (+38 Ko) sur tous les écrans à sheet. Maintenance : signaux contradictoires (analyse Snyk « saine » ; autre analyse notant un README réduit à un avis de non-maintenance) ; paquet en 1.1.2, forte utilisation ; état réel du dépôt **[À vérifier]**. **[Validé v0.4]**
- **Gestes :** pas de swipe depuis le bord (conflit avec le geste de retour iOS) ; tout geste a une alternative au toucher et au clavier **[Établi]** (guide Vercel).

### 5.4 Catalogue des micro-animations (à implémenter élément par élément)

| Élément                          | Comportement premium                                               | Jeton      | Haptique            | Réduit             |
| -------------------------------- | ------------------------------------------------------------------ | ---------- | ------------------- | ------------------ |
| Bouton principal                 | léger enfoncement (échelle ≈ 0,97) puis retour                     | `tap`      | impact léger        | opacité            |
| Case / bascule                   | remplissage net, pas de rebond                                     | `tap`      | sélection           | fondu              |
| Barre de modes (replier/déplier) | pastille qui se transforme en barre                                | `panel`    | –                   | fondu              |
| Indicateur de mode actif         | glisse d'une icône à l'autre                                       | `standard` | sélection           | saut net           |
| **Changement de mode**           | le verset reste en place, seul son traitement change               | `panel`    | sélection           | fondu              |
| Révélation progressive           | mots en fondu + glissement de quelques pixels, cadence de lecture  | `reveal`   | impact léger doux   | fondu              |
| Masquage : mot juste             | le mot se pose dans son emplacement, le trait se dissout           | `standard` | succès doux         | fondu              |
| Masquage : mot faux              | léger tremblement horizontal 2-3 px, icône + texte                 | `tap` ×2   | avertissement       | texte seul         |
| Flashcard                        | retournement 3D (version haut de gamme) ou fondu enchaîné (repli)  | `panel`    | impact léger        | fondu              |
| Boutons de note FSRS             | affichent l'intervalle prévu en chiffres alignés                   | `tap`      | impact léger        | –                  |
| Écriture : validation + diff     | les mots se confirment l'un après l'autre ; écarts soulignés       | `reveal`   | succès              | affichage direct   |
| Score                            | défilement des chiffres alignés                                    | `standard` | –                   | valeur directe     |
| Carte verset (accueil) → page    | la carte se déploie (élément partagé)                              | `panel`    | –                   | fondu              |
| Sheet                            | crans de hauteur, résistance élastique, fermeture selon la vitesse | `panel`    | sélection aux crans | fondu              |
| Toast / Annuler                  | entrée douce, durée suffisante, annulation possible                | `standard` | –                   | fondu              |
| Calendrier : jour accompli       | un anneau se dessine                                               | `standard` | succès doux         | remplissage direct |
| Famille : arrivée d'un membre    | apparition discrète                                                | `standard` | –                   | fondu              |
| Famille : classement             | les lignes se déplacent (pas de saut)                              | `panel`    | –                   | échange direct     |
| Arbre : nouveau tag              | « pousse » depuis son parent                                       | `reveal`   | –                   | fondu              |
| Thème clair ↔ sombre             | fondu enchaîné global, sans flash                                  | 250 ms     | –                   | direct             |
| Synchronisation                  | fine ligne de progression discrète                                 | –          | –                   | statique           |
| Desktop : survol / focus         | états de survol sur tout l'interactif, anneaux de focus soignés    | `tap`      | –                   | –                  |
| Desktop : barre latérale         | repli animé, contenu qui suit sans saut                            | `panel`    | –                   | direct             |

---

## 6. Skeletons et états

### 6.1 Constat

- Les skeletons réduisent surtout l'attente **perçue** d'un chargement de page complet ; ils conviennent aux attentes courtes, de l'ordre de moins de 10 secondes **[Établi]** (Nielsen Norman Group).
- Ils ne sont **pas un miracle** : un test de Viget a mesuré une attente perçue plus longue avec skeleton qu'avec un simple spinner dans leur contexte **[Établi]**. Mal faits, ils peuvent nuire.
- VersyFlow est **offline-first** : lire les données locales prend quelques dizaines de millisecondes. Un skeleton y créerait un clignotement.

### 6.2 D11 — Politique de skeletons

- **Recommandation principale (★★ · S) :**
  1. **Un squelette pour chaque écran** (conçu, présent dans la matrice d'états de §6.4), **affiché seulement si le chargement dépasse le délai du point 2**. Sur données locales (quelques dizaines de millisecondes), le contenu s'affiche directement (« stale-while-revalidate » : on affiche l'existant, on met à jour sur place).
  2. **Délai d'apparition ≈ 200 ms** ; **durée minimale ≈ 350 ms** une fois affiché (valeurs à valider).
  3. **Fidélité de forme** : même géométrie que le contenu final, zéro décalage ; les lignes du verset ont des longueurs réalistes, dernière ligne plus courte.
  4. **Fondu enchaîné** du skeleton vers le contenu, jamais un remplacement brusque.
  5. **Éclat** : balayage lent de gauche à droite (≥ 1,5 s par passage), très discret (référence SAP Fiori : balayage à 8 % d'opacité), **déclenché seulement après ≈ 0,6 à 0,8 s d'attente** ; avant, skeleton statique. Référence eBay : sur grand écran, pas d'éclat sauf après 2,5 s. Mode _Réduit_ = statique.
- **Vérification par l'agent (Chromium) :** données locales instantanées → aucun nœud squelette n'est rendu ; latence artificielle de 600 ms → le squelette apparaît après ≈ 200 ms, avec la même géométrie que le contenu final (CLS = 0), puis fondu enchaîné.
- **Alternatives :** (a) impulsion d'opacité lente à la place du balayage ; (b) skeleton 100 % statique, plus sobre, plus « contemplatif » ; (c) fine barre de progression en haut pour les synchronisations.

### 6.3 Couverture : tous les écrans

Chaque écran (accueil, mémorisation dans ses 4 modes, Famille, arbre, statistiques, réglages, onboarding) a son squelette, aux formes de son contenu final. Le déclenchement dépend du délai de §6.2, pas de l'écran.

**Cas où il s'affichera réellement en pratique :**

- première synchronisation et premier lancement avec données distantes ;
- écrans Famille (réseau) ;
- calcul de l'arbre sémantique si lourd ;
- téléchargement d'une traduction ou d'une police ;
- recherche (résultats) ;
- appareil d'entrée de gamme dont la lecture locale dépasse 200 ms.

### 6.4 Matrice d'états (livrable de la phase 0)

Pour **chaque écran** : `chargement`, `vide`, `première utilisation`, `partiel`, `plein`, `erreur`, `hors-ligne` × `clair/sombre` × `3 échelles de texte` × `FR/EN`.

- Les cas rares font la perception de qualité : hors-ligne rassurant, erreur qui rassure et propose une action, vide qui invite.

---

## 7. Haptique et son

### 7.1 Ce que la plateforme permet **[Établi]**

- **Capacitor Haptics** : `impact` (léger, moyen, fort), `notification` (succès, avertissement, erreur), `vibrate`, `selectionStart/Changed/End`. Sur un appareil sans moteur haptique, l'appel ne fait rien et ne plante pas.
- **Web (`navigator.vibrate`)** : fonctionne sur les navigateurs Chromium d'Android ; **jamais livré sur Safari/iOS** (tous les navigateurs iOS reposent sur WebKit) et retiré de Firefox. Il exige aussi un geste de l'utilisateur.
- **Contournement iOS Safari (v0.8) :** Safari supporte un attribut non standard `switch` sur `<input type=checkbox>`, qui déclenche un retour haptique ; un `click()` programmatique sur le `<label>` associé suffit à le provoquer (iOS 18 et plus) **[Établi]**. Des bibliothèques (web-haptics, MIT) l'utilisent et fabriquent des motifs par clics répétés **[Établi]**. Limites : technique détournée, donc **fragile** (Safari peut la supprimer) ; motifs et intensités approximatifs ; exige le réglage iOS « Retours haptiques système » activé ; exigence éventuelle d'un geste utilisateur **[À vérifier sur iPhone]**.
- Conséquence : sur iPhone en PWA, pas d'haptique web **standard** ; un retour simple est possible par le contournement ci-dessus. Les capacités riches (`impact`, `notification`, `selection`) exigent l'app native Capacitor.

### 7.2 D12 — Haptique

- **Recommandation principale (★★ · S) :** un module unique d'**événements sémantiques** (`tap`, `sélection`, `succès`, `avertissement`) qui choisit la bonne implémentation (Capacitor en natif, vibration web sur Android Chrome, rien ailleurs). Réglage Haptique : Activé / Désactivé. **Jamais d'information portée par l'haptique seule.**
- **Alternative :** haptique natif uniquement, rien côté web.
- **Son :** désactivé par défaut ; si activé, un seul son doux pour le verset validé.
- **[Probable]** Les moteurs vibrants d'appareils d'entrée de gamme sont faibles : prévoir le réglage.

---

## 8. Microcopy

### 8.1 Voix

1. **Calme, sobre, chaleureuse**, jamais culpabilisante ; pas d'humour gamifié (le texte est sacré).
2. Dire **ce qui se passe**, puis **ce qui est sauf**, puis **quoi faire** (erreurs).
3. **Verbe d'abord** pour les actions : « Commencer la révision », pas « OK ».
4. Un **terme unique par concept** (voir lexique).
5. Pas de « Oups ! », peu de points d'exclamation, jamais de MAJUSCULES criées.
6. En français, **casse de phrase** (ne pas importer la règle anglaise « Title Case »).

### 8.2 D13 — « Tu » ou « vous » (décision ouverte)

- **Recommandation principale (★★★ · S) :** **écrire sans pronom** par construction : infinitifs et groupes nominaux (« Commencer la révision », « Un verset vous attend » → « Un verset à réviser »). On n'emploie un pronom que si c'est indispensable. Cela **repousse la décision** sans bloquer le travail et convient à un public d'églises et de familles de toutes générations.
- **Alternatives :** « tu » (proximité) ou « vous » (déférence), à trancher avant la passe finale.

### 8.3 Lexique (source unique des clés de traduction)

| FR        | EN       | Notes                             |
| --------- | -------- | --------------------------------- |
| verset    | verse    | unité de base                     |
| passage   | passage  | plusieurs versets                 |
| carte     | card     | une carte par verset d'un passage |
| révision  | review   | séance ou acte de révision        |
| série     | streak   | jamais « perdue », « reprise »    |
| indice    | hint     |                                   |
| mémoriser | memorize |                                   |
| famille   | family   | mode multi-personnes              |

À compléter en phase 5.

### 8.4 Moteur de typographie française

Règles de l'Imprimerie nationale telles que résumées par plusieurs sources **[Établi]** :

- espace **fine insécable** (U+202F) avant `;` `!` `?`
- espace **insécable** (U+00A0) avant `:`, après « et avant »
- apostrophe typographique ’, points de suspension …

> **Correction d'une affirmation précédente :** j'avais regroupé le deux-points avec les signes à espace fine. La règle courante donne au **deux-points une espace insécable normale**, pas une fine.

- Mise en œuvre : une fonction d'affichage applique ces espaces **à tous les textes d'interface** et à la mise en forme des versets (sans modifier les mots de l'Écriture).
- Pluriels, dates et nombres via `Intl` (pas de concaténation manuelle).
- Le français s'allonge de 20 à 30 % par rapport à l'anglais : les mises en page doivent l'absorber.
- Ellipse (…) pour les actions qui demandent une suite.

### 8.5 Catalogue de microcopy (proposition, à valider)

| Moment                   | Proposition                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| Action principale        | « Commencer la révision » · « Reprendre » · « Choisir un passage »                                     |
| Accueil vide             | « Votre premier verset vous attend. » → « Ajouter un verset » _(à tutoyer ou vouvoyer selon D13)_      |
| Hors-ligne               | « Hors connexion. Tout est enregistré ici et se synchronisera plus tard. »                             |
| Échec de synchronisation | « La synchronisation a pris du retard. Vos révisions sont à l’abri sur cet appareil. » → « Réessayer » |
| Mot faux                 | « Pas tout à fait. » puis après deux essais : « Afficher un indice »                                   |
| Notes FSRS               | « À revoir · 10 min », « Difficile · 1 j », « Bien · 4 j », « Facile · 9 j » (intervalles d’exemple)   |
| Fin de session           | « Terminé pour aujourd’hui. 6 versets gardés. »                                                        |
| Série interrompue        | « On reprend. Ce que vous avez mémorisé reste intact. »                                                |
| Rappel                   | « Un verset à réviser. Deux minutes suffisent. »                                                       |
| Famille                  | « Cette semaine, vous avez révisé 42 versets ensemble. »                                               |
| Suppression              | « Supprimer ce verset ? Son historique sera aussi supprimé. » → « Supprimer » / « Garder »             |

Règle d'or des destructions : **confirmer ou proposer « Annuler »** pendant une fenêtre de sécurité **[Établi]** (guide Vercel).

---

## 9. Moments signature (règle pic-fin)

La mémoire d'une expérience retient surtout son **pic** et sa **fin** **[Établi]**. Cinq moments à chorégraphier :

| Moment                     | Intention                               | Chorégraphie (indicative)                                                            |
| -------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------ |
| **Premier lancement**      | première victoire en moins d'une minute | ≤ 3 écrans, un verset court déjà prêt, aucun compte exigé pour essayer               |
| **Verset validé** (le pic) | le seul moment où l'accent se déploie   | verset qui se « pose », anneau d'accent, haptique succès, 600 ms max, sans confettis |
| **Fin de session**         | sobriété et fierté tranquille           | résumé factuel (« 6 versets gardés »), aucun classement imposé                       |
| **Retour après absence**   | zéro reproche                           | « Bon retour. Reprenons là où vous vous étiez arrêté. »                              |
| **Récap hebdo Famille**    | célébrer ensemble, pas classer          | objectif collectif en avant, classement optionnel                                    |

---

## 10. Cohérence entre plateformes

- **iOS :** crans de hauteur sur les sheets, zones sûres, échelle de texte système, haptique riche, geste de retour depuis le bord (ne pas le détourner).
- **Android :** retour prédictif et affichage bord à bord **[Probable]**, ondulation d'appui sobre, haptique variable selon le fabricant.
- **Desktop :** survol, focus, curseurs, raccourcis (1 à 4 pour les modes), redimensionnement continu, barre latérale repliable, menus contextuels.
- **Linux :** support « best effort » ; pas de promesse de polish ni de flou natif.
- **PWA desktop :** option légère pour éviter signature et notarisation (Windows, macOS, Linux). **[Probable]** suffisante pour lire et réviser.

---

## 11. Qualité, performance et preuves

### 11.1 Budgets de performance (à valider sur un Android d'entrée de gamme de référence)

- retour visuel à une action ≤ **100 ms** (p95) ;
- animations à **60 images/s** ; transform et opacité uniquement ;
- décalage de mise en page **≈ 0** pendant les transitions ;
- démarrage à froid ≤ **2 s** ;
- outils d'animation au démarrage ≤ **≈ 35 Ko compressés** ;
- **une seule famille de police** dans le bundle initial.

### 11.2 Preuves (conformes à ta méthode : preuve pratique, pas lecture de code)

- Captures automatiques de la **matrice d'états** (Cypress sur web, Maestro sur mobile), revues par toi.
- **Test des 30 secondes** exécuté par l'agent dans Chromium (§2), rapport chiffré et captures, revus par toi.
- Enregistrements écran à 60 images/s des **5 moments signature**.
- Passe sur **vrai appareil** d'entrée de gamme (Tecno, Infinix, Samsung) + test du mode _Réduit_.
- Chaîne de test pour les caractères africains dans les alias.

### 11.3 Définition de « terminé » (par écran)

- [ ] Les 7 états de la matrice existent et sont validés en clair/sombre.
- [ ] Textes de la microcopy issus du lexique, en FR et EN, avec espaces insécables.
- [ ] Mouvements limités aux 4 jetons ; une seule animation héroïne.
- [ ] Mode _Réduit_ testé.
- [ ] Cibles tactiles ≥ 44 pt / 48 dp ; icônes avec libellé accessible.
- [ ] Chaque écran a un état squelette, affiché seulement au-delà de 200 ms.
- [ ] Aucune régression sur la logique (FSRS, sync, données).

### 11.4 Anti-patterns interdits

Rebonds partout · éclat trop rapide ou contrasté · skeleton sur chargement instantané · confettis · lueurs en dégradé · durées incohérentes d'un écran à l'autre · toasts pour tout · modales pour des confirmations anodines · swipe depuis le bord de l'écran.

---

## 12. Plan de travail par phases (phase-gated, avec points de validation humaine)

| Phase              | Contenu                                                                                                                                      | Livrables                    | Validation       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------- |
| **0. Audit**       | inventaire des composants, états, transitions, chaînes de texte, polices, animations existantes ; matrice d'états et liste des écarts        | rapport + matrice            | Joy              |
| **1. Jetons**      | mouvement, haptique, typographie, espacement, rayons, ton ; ADR                                                                              | fichier de jetons + ADR      | Joy              |
| **2. Typographie** | D1 à D6                                                                                                                                      | réglages de lecture refaits  | Joy sur appareil |
| **3. Composants**  | bouton, champ, carte, sheet, barre de modes, ligne de liste, cellule de calendrier, toast, dialogue, skeleton, vide, erreur : tous les états | bibliothèque de composants   | Joy              |
| **4. Écrans**      | accueil, mémorisation (4 modes), Famille, arbre, statistiques, réglages, onboarding                                                          | écrans + 5 moments signature | Joy              |
| **5. Microcopy**   | lexique, FR/EN, moteur de typographie française                                                                                              | passe complète               | Joy              |
| **6. Preuves**     | captures, vidéos, mesures sur appareil, mode _Réduit_                                                                                        | dossier de preuves           | Joy              |

**Prompt prêt à coller pour la phase 0 :**

```
RÔLE : tu es l'agent chargé du polish premium de VersyFlow (React). Tu n'implémentes RIEN dans cette phase.

CONTEXTE : VersyFlow est une app de mémorisation de versets bibliques (FSRS), monochrome (clair/sombre), accent unique sur l'interactif, icônes « vf- ». Objectif : une finition comparable aux logiciels Apple. Le document de référence est « versyflow-dossier-premium.md ».

TÂCHE (audit seulement) :
1. Inventorier tous les composants UI, leurs états (chargement, vide, première utilisation, partiel, plein, erreur, hors-ligne), leurs transitions et animations existantes, leurs polices et tailles, et toutes les chaînes de texte.
2. Produire la matrice d'états : chaque écran × état × thème (clair/sombre) × échelle de texte × langue (FR/EN). Marquer ce qui existe, ce qui manque, ce qui est incohérent.
3. Lister les écarts avec les jetons du dossier (durées, ressorts, polices, espaces insécables, cibles tactiles, skeletons affichés sans le délai de 200 ms ou absents d'un écran).
4. Ne modifier AUCUN fichier. Ne toucher ni à la logique FSRS, ni à la synchronisation, ni aux données.

LIVRABLE : un rapport markdown structuré (tableaux) + la matrice d'états.
RÈGLES : audit avant implémentation ; aucune simplification du périmètre ; signale toute hypothèse ; STOP à la fin et attends ma validation avant la phase 1.
```

---

## 13. Registre des décisions

| ID  | Décision                    | Recommandation principale                                                                                          | Alternatives                                | Statut |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | ------ |
| D1  | Police du verset            | Literata par défaut ; 5 personnalités nommées                                                                      | Liste actuelle sans Playfair ; 3 choix      | ☐      |
| D2  | Police du thème / interface | Interface système + « voix » sérif unique + pile explicite pour les alias ; réglage « Police du thème » supprimé   | Sans-serif de marque                        | ☑      |
| D3  | Présentation des versets    | Mode **Automatique** par livre + numéros visibles par défaut (masquables)                                          | Conserver 2 modes                           | ☑      |
| D4  | Défilement                  | Chapitre par chapitre par défaut + virtualisation                                                                  | Lecture continue par défaut                 | ☑      |
| D5  | Taille                      | 5 crans nommés + aperçu + échelle système ; `opsz` et interlignage liés aux crans                                  | Taille système seule                        | ☑      |
| D6  | Règles typographiques fines | Voir §4.7                                                                                                          | –                                           | ☑      |
| D7  | Jetons de mouvement         | 4 ressorts en CSS `linear()` ; `tap` raidi (raideur 700, amortissement 53) ; durées recalculées                    | Jetons Motion JS                            | ☑      |
| D8  | Stack d'animation           | CSS → View Transitions (appel direct, repli fondu, ≤ 400 ms, changements de mode et de page) → Motion (LazyMotion) | React Spring ; Motion complet               | ☑      |
| D9  | Sheets                      | `vaul` figé derrière un composant `Sheet` interne                                                                  | Maison sur Motion ; composant natif         | ☑      |
| D10 | Niveaux de mouvement        | Complet / Réduit / Aucun ; dégradation auto à sens unique avec hystérésis, réversible                              | OS seul                                     | ☑      |
| D11 | Skeletons                   | Un squelette par écran, affiché seulement après 200 ms ; durée minimale ; éclat lent tardif                        | Impulsion ; statique ; barre de progression | ☑      |
| D12 | Haptique                    | Événements sémantiques + réglage ; web en bonus                                                                    | Natif seul                                  | ☐      |
| D13 | « Tu » / « vous »           | Écriture sans pronom par construction                                                                              | « tu » ou « vous »                          | ☐      |
| D14 | Lexique FR/EN               | À compléter en phase 5                                                                                             | –                                           | ☐      |
| D15 | Moments signature           | 5 moments chorégraphiés                                                                                            | Réduire à 3                                 | ☐      |

---

## 14. Ce qui reste à vérifier et limites de cette recherche

1. **Emballage et version des WebViews** : Capacitor ou non ? Versions minimales d'Android System WebView et d'iOS visées (impact sur View Transitions et `linear()`).
2. **Poids réel des polices** une fois sous-ensemblées, plage exacte d'`opsz` (Literata, Source Serif 4), et couverture des paires base/signe africaines (chaîne de test §4.2). L'existence de l'axe `opsz` de Source Serif 4 est confirmée.
3. **Données source des versets** : coupures de poésie présentes ou non (D3).
4. **Appareil de référence** pour les budgets de performance.
5. **État réel du dépôt `vaul`** (README, dernière publication) et statut stable de l'API de transition de React en novembre 2026.
6. Les valeurs de ressorts, délais (200 ms, 350 ms) et durées sont des **points de départ** à valider à la main.
7. Non évalués ici : React Spring, bibliothèques de skeleton, tests de lisibilité en conditions réelles (basse vision, plein soleil).
8. Police système et `tabular-nums` sur les appareils de référence (Tecno, Infinix, Samsung) ; repli des lettres africaines dans les champs d'alias ; support de `content-visibility: auto` sur les WebViews Android visées.

---

## 15. Sources consultées

- Motion — réduire la taille du bundle, `LazyMotion` : https://motion.dev/docs/react-reduce-bundle-size · https://motion.dev/motion/guide-reduce-bundle-size/
- View Transitions, même document, Baseline : https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available · Support inter-documents : https://caniuse.com/cross-document-view-
- `linear()` en CSS : https://developer.chrome.com/docs/css-ui/css-linear-easing-function · https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/physics-based-easing
- Capacitor Haptics : https://capacitorjs.com/docs/apis/haptics (pages de versions : https://capacitorjs.com/docs/v7/apis/haptics)
- `navigator.vibrate` (support) : https://w3c.github.io/vibration/reports/implementation.html · https://caniuse.com/mdn-api_navigator_vibrate
- Skeleton screens : https://nngroup.com/articles/skeleton-screens/ · https://viget.com/articles/a-bone-to-pick-with-skeleton-screens · https://www.sap.com/design-system/fiori-design-ios/v24-12/components/progress-indicators/skeleton-loading/usage · https://playbook.ebay.com/design-system/components/loading-skeleton/?tab=motion
- Typographie française : https://www.lalanguefrancaise.com/articles/espace-insecable · https://vitrinelinguistique.oqlf.gouv.qc.ca/24565/la-typographie/espacement/types-despacement · https://www.pharmacie.universite-paris-saclay.fr/sites/default/files/media/2020-09/regles-typographie_cnrs.pdf
- Polices : Spectral https://productiontype.com/article/spectral-a-new-screen-first-typeface · https://fontsource.org/fonts/spectral/about ; Literata https://github.com/googlefonts/literata · https://fontalternatives.com/fonts/literata/ ; Playfair https://tug.ctan.org/fonts/playfair/README ; Noto Serif https://fontsource.org/fonts/noto-serif/about ; Judson (alphabets africains) https://fontsource.org/fonts/judson/about ; Google, « African Latin » https://design.google/library/african-latin
- Guide Vercel — Web Interface Guidelines : https://vercel.com/design/guidelines · https://github.com/vercel-labs/web-interface-guidelines
- Typographie biblique : https://www.logos.com/grow/why-bible-typography-matters/ · https://biblebuyingguide.com/?p=24963
- `vaul` : https://github.com/emilkowalski/vaul (via https://docsearch.algolia.com/mcp/docs/repo/emilkowalski/vaul)
- Axe `opsz` Source Serif 4 : https://github.com/adobe-fonts/source-serif/releases/tag/4.004R · https://fontsource.org/fonts/source-serif-4/install
- Axe de taille optique (Google Fonts) : https://fonts.google.com/knowledge/glossary/optical_size_axis · bug WebKit : https://bugs.webkit.org/show_bug.cgi?id=227353
- Literata (couverture) : https://fontsource.org/fonts/literata/about · Newsreader : https://github.com/productiontype/Newsreader
- Langues africaines en latin étendu : https://web.library.yale.edu/cataloging/quick-reference-guide-to-extended-latin-used-in-african-languages · test Google : https://jamrapatel.github.io/font-lang-support-afr/glyph-analysis.html
- Android : Roboto et Noto : https://m1.material.io/resources/roboto-noto-fonts.html
- View Transitions : https://caniuse.com/view-transitions · https://developer.chrome.com/blog/view-transitions-in-2025 · https://developer.chrome.com/docs/web-platform/view-transitions/same-document
- Haptique web iOS : https://github.com/ionic-team/ionic-framework/issues/29942 · https://pub.dev/packages/web_haptics · https://azukiazusa.dev/blog/ios-safari-web-haptics.md
- `vaul` : https://www.npmjs.com/package/vaul · https://snyk.io/advisor/npm-package/vaul · https://openapps.pro/packages/vaul

---

## Annexe A — Jetons de mouvement générés (v0.4)

Réponses indicielles du modèle masse-ressort-amortisseur (masse 1), échantillonnées en 24 intervalles réguliers sur la durée de stabilisation. Le dernier point force la valeur 1 (saut résiduel < 3 %). **Points de départ à valider sur appareil**, comme le reste du §5.

```css
:root {
  /* tap : raideur 700, amortissement 53, 90 % à ≈ 147 ms, stabilisé à ≈ 221 ms */
  --dur-tap: 221ms;
  --ease-tap: linear(
    0,
    0.026,
    0.087,
    0.167,
    0.256,
    0.345,
    0.43,
    0.509,
    0.581,
    0.644,
    0.7,
    0.748,
    0.789,
    0.825,
    0.854,
    0.879,
    0.901,
    0.918,
    0.933,
    0.945,
    0.955,
    0.963,
    0.97,
    0.975,
    1
  );

  /* standard : raideur 300, amortissement 26, 90 % à ≈ 162 ms, stabilisé à ≈ 331 ms */
  --dur-standard: 331ms;
  --ease-standard: linear(
    0,
    0.025,
    0.089,
    0.178,
    0.279,
    0.383,
    0.486,
    0.582,
    0.67,
    0.746,
    0.812,
    0.867,
    0.911,
    0.947,
    0.974,
    0.994,
    1.009,
    1.018,
    1.024,
    1.027,
    1.028,
    1.027,
    1.025,
    1.023,
    1
  );

  /* panel : raideur 180, amortissement 24, 90 % à ≈ 252 ms, stabilisé à ≈ 346 ms */
  --dur-panel: 346ms;
  --ease-panel: linear(
    0,
    0.017,
    0.06,
    0.119,
    0.19,
    0.265,
    0.341,
    0.416,
    0.488,
    0.554,
    0.615,
    0.671,
    0.72,
    0.764,
    0.802,
    0.836,
    0.865,
    0.89,
    0.91,
    0.928,
    0.943,
    0.955,
    0.965,
    0.973,
    1
  );
}
```

- Repli pour les WebViews sans `linear()` (Chrome < 113, Safari < 17.2) : `cubic-bezier(0.2, 0, 0, 1)` avec les mêmes durées **[Probable]**, à valider à la main.
- `motion-reveal` n'est pas un ressort : courbe d'entrée douce (type ease-out quint) + décalage entre mots, 400-600 ms ; à définir en phase 1.
- Les sorties utilisent environ 65 % de la durée d'entrée (§5.1).
