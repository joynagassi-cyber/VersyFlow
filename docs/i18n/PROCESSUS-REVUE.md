# Traduire, relire et autoriser une langue

## Ne pas confondre les preuves

- Une clé présente prouve une couverture structurelle, pas une traduction juste.
- Une chaîne rédigée par un outil reste **non relue linguistiquement** tant qu’un locuteur compétent ne l’a pas examinée en contexte.
- Une catégorie plurielle peut varier selon la langue, indépendamment du nombre de formes anglaises. Le zéro en twi suit les règles akan, pas les règles anglaises.
- Une recette de rendu ne remplace ni la relecture du vocabulaire biblique ni le test avec des utilisateurs de la langue.
- Aucune approbation linguistique réelle n’a été créée par l’agent. Les approbations présentes dans les tests sont uniquement des fixtures temporaires, hors ressources de l’application.

## 1. Exporter les lacunes

```sh
node scripts/i18n/export-review-queue.cjs --locale ar --namespace homeDesign --output ar-home-review.json
```

Le fichier ne contient aucune traduction anglaise déguisée en traduction cible. Les champs `translation` restent vides. Les familles plurielles sont étendues aux catégories de la langue : l’arabe reçoit notamment `zero`, `two`, `few`, `many`, même si l’anglais n’a que `one` et `other`. Pour ces formes supplémentaires, le texte source est celui de la forme anglaise `other` ; le sens doit être adapté, pas la grammaire anglaise reproduite.

Les compteurs de l’accueil dans les 43 langues cibles emploient des formulations de type « Révisions enregistrées : nombre ». Leur grammaire ne dépend pas d’un nom accordé après le nombre. FR/EN disposent aussi de formes singulier/pluriel. Les suffixes absents restent visibles dans l’audit brut ; ils n’impliquent pas systématiquement un repli anglais à l’affichage lorsqu’une formulation cible sans flexion est disponible.

L’exporteur ne répertorie que les clés absentes. **Les traductions existantes, y compris les chaînes nouvellement rédigées, doivent elles aussi être relues.** Exporter zéro manque n’est pas une preuve de qualité.

### Exporter aussi les traductions existantes pour relecture

```sh
# Fichier neuf, sans écraser un travail déjà commencé ; les 45 locales, dont en, sont acceptées.
node scripts/i18n/export-full-review.cjs --locale ar --output ar-relecture.json
# Filtre facultatif pour répartir le travail par espace de noms.
node scripts/i18n/export-full-review.cjs --locale ar --namespace shell --output ar-shell-relecture.json
```

Cet export en lecture seule réunit les clés source, leurs valeurs cibles existantes, les formes plurielles attendues et les clés propres à la langue. Chaque entrée reste `pending` : il ne crée aucune approbation et n’est pas un bundle d’import. `null` indique une source ou une traduction absente. Pour les catégories plurielles sans équivalent anglais direct, `sourceKind: "plural-other-reference"` signale que la forme anglaise `other` est un repère, pas une traduction validée ; `target-only` indique une clé sans source correspondante. Certaines clés affichées sont des alias calculés par l’aplatissement runtime : les corrections doivent être faites dans la ressource d’origine appropriée.

Les deux empreintes correspondent aux **dictionnaires runtime complets**, même lorsque l’export est filtré par namespace ; elles ne prouvent pas que tous les espaces ont été examinés. Après correction des ressources, régénérer l’export et les empreintes avant toute approbation humaine. Les autres textes hors de ces dictionnaires, notamment `ui-copy.ts`, ainsi que la QA en contexte, nécessitent aussi une revue distincte : le contrôle de publication ne les couvre pas.

## 2. Relire et importer

Pour chaque entrée effectivement relue : fournir `translation`, `review: "approved"` et `reviewer` avec une véritable identité de relecteur. Les noms propres légitimement identiques à la source exigent `identicalSourceApproved: true`.

```sh
# Vérifie sans rien écrire : comportement par défaut.
node scripts/i18n/apply-reviewed-bundle.cjs ar-home-review.json
# Applique uniquement après validation.
node scripts/i18n/apply-reviewed-bundle.cjs ar-home-review.json --write
```

L’import vérifie la langue, les clés, le texte source actuel, les variables et les familles plurielles complètes. Il refuse les traductions vides, les copies anglaises non explicitement approuvées, les doublons et le remplacement d’une traduction existante. Il conserve le module existant et ajoute les entrées par positions AST, y compris dans un objet `as const`. Le fichier est remplacé atomiquement après validation ; une modification détectée entre lecture et écriture entraîne l’abandon. Ce n’est pas un système de verrouillage de tous les éditeurs externes.

Pour corriger une traduction déjà présente, utiliser une modification de code relue normalement : le refus d’écrasement de l’importeur est volontaire. L’identité déclarée d’un relecteur n’est pas authentifiée par le script.

## 2 bis. Distinguer l’intégration technique non approuvée

Le lot massif du 25 novembre a intégré des traductions automatiques et des corrections d’assistant avec une provenance **explicitement non approuvée**. Ce chemin distinct ne remplit jamais `docs/i18n/reviews/` et ne remplace pas la revue nominative ci-dessus.

```sh
# Simulation, sans modifier les dictionnaires.
node scripts/i18n/apply-machine-drafts.cjs DOSSIER_BUNDLES NOUVELLE_PROVENANCE.json
# Intégration additive explicitement non approuvée.
node scripts/i18n/apply-machine-drafts.cjs DOSSIER_BUNDLES NOUVELLE_PROVENANCE.json --write-unreviewed
```

Le chemin technique vérifie les sources, les variables complètes (y compris les anciennes accolades simples et les formateurs), refuse les erreurs/cellules en calcul et les copies anglaises non justifiées, et conserve les valeurs existantes. Les rares noms techniques invariants sont autorisés par une liste précise, pas par un passe-droit général. Les catégories plurielles ne peuvent utiliser ce chemin que pour six familles explicitement reformulées en libellé neutre suivi du nombre. Toute nouvelle intégration garde `nativeReviewed: false` et reste soumise à la barrière de lancement.

`correct-machine-context.cjs` est réservé à la correction d’une valeur machine dont l’ancienne traduction exacte est enregistrée : la source anglaise actuelle doit aussi correspondre, et une correction manuelle ultérieure n’est jamais écrasée. Les ajouts et corrections sont consignés dans `machine-drafts/integrations/`. Le [bilan du lot](machine-drafts/ETAT-INTEGRE.md) distingue les traductions automatiques, la rédaction de l’assistant, les invariants techniques et les deux langues encore bloquées.

Un dictionnaire structurellement complet doit donc **toujours être relu intégralement** ; le fait que l’export des lacunes soit vide ne dispense pas de relire les valeurs déjà présentes.

## 3. Vérifier les formats et les écritures

```sh
npm run i18n:check-generated
npx vitest run tests/unit/i18n
npm run build:mock
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/audit-world-languages.cjs
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/audit-world-script-layouts.cjs
```

Exécuter les deux campagnes navigateur **séquentiellement** dans ce bac à sable. Ne pas reconstruire le build servi pendant leur exécution.

Sources originales :

- Unicode CLDR 49, paquets verrouillés `cldr-dates-full` et `cldr-numbers-full`. Les générateurs extraient les données utiles, pas l’ensemble des paquets vers le client. Le twi utilise explicitement les données akan (`ak`).
- FormatJS `@formatjs/intl-pluralrules`, moteur fondé sur les règles CLDR, chargé avant l’initialisation d’i18next pour ne pas dépendre de la couverture ICU du navigateur.
- Fontsource Noto : les CSS générées excluent les plages latines pour préserver les polices du thème et la typographie éditoriale des versets latins. Les fichiers WOFF2 restent auto-hébergés et chargés selon les glyphes utilisés.

Licences distribuées dans `public/locale-licenses/` et `public/font-licenses/`. Les compteurs et jours du calendrier suivent les chiffres et groupements CLDR. Le formateur entier n’est **pas** un moteur financier : devises, arrondis décimaux, unités et formats régionaux personnalisables restent hors de son contrat.

## 4. Autoriser un lancement par langue

```sh
npm run i18n:release-check -- --locale ar
# Sans argument : vérifie les 45 langues et termine avec le code 1 si une langue reste bloquée.
npm run i18n:release-check
```

Le rapport expose `sourceHash` et `dictionaryHash`, calculés sur les dictionnaires aplatis et triés. Après revue réelle, déposer un fichier `docs/i18n/reviews/<langue>.json` contenant ces deux empreintes, `locale`, `reviewer`, `reviewedAt` (date ISO), `evidence` (référence du travail de revue) et `linguisticApproved: true`.

Ne pas créer ce fichier pour faire passer le contrôle. Une source ou un dictionnaire modifié invalide les empreintes. Le contrôle bloque les clés absentes, les chaînes vides, les variables divergentes et les preuves de revue absentes/périmées. C’est une barrière reproductible, **pas une authentification indépendante des pièces de revue** ni une validation de tous les appareils, des traductions bibliques ou des fonctionnalités backend.
