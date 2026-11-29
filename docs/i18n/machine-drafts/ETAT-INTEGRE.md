# Lot mondial intégré — 25 novembre 2026

## Résultat dans l’application (mise à jour du 29 novembre 2026)

**45 langues sur 45 ont désormais une valeur cible directe pour chaque clé anglaise de référence** (`missing: 0, variables: 0` sur l’audit structurel `npm run i18n:audit`). Le test `structural-completion.test.ts` lit les vrais dictionnaires i18next, pas le texte anglais retourné par le fallback. Les catégories plurielles CLDR requises sont présentes dans les 45 langues.

| Mesure | Résultat |
|---|---:|
| Absences initiales avant les lots | 55 378 |
| Absences restantes (au 29/11/2026) | **0** |
| Twi restant | 0 |
| Dzongkha restant | **0** (562 entrées complétées le 29/11/2026) |
| Divergences de variables, audit structurel | **0** |
| Erreurs dures d’audit de résidus (`i18n:audit-residue`) | **0** |
| Entrées intégrées cumulées | 55 456 |
| Dont traductions automatiques | 52 273 |
| Dont textes rédigés par l’assistant | 2 704 |
| Dont noms techniques invariants | 473 |
| Dont formes françaises `many` réutilisées | 6 |
| Corrections contextuelles de valeurs machine déjà intégrées | 69 |
| Corrections de résidus inter-langues / corruptions (29/11/2026) | 553 |
| Approbations linguistiques natives enregistrées | **Aucune** |

**Les dictionnaires intégrés sont non approuvés nativement (`nativeReviewed: false`). Zéro manque structurel n’est pas une preuve de qualité linguistique (`worldwideReleaseReady: false`). De plus, ~390 entrées anciennes préexistantes de `tw.ts` (antérieures au lot du 25/11/2026) reposent sur une base chichewa (`ny`) dont seules les 26 corruptions de répétition ont été réparées en twi : la réécriture native complète du socle ancien twi et la revue native des 45 langues restent obligatoires avant publication mondiale.**

## Ce qui a été intégré et protégé

- Ajouts dans `src/i18n/locales/*.ts` ; aucun chargement de traduction depuis Google au runtime. Le backend métier n’a pas été modifié.
- Les traductions préexistantes ont toujours priorité. L’import des brouillons exige le drapeau distinct `--write-unreviewed` et ne crée aucune approbation native. L’import de revue nominative et la barrière de lancement sont conservés.
- Les cellules vides, en calcul, les erreurs, les copies anglaises non justifiées et les variables altérées restent rejetées.
- Les invariants autorisés sont limités à des noms réels de familles de polices et à un exemple de syntaxe de référence interne. Une dénomination technique n’est pas une traduction.
- Les lexèmes identiques à l’anglais sont justifiés individuellement, par exemple la référence biblique néerlandaise/polonaise « Psalm 119:105 ». Pas d’acceptation générale d’un résultat machine identique.
- Les groupes de traduction utilisent des marqueurs de clés. Seuls les segments dont les frontières exactes sont vérifiées sont récupérés. Les identifiants dupliqués, inconnus ou réordonnés ne provoquent jamais un décalage des traductions vers une autre clé.
- Six familles numériques ont une formulation neutre suivie du nombre. On ne duplique pas une flexion anglaise en prétendant avoir établi les accords arabes ou slaves.
- 87 textes d’entrée ont été contextualisés, notamment pour distinguer répétition espacée / avis commerciaux, et position verrouillée / élément réparé. La correction d’une ancienne valeur machine n’est possible que si elle correspond exactement à la provenance ; une valeur modifiée manuellement n’est jamais écrasée.
- Les anciennes variables à accolades simples sont maintenant interpolées lorsqu’un paramètre est réellement fourni. Les paramètres manquants restent disponibles aux anciens formateurs explicites ; une valeur insérée n’est pas analysée récursivement. Les entiers utilisent les chiffres de la langue.
- Le chargement des dictionnaires est parallèle plutôt que séquentiel. Le préchargement de routes est annulé au démontage React : plus de tâche retardée accédant à un document détruit dans le test de démarrage.

## Provenance et reproduction

`integrations/` conserve les ajouts exacts et leurs statuts, les empreintes avant/après par fichier et les corrections. `grouped-evidence-2026-11-25.zip` conserve les manifestes, les entrées contextualisées, les exports XLSX et les bundles réellement utilisés. Il s’agit de sources de revue et d’éléments de reproductibilité, pas de données chargées par l’application.

Classeurs utilisés :

1. [Lot groupé complet](https://docs.google.com/spreadsheets/d/1ryesBFrx1bOBSCVdLOeWHWC_VTwvYaZBdz90jehcytc/edit)
2. [Désambiguïsation mémoire et navigation](https://docs.google.com/spreadsheets/d/11bnz_myKL8yUXF_MPDk8bIgiSswkNiBOoWn4kppb3j4/edit)
3. [Compteurs neutres](https://docs.google.com/spreadsheets/d/13mlWqV3WO6GKJJMnZKqgjGHHU5M8bKehsE8Z_Eutu98/edit)
4. [Reprise ciblée](https://docs.google.com/spreadsheets/d/1RHnMTtUULEsYxZl2Sp_CndBuQndNTvf_qypMxNRFCf0/edit)
5. [Premier lot individuel](https://docs.google.com/spreadsheets/d/11EGVShtZSrrE7PvoAjFonBl1dnnjk1sJFs3WBOYEK68/edit)

Le collecteur est indépendant du service : il ne calcule pas les formules Excel, mais lit leur résultat mis en cache et le vérifie. Exemples :

```sh
node scripts/i18n/export-machine-drafts.cjs NOUVEAU_LOT
python3 scripts/i18n/export-grouped-drafts.py NOUVEAU_LOT/manifest.json NOUVEAU_LOT_GROUPE
# Après import de draft.csv dans Sheets et export XLSX :
python3 scripts/i18n/collect-grouped-drafts.py NOUVEAU_LOT_GROUPE/manifest.json EXPORT.xlsx NOUVEAUX_BROUILLONS
node scripts/i18n/apply-machine-drafts.cjs NOUVEAUX_BROUILLONS NOUVELLE_PROVENANCE.json
# Simulation ci-dessus. Intégration non approuvée uniquement avec --write-unreviewed.
```

Pour rejouer la collecte des entrées archivées, extraire l’archive dans un répertoire de travail, puis passer `inputs/manifest.json` et `workbooks/0.xlsx` au collecteur groupé. Les manifestes de contexte/pluriels correspondent aux exports 1 et 2 ; `inputs/retry-manifest.json` et l’export 3 sont lus par `collect-targeted-drafts.py`. Les bundles archivés restent utilisables en simulation ; les clés désormais présentes sont ignorées. Toujours utiliser un nouveau répertoire de sortie, jamais celui d’un traducteur.

## Complément dzongkha — état actuel

**719 entrées dzongkha ajoutées, 645 sources distinctes**, avec rédaction par l’assistant, sources exactes et statut non approuvé. Il reste **562 entrées** dans `remaining/dz.json`. Le [dossier dzongkha](assistant-dzongkha-2026-11-25/README.md) fournit le périmètre, le bundle autonome et la provenance. Les citations et explications longues ne sont pas couvertes par ce lot. La terminologie et la fluidité ne sont pas certifiées par les contrôles mécaniques.

Vérifications après cet ajout : suite i18n existante **16 fichiers / 228 tests**, puis **3 nouveaux tests de provenance dzongkha** ; TypeScript application et builds production/mock réussis. Campagne navigateur ciblée **16/16 cas** : twi/dzongkha, clair/sombre, 320/1280 px, accueil/lecteur. Audit courant : **562 absences, zéro divergence de variables**. Les résultats de la campagne complète mondiale plus bas restent ceux du lot précédent. Les tests d’import utilisent maintenant un environnement temporaire synthétique, indépendant des langues encore incomplètes, tout en gardant leurs assertions de sécurité.

## Complément twi — historique immédiatement antérieur

**1 281 entrées twi rédigées par l’assistant** ont été ajoutées de manière additive. Le bundle `assistant-twi-2026-11-25/tw.json` conserve chaque source anglaise, la traduction et la stratégie neutre des six familles plurielles. La provenance est dans `integrations/assistant-twi-2026-11-25.json`, séparément de l’archive des traductions automatiques antérieures. Aucune entrée de ce complément ne copie sa source anglaise. Ce sont des brouillons non relus par un locuteur, pas des traductions natives certifiées. Les citations d’interface sont des reformulations non certifiées, pas une nouvelle édition du texte biblique.

Les tests de ressources réelles confirment 44 dictionnaires complets et toutes leurs catégories CLDR ; la suite i18n complète (16 fichiers, 228 tests) et TypeScript ont réussi après cet ajout. Les tests d’import utilisaient alors la file dzongkha comme fixture ; le complément suivant les a isolés dans des ressources synthétiques. Audit actuel : 1 281 absences, zéro divergence de variables. Les campagnes navigateur/build et la suite globale détaillées plus bas appartiennent au lot précédent ; elles n’ont pas été rejouées sur ce complément.

Le pilote refuse toujours `tw` / `ak` et `dz` / `dzo`. La file `remaining/tw.json` est maintenant vide ; `remaining/dz.json` contenait alors encore 1 281 entrées, réduites à 562 par le complément ci-dessus. Le tibétain n’est pas un remplacement du dzongkha. Une copie anglaise ne serait pas une traduction.

Pistes examinées : GhanaNLP/kasa (code MIT, données et notebooks externes nécessaires), guide informatique twi d’aberba (petit glossaire ; droits non vérifiés), corpus de tandincst (CC BY-SA 4.0 avec obligations par source, exemple de corpus et non moteur), et 03240430/Dokpa-Slove (dépend de modèles externes NLLB ; aucune licence de dépôt obtenue). Aucun texte de ces corpus n’a été copié dans le complément twi. Les poids externes du modèle dzongkha ne sont pas accessibles avec la liste actuelle des hôtes réseau autorisés ; leurs droits d’utilisation restent à vérifier séparément.

La relecture native reste nécessaire **aussi pour les 44 dictionnaires structurellement complets** : la source anglaise peut être ambiguë, les préférences locales et les emprunts varient, et la terminologie biblique et de mémorisation doit être vérifiée dans le contexte de l’application. Les citations traduites dans les écrans d’introduction sont du contenu d’interface non certifié comme édition biblique ; le lecteur biblique conserve ses données et ses versions séparées.

## Vérification finale

- Suite globale : **255 fichiers, 2 228 tests réussis**. Les deux échecs initiaux ont été corrigés : l’ancien test attendait le repli anglais allemand, et le test de démarrage utilisait une attente fixe plutôt que le rendu réel. Le préchargement retardé survivant au démontage a été corrigé dans le code, pas masqué.
- Contrôle ciblé supplémentaire : **3 tests** de provenance/correction, incluant le refus d’une correction dont la source anglaise a changé.
- Contrats Python : **13 tests réussis** sur les variables, marqueurs perdus, doublons et frontières exactes.
- Navigateur sur le build final : **45/45 langues**, **8/8 imports de contenus multi-écritures avec navigation immédiate**, **64/64 combinaisons adaptatives** (8 langues × clair/sombre × 320/1 280 px × accueil/lecteur).
- TypeScript, build production, build mock, ressources générées et `git diff --check` : réussis.
- ESLint ciblé : **0 erreur**, 2 avertissements préexistants d’annotations de type `import()` dans le démarrage et son test. Vite garde son avertissement sur certains chunks de plus de 500 ko.
- Provenance des bundles archivés : SHA-256 vérifiés contre les imports enregistrés.
- Barrière mondiale : **bloquée**, résultat attendu, sans preuve de revue native inventée.

Les résultats finaux du lot sont repris dans `completion-summary.json` et dans le document principal d’internationalisation. Les audits navigateur sont limités aux écrans et états que leurs scripts parcourent ; ils ne certifient ni tous les glyphes, ni tous les appareils, ni les 92 écrans dans tous leurs états. L’absence de revue native maintient la barrière de publication, même lorsque la suite de tests est verte.
