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

Les géométries sont dans un chunk cacheable séparé (environ 99 Ko gzip lors du build de validation), Motion dans son chunk partagé (environ 50 Ko gzip). Ce coût est explicite, pas présenté comme gratuit. Le chunk principal reste voisin de 135 Ko gzip. Le préchargement simultané de toutes les pages a été remplacé par quatre destinations courantes, séquentielles et au repos, sans préchargement si économie de données / connexion 2G. Cela évite de concurrencer la page active.

## Validation et preuves

- Géométries : 78 URL/états × 4 largeurs, soit 312 relevés. Schéma numérique et présence des quatre variantes testés. Les alias en transition exigent de mesurer la dernière page active, pas le premier nœud encore présent pendant la sortie.
- Tests de l’horloge : pas de squelette à 119 ms, apparition à 120 ms, maintien commun puis retrait ; égalité des tokens de 400 ms.
- Tests de design : 111 fichiers / 765 tests réussis lors de la campagne finale (117,53 s), après les ajustements du focus, de la couche d’attente et des géométries.
- Navigateur : `validation/loading-motion/check.cjs` retient volontairement le chunk Notes pour inspecter réellement le squelette. Les animations natives créées par Motion sont instrumentées : durée de 400 ms à l’entrée comme à la sortie à 390/1440 px ; aucune animation native de ces couches en mouvement réduit.
- CLS documentaire observé sur ces trois parcours : environ 0,000157 à 390 px et 0,000027 à 1440 px. Ce n’est pas une mesure exhaustive du CLS de chaque état et de chaque page.
- Captures haut/bas et géométrie de l’accueil, du profil et de l’apparence : `validation/loading-motion/pages.cjs`. Les contrôles de navigation restent visibles pendant l’attente.
- TypeScript, build mock, lint ciblé et diff-check vérifiés. Audit heuristique du playbook : 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE ; aucun FAIL. Les éléments encore partiels ne sont pas transformés en validation par le seul ajout d’une animation.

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
