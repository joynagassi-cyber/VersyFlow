# Méthode de travail VersyFlow

Cette méthode est la norme du dépôt depuis l'adoption de quatre skills externes.
Elle est volontairement légère : elle doit rendre les prochaines sessions plus
rapides et plus fiables, pas ajouter de la cérémonie.

## Sources adoptées

| Dépôt                               | Ce qui est repris                             | Adaptation VersyFlow                                                                                |
| ----------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `poteto/how`                        | explication d'architecture + critique         | 4 angles : frontières, données/état, évolution/complexité, cohérence/preuve                         |
| `poteto/verification-skill-example` | carte de fonctionnalités + preuve navigateur  | 12 fiches VersyFlow + Playwright ; pas de contenu Atlas                                             |
| `poteto/noodle`                     | orchestration par skills, un plan à la fois   | boucle `orchestrate` → `schedule` → `execute` → `verify` → `reflect` ; binaire Noodle optionnel     |
| `poteto/brainmaxxing`               | mémoire persistante + amélioration des skills | vault `brain/` + `brain`, `reflect`, `plan`, `review`, `meditate`, `ruminate` ; hooks non installés |

Les commits, licences et limites sont dans `.agents/skills/ATTRIBUTION.md`.

## Couche BMad

BMad Method v7.2.1 est installé dans `.openhands/skills/` (24 skills) et
configuré dans `_bmad/` :

- modules : `core-tools` + `method` ;
- sortie : `versyflow_bmad_output/` ;
- design system : `src/tokens` ;
- topologie : monorepo.

Le BMad Agent (`bmad`) sert de chef d'orchestre produit : cadrage, PRD,
architecture, UX, découpage en tickets, build et revue. Il ne remplace pas la
preuve navigateur : une story BMad n'est pas finie tant que
`verify-versyflow` n'a pas exercé le chemin utilisateur.

Pour une correction bornée, on saute la cérémonie BMad et on utilise
`execute`. Pour une fonctionnalité qui traverse plusieurs écrans ou plusieurs
décisions, on commence par le spécialiste BMad au lieu d'inventer un spec.

Vérifier l'installation :

```sh
npx bmad-method status
```

Les artefacts v6 (`_bmad/bmm`, `cis`, `tea`, `wds`, historique de
`versyflow_bmad_output`) sont conservés. Ne pas les migrer ou les supprimer
sans accord explicite.

## Boucle standard

```text
lire AGENTS.md + brain/index.md + le code
        ↓
expliquer (how) si nécessaire
        ↓
planifier (plan) si plusieurs fichiers / risque
        ↓
découper (schedule) puis exécuter (execute)
        ↓
vérifier (verify-versyflow) sur le chemin utilisateur
        ↓
réfléchir (reflect) : test, invariant, skill ou note brain/
```

### Règles

- **Une seule priorité à la fois.** Un plan va jusqu'au bout avant d'en ouvrir un autre.
- **Une étape = un objectif vérifiable.** Ne pas mélanger implémentation et vérification.
- **Deux échecs = diagnostic.** Découper, instrumenter ou écrire une tâche de debug ; pas de troisième essai identique.
- **Pas de preuve, pas de fin.** Une affirmation « ça marche » doit être accompagnée d'une commande, d'un test, d'une capture ou d'une assertion DOM.
- **La mémoire n'est pas un journal.** `brain/` ne contient que des leçons durables, pas l'historique des tâches.

## Choisir le bon skill

| Situation                                       | Skill                            |
| ----------------------------------------------- | -------------------------------- |
| « Comment fonctionne X ? »                      | `how`                            |
| « Critique l'architecture de X »                | `how` (mode critique)            |
| Fonctionnalité multi-fichiers / scope flou      | `plan` puis `schedule`           |
| Plusieurs tâches indépendantes                  | `orchestrate`                    |
| Implémentation d'une tâche planifiée            | `execute`                        |
| Changement UI, route, persistance, i18n         | `verify-versyflow`               |
| Bug corrigé, correction utilisateur, découverte | `reflect`                        |
| Revue avant commit/PR                           | `review`                         |
| Entretien périodique du brain/skills            | `meditate`                       |
| Recherche de motifs récurrents                  | `ruminate`                       |
| Mécanique HTML/CSS/JS                           | `modern-web-guidance` (existant) |

## Vérification navigateur

Le dépôt est local-first : il n'y a pas de backend à interroger. La preuve se
fait donc dans le navigateur, sur le bundle réel.

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 12000
```

Puis :

- Playwright sur `http://127.0.0.1:12000` ou l'URL HTTPS de travail ;
- seed `versyflow:mock-scope:v1:` pour l'authentification et l'onboarding ;
- matrice minimale : 390 × 844 et 1440 × 1000, clair/sombre, français, clavier ;
- origine HTTP LAN (`http://<ip>:12000`) dès qu'une API navigateur est touchée ;
- rechargement après écriture pour prouver la persistance ;
- aucun `pageerror`, aucun `[VersyFlow] render error boundary caught`.

Les fiches sont dans
`.agents/skills/verify-versyflow/references/features/`.

## Compatibilité

Le crash de mémorisation du 2026-12-19 venait de `crypto.randomUUID()` absent
en contexte HTTP non sécurisé. Deux garde-fous sont désormais obligatoires :

- `createUuid()` de `src/lib/uuid.ts` pour tout identifiant ;
- `[...tableau].sort()` au lieu de `toSorted()`.

Le test `tests/unit/compat/legacy-array-apis.test.ts` interdit les appels
directs et vérifie le fallback UUID.

## Noodle

Le binaire Noodle n'est pas requis. La partie utile — un plan à la fois,
brief → schedule → execute → verify → reflect, étapes séparées, timebox des
échecs — est portée par `orchestrate`, `schedule` et `execute`.

Si le binaire est installé plus tard, il peut lire les mêmes skills dans
`.agents/skills/`. Ne pas ajouter `.noodle/` au dépôt : c'est de l'état
d'exécution.

## Brainmaxxing

Le vault `brain/` est la mémoire longue du projet :

- `brain/index.md` — carte ;
- `brain/versyflow.md` — contexte et invariants ;
- `brain/principles/` — 16 principes ;
- `brain/notes/` — leçons datées ;
- `brain/plans/` — plans phasés.

Les hooks `.claude/` de l'original ne sont pas installés : OpenHands lit
`AGENTS.md`, qui renvoie vers le skill `brain`. Cela évite de modifier des
fichiers de configuration globaux sans décision explicite.

## Entretien

- Mettre à jour un skill seulement après avoir lu le diff upstream.
- Ne pas copier les noms de modèles, plugins Cursor ou hooks Claude de l'amont.
- Après une modification de méthode : `npm test` et une vérification navigateur
  si le processus touche l'application.
- `meditate` une fois par mois ou après plusieurs notes `reflect`.
