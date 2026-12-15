# Chargements et motion — contrat commun

## Ce qui change en code

### Une horloge partagée, pas une durée différente dans chaque page

`src/design/motion-tokens.ts` définit 400 ms pour les transitions d’entrée/sortie des pages et squelettes, une courbe commune, 120 ms de détection anti-flash et un plancher de présence de 400 ms lorsqu’un squelette a été montré. La cascade des sections commence à 0/40/80 ms ; sa durée restante est retranchée pour que tout finisse dans la même fenêtre de 400 ms. Animation de composition : opacité et translation de 3 px, pas d’animation de hauteur ni de ressort décoratif.

Motion (`motion/react`, déjà installé) pilote les transitions, AnimatePresence les sorties. Une page sortante devient non interactive et cachée à l’accessibilité. Après une navigation lente, le titre du contenu prêt récupère le focus sans vol de focus dans un champ ou une boîte de dialogue. Les préférences de mouvement réduit suppriment les animations.

**400 ms décrit la transition visuelle, pas un faux temps réseau garanti.** Une source qui répond en trois secondes doit garder son état de chargement. Le plancher évite qu’un squelette déjà montré clignote, mais une page prête avant 120 ms ne reçoit pas artificiellement un squelette. Le balayage d’attente reste une boucle distincte et commune de 1,4 s, coupée en mouvement réduit ; il ne détermine pas la durée du chargement.

### Une géométrie par page, issue du rendu réel

Le générateur `scripts/design/capture-skeleton-layouts.cjs` relève le DOM des pages mock à 320/390/768/1440 px, dans un navigateur de hauteur 1000 px : lignes de texte, champs, boutons, images, icônes, graphiques et contours de surfaces, jusque sous la ligne de flottaison. Les valeurs `aria-hidden` des icônes/calendriers ne sont pas traitées comme de l’invisibilité visuelle.

`src/design/route-layouts.json` contient uniquement les rectangles et leur contexte de mesure, sans textes ni valeurs de champs. `MeasuredRouteSkeleton` projette ces rectangles dans la zone réelle du contenu. Les couleurs restent celles du thème actif. Le rail, l’en-tête global et la barre basse ne sont pas recréés en gris : ils restent les vrais contrôles, stables et utilisables.

La couche traite le chargement du chunk ET les squelettes initiaux de données : elle ne montre plus d’abord trois blocs partiels avant de passer au squelette complet. Une fois le premier contenu établi, une lecture continue qui charge un autre chapitre garde son texte visible : les attentes régionales ne remasquent pas toute la Bible.

Le tableau par URL est dans `SQUELETTES-CORRESPONDANCES.md`. Une URL peut être un alias ou un état d’onglet : ce décompte ne vaut pas certification de tous les fichiers écran.

### Coût et préchargement

Build de production vérifié : le chunk cacheable des géométries pèse 505,42 Ko minifié (101,05 Ko gzip), Motion partagé 139,34 Ko (47,52 Ko gzip) et le chunk d’entrée 684,32 Ko (204,94 Ko gzip). Rollup signale les chunks des géométries et d’entrée au-dessus de 500 Ko minifiés ; ce coût est explicite, pas présenté comme gratuit. Le préchargement simultané de toutes les pages a été remplacé par quatre destinations courantes, séquentielles et au repos, sans préchargement si économie de données / connexion 2G. Cela évite de concurrencer la page active.

## Validation et preuves

- Géométries : 78 URL/états × 4 largeurs, soit 312 relevés. Schéma numérique et présence des quatre variantes testés. Les alias en transition exigent de mesurer la dernière page active, pas le premier nœud encore présent pendant la sortie.
- Tests de l’horloge : pas de squelette à 119 ms, apparition à 120 ms, maintien commun puis retrait ; égalité des tokens de 400 ms.
- Suite Vitest complète : 294 fichiers / 2 504 tests réussis ; tests d’horloge inclus (pas de squelette à 119 ms, apparition à 120 ms, maintien commun puis retrait, tokens de 400 ms).
- Navigateur : `validation/loading-motion/check.cjs` retient volontairement le chunk Notes pour inspecter réellement le squelette. Les animations natives créées par Motion sont instrumentées : durée de 400 ms à l’entrée comme à la sortie à 390/1440 px ; aucune animation native de ces couches en mouvement réduit.
- CLS documentaire observé sur `/notes` : 0,000118 à 390 px, 0,000048 à 1440 px et 0,000378 à 390 px en mouvement réduit. Ce n’est pas une mesure exhaustive du CLS de chaque état et de chaque page.
- Captures haut/bas et géométrie de l’accueil, du profil, de l’apparence et de la galerie de thèmes : `validation/loading-motion/pages.cjs` ; dernières hauteurs mesurées à 390 px : 1 396, 1 154, 1 557 et 16 282 px. Comparaison visuelle des trois premiers squelettes avec leurs écrans prêts ; contrôles de navigation visibles pendant l’attente.
- Audit navigateur du playbook : 0 échec ; C02 12/12, H01 réussi, I02 6/6, J15 36/36, contraste galerie 2/2 (minimum 4,68:1). TypeScript, build et diff-check vérifiés ; le build signale des chunks supérieurs au seuil Rollup de 500 kB. Audit heuristique du playbook : 42 PASS / 10 PARTIAL / 25 UNVERIFIABLE ; aucun FAIL. Les éléments encore partiels ne sont pas transformés en validation par le seul ajout d’une animation.

## Limites précises

- Les 312 mesures portent sur les fixtures locales, l’interface française, la typographie par défaut et quatre largeurs. Entre ces largeurs, les positions horizontales s’adaptent proportionnellement dans la même famille mobile/bureau : ce n’est pas un nouveau relevé exact de chaque largeur possible.
- Un nom plus long, une autre langue, une autre police/taille, un profil réellement rempli différemment ou une option de présentation peuvent changer les lignes et la hauteur. Ces variantes ne sont pas toutes mesurées. Les données inconnues ne permettent pas de deviner le nombre exact de rangées avant leur chargement.
- Les routes dynamiques non mesurées, l’authentification et l’onboarding n’ont pas tous une géométrie relevée ; les replis spécialisés existants restent utilisés. Le mouvement d’entrée de l’onboarding a été aligné sur le token, sans prétendre que tout son parcours est certifié.
- L’audit exhaustif des 92 écrans et de leurs cinq états reste ouvert. Aucune certification mondiale WCAG, de performance réseau ou de matériel physique n’est revendiquée. Le geste de focus n’a pas été validé sur téléphone physique.

## Reproduire / maintenir

```sh
npm run build:mock
# Servir ce build stable sur 3000, sans rebuild concurrent pendant les mesures.
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/capture-skeleton-layouts.cjs
# Pour mettre à jour une page sans refaire toute la matrice :
CAPTURE_PATHS=/notes CAPTURE_WIDTHS=390 LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/capture-skeleton-layouts.cjs
npx vitest run tests/design/loading-motion.test.tsx tests/design/measured-skeletons.test.ts
LD_LIBRARY_PATH=/tmp/al2023/lib node docs/design/validation/loading-motion/check.cjs
```

Après une modification de structure, régénérer les géométries concernées, puis reconstruire le build. Le manifeste est une référence de rendu versionnée, pas une déduction magique du JSX.
