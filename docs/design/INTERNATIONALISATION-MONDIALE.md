# VersyFlow — internationalisation mondiale

Date de livraison technique : 25 novembre 2026 (mise à jour du 29 novembre 2026).

## Décision de qualité

**45 langues enregistrées sont désormais structurellement complètes (`missing: 0, variables: 0`), mais cela ne constitue pas une certification linguistique native (`nativeReviewed: false`, `worldwideReleaseReady: false`).** La barrière de publication mondiale reste volontairement bloquée tant que des relectures humaines nominatives par locuteurs natifs n’ont pas été importées via `scripts/i18n/import-reviewed-translations.cjs`.

## État au 29 novembre 2026 — 45/45 langues structurellement complètes & résidus assainis

- **45/45 langues à `missing: 0, variables: 0`** (`npm run i18n:audit`), incluant l’achèvement des **562 entrées dzongkha** restantes (`assistant-dzongkha-completion-2026-11-29/dz.json`).
- **Réécriture intégrale du socle hérité non-twi dans `src/i18n/locales/tw.ts`** : remplacement des **555 entrées héritées** en chichewa (`ny`), swahili (`sw`), zoulou (`zu`) ou mal traduites par du twi (`akan`) cohérent, avec provenance SHA-256 (`assistant-twi-legacy-reauthor-2026-11-29/tw.json`, `nativeReviewed: false`).
- **Assainissement inter-langues et JSX (`npm run i18n:audit-residue`)** : **569 corrections de résidus/corruptions** sur les dictionnaires + élimination des textes visibles codés en dur dans les composants JSX (`hardErrorCount: 0`, `englishLeaks: []`, `frenchLeaks: []`, `nonLatinAsciiLeaks: []`, `corruptions: []`, `unclassifiedJsxLiterals: []`).
- **Parité stricte des namespaces primaires et secondaires** (`tests/unit/i18n/parity.test.ts` : `0` manque sur les 45 langues) et validation navigateur **285/285 cas** sur la matrice des 95 routes (`fr` 390 px clair, `en` 1440 px sombre, `ar` 320 px sombre) ainsi que **45/45 langues** (`audit-world-languages.cjs`).

## Complément dzongkha antérieur (25 novembre 2026)

**Historique de l’étape du 25/11/2026 (44/45 langues structurellement complètes ; 562 absences restantes en dzongkha avant achèvement du 29/11/2026).** Ajout de **719 brouillons dzongkha** (645 sources distinctes), non approuvés nativement, sans écraser le travail existant. Total intégré alors : **54 894 entrées**. [Provenance et limites du lot](../i18n/machine-drafts/assistant-dzongkha-2026-11-25/README.md).

## Complément twi — historique précédent

**44/45 langues structurellement complètes ; 1 281 absences restantes en dzongkha, zéro divergence de variables.** Ajout de 1 281 brouillons twi rédigés par l’assistant, non approuvés nativement, sans écraser les traductions préexistantes. Total intégré : 54 175 entrées. La suite i18n complète (16 fichiers, 228 tests) et TypeScript réussissent sur ce complément ; l’audit des ressources et la barrière de publication ont été recalculés. La publication reste bloquée. Les campagnes navigateur, builds et suite globale ci-dessous précèdent le complément twi et ne sont pas présentées comme sa validation.

Voir [bilan actualisé et provenance](../i18n/machine-drafts/ETAT-INTEGRE.md).

## Lot automatique antérieur — état historique

- **43 langues sur 45 sans aucune absence structurelle** dans leurs ressources runtime directes. Les deux langues restantes sont le **twi : 1 281 entrées**, et le **dzongkha : 1 281 entrées**. Total : **2 562 absences**, zéro divergence de variables.
- **52 894 entrées intégrées dans ce lot**, au-delà des 173 réutilisations contextuelles de l’itération précédente : **52 273 traductions automatiques**, **142 corrections rédigées par l’assistant**, **473 noms techniques invariants** (familles de polices et exemple de référence interne), et **6 formes françaises `many`** réutilisant la forme plurielle française correcte. Les noms techniques ne sont pas présentés comme de nouvelles traductions. Le total dépasse la baisse brute du compteur car **78 formes CLDR cibles** supplémentaires ont également été complétées.
- Les 41 langues cibles prises en charge ont été intégrées de manière additive, sans écraser les traductions préexistantes. Les propositions identiques à l’anglais restent rejetées, sauf noms techniques autorisés ou lexèmes réellement identiques justifiés individuellement. Aucune cellule en chargement ni erreur du service n’a été importée.
- Sources regroupées avec identifiants contrôlés pour passer de dizaines de milliers d’appels à quelques centaines. Un identifiant dupliqué ou une frontière perdue n’est jamais utilisé pour attribuer par position la traduction d’une autre clé.
- **87 sources désambiguïsées** pour le contexte de mémorisation et de navigation : les révisions ne sont pas des avis commerciaux et les positions verrouillées ne sont pas des éléments réparés. **69 corrections contextuelles** supplémentaires ont ensuite été appliquées uniquement lorsque l’ancienne valeur machine correspondait encore exactement à la provenance ; toute correction manuelle ultérieure reste prioritaire.
- Six familles de compteurs utilisent des libellés neutres suivis du nombre, plutôt qu’un accord cible inventé depuis l’anglais. Un test vérifie les catégories CLDR réellement requises dans les 43 langues complètes, y compris le français `many` et l’arabe `zero/two/few/many`.
- Compatibilité d’affichage des anciennes variables `{count}` et `{plural}` : substitution des paramètres réellement fournis, nombres localisés, pas de suffixe latin ajouté au persan, et aucune interprétation récursive des valeurs. Les variables i18next `{{count}}` conservent leur fonctionnement.
- Chargement des dictionnaires indépendants en parallèle au démarrage, sans changer leur ordre d’enregistrement. Préchargements de routes rattachés au cycle de vie React et annulés au démontage ; le test de démarrage observe désormais le vrai rendu plutôt qu’une temporisation fixe.
- Le service testé refuse toujours le **twi et le dzongkha**. Les files exactes sont livrées dans `docs/i18n/machine-drafts/remaining/` avec traductions vides. Pas de substitution par le tibétain ni de remplissage anglais présenté comme achevé.
- Provenance, corpus d’entrée, exports XLSX, bundles effectivement intégrés, corrections et méthode de reprise : [dossier du lot complet](../i18n/machine-drafts/README.md). Les 5 447 propositions du premier instantané sont conservées comme historique, pas ajoutées une deuxième fois aux comptes du lot intégré.
- **La demande d’achèvement intégral reste bloquée sur ces 2 562 traductions et sur la revue linguistique native.** Les contrôles mécaniques ne constituent pas une certification de justesse linguistique, ni une validation des 92 écrans dans tous leurs états. Barrière de publication maintenue.

Vérification définitive de ce lot : **255 fichiers / 2 228 tests réussis**, 13 tests Python, puis campagnes navigateur **45/45 langues**, **8/8 imports multi-écritures** et **64/64 combinaisons adaptatives** sur le build final. TypeScript, builds production/mock, ressources générées et `git diff --check` réussis ; ESLint ciblé sans erreur (deux avertissements de type préexistants). La barrière mondiale reste volontairement bloquée. Les résultats détaillés sont consignés dans le dossier du lot complet ; les chiffres plus bas décrivent les itérations antérieures.

## Implémentation

- Normalisation des langues régionales et des identifiants navigateur, y compris `zh_TW`, `zh-HK`, `zh-Hant`, `zh-Hans`, `iw` et `in`.
- Sens droite-à-gauche corrigé pour les écritures persane et sindhie livrées ; le kurde latin reste LTR. Synchronisation de `lang` et `dir` sur le document.
- Initialisation préservée lorsque le navigateur interdit le stockage local. La sélection programmatique utilise le même normaliseur que le détecteur.
- **2 150 chaînes cibles ajoutées au cumul** : premier lot de 555, puis **1 208 nouvelles chaînes** dans le deuxième lot (520 pour compléter les 20 libellés du namespace `shell` dans les 43 langues cibles ; 688 pour 16 libellés et compteurs d’accueil dans ces mêmes langues), puis **387 libellés supplémentaires** : sept clés `drawer` et deux statuts locaux par langue (9 × 43). Les ajouts restent en attente de relecture linguistique native. Les autres namespaces, dont les statuts complémentaires du pied du menu latéral et des parcours famille/réglages, ne sont pas déclarés complets.
- Réutilisation de 18 libellés existants pour le catalogue de navigation, sans écraser les traductions contextuelles explicites. Les six boutons mobiles et l’accès permanent aux paramètres sont vérifiés dans chaque langue.
- **18 familles Noto auto-hébergées**, chargées à la demande selon l’écriture : chinois simplifié/traditionnel, japonais, coréen, arabe, hébreu, dévanagari, bengali, tamoul, télougou, malayalam, singhalais, éthiopien, khmer, lao, birman, thaï et tibétain. Les notices OFL sont distribuées dans `public/font-licenses/`. Pas d’appel Google Fonts. Les faces générées excluent les plages latines : les glyphes de chaque écriture sont pris en charge sans remplacer les polices du thème ou les versets latins. Les caractères latins étendus et cyrilliques d’Inter sont également embarqués.
- Direction du texte biblique indépendante de celle de l’interface : `dir="auto"` sur les paragraphes du manuscrit et la citation d’accueil, pour ne pas inverser la ponctuation d’un verset français dans une interface RTL (et réciproquement).
- Dates d’accueil et du calendrier : extraction reproductible depuis **Unicode CLDR 49** pour les navigateurs à données ICU réduites ; fini les codes de repli `M11` / `SA1` dans la campagne testée. Le twi utilise explicitement les données akan. Les calendriers régionaux réellement pris en charge par Intl (notamment persan) sont conservés.
- Nombres entiers : chiffres natifs, groupements et seuils de groupement issus de CLDR ; compteurs d’accueil formatés sans influencer la sélection des formes plurielles. Contrat limité aux entiers exacts, pas aux monnaies ou arrondis financiers.
- Pluriels : moteur CLDR FormatJS chargé avant i18next dans les 45 langues, avec alias explicites pour le twi et le chinois traditionnel. Six formes anglaises/françaises ajoutées dans chaque dictionnaire ; les 43 langues cibles utilisent pour ces compteurs des libellés sans accord dépendant du nombre.
- Chaîne de revue : export enrichi des catégories plurielles propres à la langue, import atomique contrôlé et barrière de lancement refusant de confondre dictionnaire présent et relecture approuvée.
- Correction d’un import d’icône non distribué par Solar : surligneur local à pointe biseautée, distinct du crayon de note, compatible avec le composant partagé.

## Recette reproductible

```sh
npm run typecheck
npm run build:mock
npx vitest run
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/audit-world-languages.cjs
node scripts/design/audit-locale-resources.cjs
npm run i18n:check-generated
# Le code 1 ci-dessous indique correctement que le lancement reste bloqué.
npm run i18n:release-check
```

La variable `LD_LIBRARY_PATH` est propre au Chromium du bac à sable. La recette navigateur utilise le build statique servi sur le port 3000 ; ne pas le reconstruire durant son exécution. Playwright et Chromium sont déclarés comme dépendances de développement.

La campagne navigateur vérifie 45 langues à 390 px : langue du document, direction, cinq destinations principales, Plus, paramètres, textes du panneau et d’accueil, jours/mois et chiffres du calendrier, présence des catégories plurielles, absence de débordement horizontal et d’erreur JavaScript. Pour les écritures équipées, elle contrôle aussi qu’une face de police a effectivement été chargée. Six captures sont conservées dans `validation/world-languages/`. Ce contrôle n’analyse pas chaque glyphe, ne couvre pas les 92 écrans dans chaque langue et ne certifie pas la qualité de la traduction.

## Résultats de cette livraison

- Suite globale : **249 fichiers, 2 211 tests réussis**.
- TypeScript : réussite.
- ESLint ciblé sur les nouveaux modules de langue, les ressources aplaties, les tests et le surligneur : **0 erreur, 0 avertissement**. Ce résultat ne désigne pas un lint global du dépôt.
- Builds mock et production : réussite. Le build de production a été dirigé vers un dossier temporaire pour conserver la prévisualisation mock.
- Navigateur : **45/45 langues**, dont 23 utilisant une des nouvelles familles d’écriture ; captures chinoise traditionnelle et dzongkha inspectées après correction des glyphes.
- Campagne adaptative du lot précédent (non rejouée intégralement après les derniers changements) : **64/64 vues** (accueil et lecteur, huit langues à risque, clair/sombre, 320/1280 px), après connexion par le véritable formulaire mock. Les 32 rendus du lecteur conservent exactement la largeur mesurée d’un texte latin avec/sans la police d’écriture. Les redirections vers l’accueil ne sont pas comptées comme des lecteurs réussis. Cette campagne ne valide pas la position de défilement de chaque chapitre.
- `git diff --check` : réussite.

Les avertissements Vite (modules Node externalisés, chunk d’icônes vide et chunk principal légèrement supérieur à 500 kB après les données de formats) ne sont pas une certification de fonctionnement du backend.

## Reste à terminer avant lancement mondial

Avant la poursuite du lot complet décrite en tête de document, l’audit structurel relevait **55 551 entrées absentes**, cumulées sur les 43 langues hors français/anglais. Une entrée est une paire langue/clé, pas une phrase unique. Le total baisse de 1 337 par rapport aux 56 888 précédentes : les 1 595 ajouts des deux derniers lots sont en partie compensés dans l’audit brut par 258 nouvelles références plurielles (6 × 43), même si leurs bases cibles sans flexion sont déjà localisées et testées à l’affichage. Les ressources FR/EN ont une parité structurelle complète ; cela n’est pas une validation rédactionnelle.

Priorités restantes :

1. Traduire les parcours complets, notamment accueil, authentification, lecture, mémorisation, progression, famille et erreurs. Les captures montrent encore des libellés anglais ; le texte biblique conserve la traduction biblique choisie, indépendante de la langue d’interface.
2. Faire relire les traductions par des locuteurs compétents, particulièrement les termes spirituels, les langues à ressources limitées et les formes de politesse.
3. Valider les pluriels selon les catégories propres à chaque langue, les nombres, dates, calendriers et références bibliques sur des données variées. La localisation des dates déjà présente ne suffit pas à certifier tous les formats de tous les écrans. Les replis `M11` et `SA1` ont été corrigés pour l’accueil/calendrier ; les autres écrans et le choix explicite d’une région indépendamment de la langue restent à recetter.
4. Recetter les parcours longs et les mélanges RTL/LTR sur appareils réels, y compris clavier, accessibilité, grossissement, modes sombre/clair et contenu biblique dans une autre écriture.
5. Vérifier la stratégie de cache hors ligne des polices : les fichiers sont embarqués, mais le chargement initial d’une langue encore jamais utilisée ne doit pas être présenté comme garanti sans réseau.

## Transmission aux traducteurs

```sh
node scripts/i18n/export-review-queue.cjs --locale dz --namespace practicePolish --output dz-practice-review.json
```

Le fichier contient le texte source, les variables et les traductions encore vides. Une traduction manquante reste vide. Les clés déjà renseignées sont exclues de cette file de travail, **sans être considérées comme relues**. Le script refuse d’écraser un fichier existant. L’import est possible séparément avec `scripts/i18n/apply-reviewed-bundle.cjs` (simulation par défaut, `--write` explicite, aucune traduction existante écrasée). Il ne remplace pas une revue linguistique. Le processus complet est décrit dans `../i18n/PROCESSUS-REVUE.md`.

Détails : `AUDIT-RESSOURCES-LANGUES.md`, `validation/locale-resources/results.json` et `validation/world-languages/results.json`.

## Barrière de lancement mondial

`validation/locale-resources/release-gate.json` garde le résultat du contrôle : **lancement bloqué**, pas de preuves de revue native enregistrées. Le contrôle repose sur des empreintes du contenu source/cible et invalide les approbations périmées. Les tests unitaires n’autorisent pas à annoncer une traduction mondiale complète. Il manque encore la traduction des parcours restants, les locuteurs relecteurs et une validation en contexte sur appareils réels.

Le budget de clés est maintenu à 125 % : **1 932 déclarations / 1 564 références potentielles = 123,53 %**. Le collecteur recense désormais les suffixes pluriels qu’i18next résout implicitement à partir de leurs clés de base. Aucune hausse du seuil n’a été effectuée.

## Poursuite — menus latéraux et écritures des contenus

- **387 traductions ajoutées** : sept clés de menu et deux statuts de pied de rail × 43 langues. Les rubriques partagées par les menus mobile et bureau n’utilisent plus le repli anglais pour ces sept clés ; « Mode local » et « Sur cet appareil » sont également localisés. Le bouton de nouvelle séance du rail réutilise `shell.newSession`, déjà traduit, au lieu d’une deuxième clé incomplète.
- Les actions d’entrée dans la file de révision, à l’accueil et en mémorisation, réutilisent `review.startReview`, traduit dans les 45 langues, plutôt qu’un doublon éditorial incomplet. Le grand compteur des révisions dues utilise maintenant lui aussi les chiffres locaux CLDR, pas un entier JSX brut.
- Le lecteur et la citation d’accueil détectent les écritures présentes dans le **texte**, indépendamment de la langue d’interface, et chargent les polices utiles à la demande. Le chargement ne change ni `html.lang`, ni `html.dir`, ni la police globale de l’interface.
- Les faces Noto sans glyphes latins préservent la police éditoriale choisie. Les contrôles imbriqués conservent aussi une possibilité de repli vers la police d’écriture de l’interface.
- La détection identifie une écriture, **pas une langue**. Pour des caractères Han seuls, `ManuscriptView.textLanguage` ou la langue du catalogue connue désambiguïse le choix typographique ; sans indication, le repli est chinois simplifié. Cela ne traduit pas le contenu et ne certifie pas la variante régionale d’un corpus importé sans métadonnées.
- **8/8 essais navigateur** : textes de test arabe/japonais/hindi/tibétain, chacun dans une interface française claire puis anglaise sombre. Import par le vrai formulaire de sauvegarde mock, navigation immédiate vers l’accueil, contrôle de la police effectivement chargée, de la direction propre au texte, de la langue d’interface inchangée et de l’absence de débordement. Les textes sont explicitement marqués **fixtures typographiques, PAS des traductions bibliques**. Preuves : `validation/content-scripts/`.
- Ces essais ont révélé une perte intermittente des imports lors d’un rechargement immédiat : l’écriture du stockage mock était différée de 60 ms. La file est désormais vidée synchroniquement à `pagehide` et au masquage de l’onglet ; trois tests de régression couvrent la persistance immédiate, l’absence de double écriture et le refus du stockage. Il s’agit de la prévisualisation mock, **pas d’une modification du backend de production**, ni d’une garantie contre toute fermeture brutale du système.

Recette supplémentaire :

```sh
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/audit-content-scripts.cjs
```

La recette des 45 langues inclut désormais l’ouverture effective du menu mobile et le passage au bureau à 1280 px, avec les rubriques, le bouton de nouvelle séance, les statuts locaux, l’action de révision et les chiffres du compteur vérifiés. Le titre du premier groupe est volontairement absent du menu mobile et vérifié sur le bureau ; le test respecte cette structure au lieu d’exiger un élément inexistant.
