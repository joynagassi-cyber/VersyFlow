# AGENTS.md

<!-- MODERN-WEB:START -->

## Modern Web Guidance (Google Chrome)

Le standard « web moderne » du projet est porté par le skill installé dans
`.agents/skills/modern-web-guidance/SKILL.md` (verrouillé par `skills-lock.json`).
Avant toute tâche HTML/CSS/JS côté client (dialogues, formulaires, a11y,
performance, couleurs, dates…), chercher puis récupérer la pratique recommandée
— ne jamais inventer la solution de tête :

```sh
npx -y modern-web-guidance@latest search "<query de 2-5 mots en anglais>"
npx -y modern-web-guidance@latest retrieve "<id>"
```

Mise à jour du skill : `npx -y modern-web-guidance@latest update --agent universal -y`.
<!-- MODERN-WEB:END -->

<!-- METHOD:START -->

## Méthode de travail (obligatoire)

Le point d'entrée est `.agents/skills/versyflow-method/SKILL.md`. Il combine
les méthodes adoptées et adaptées au dépôt :

| Skill                                                             | Usage                                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `bmad` + `bmad-agent-*` + `bmad-build`                            | cadrage produit, PRD, architecture, UX, tickets, build (voir bloc BMad)    |
| `how`                                                             | expliquer un sous-système avant de le modifier ; critique en 4 angles      |
| `verify-versyflow`                                                | carte de fonctionnalités + preuve navigateur réelle (Playwright)           |
| `noodle` + `orchestrate` + `schedule` + `execute`                 | boucle Noodle : un plan à la fois, `schedule → execute → verify → reflect` |
| `brain` + `reflect` + `plan` + `review` + `meditate` + `ruminate` | mémoire persistante dans `brain/`, plans, revue et entretien des skills    |

Pour toute tâche non triviale :

1. Lire `AGENTS.md`, `brain/index.md`, le plan éventuel, puis le code réel.
2. Expliquer (`how`) si le sous-système n'est pas familier.
3. Planifier (`plan`) si le travail traverse plusieurs fichiers ; découper avec `schedule`.
4. Exécuter (`execute`) par petits changements vérifiables.
5. Vérifier (`verify-versyflow`) sur le chemin utilisateur réel, avec preuve datée.
6. Réfléchir (`reflect`) : test, invariant `AGENTS.md`, skill ou note `brain/`.

Une seule priorité à la fois. Une étape de vérification n'est jamais fusionnée
avec l'implémentation. Si une étape échoue deux fois, la découper ou la
diagnostiquer, ne pas réessayer à l'aveugle.

Les sources, commits et licences sont dans `.agents/skills/ATTRIBUTION.md`.
Les skills sont adaptés, pas synchronisés automatiquement. Le détail de la
boucle, des commandes et des limites est dans `docs/design/WORKING-METHOD.md`.

### Compatibilité navigateur

Le dépôt doit fonctionner en HTTPS, sur `localhost` **et** sur une origine HTTP
du réseau local (contexte non sécurisé), car c'est un cas réel de prévisualisation.

- Identifiants : `createUuid()` de `src/lib/uuid.ts`, jamais `crypto.randomUUID()` directement.
- Tableaux : `[...tableau].sort()`, jamais `toSorted()` avant Safari 16.4.
- Toute API navigateur ajoutée à une route doit être testée sur une origine HTTP non sécurisée.

<!-- METHOD:END -->

<!-- bmad:context -->
<!-- Verified 2026-12-19 against 30ee0a3. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep project-specific rules outside the markers. -->

## BMad

VersyFlow uses **BMad Method v7.2.1** (`core-tools` + `method`) as its product and delivery layer. The BMad Agent is the chief of staff; it routes to specialist agents and workflows.

- Chief of staff: `.openhands/skills/bmad/SKILL.md` — setup, status, module help, next-step routing.
- Product / architecture / UX / build: `bmad-agent-pm`, `bmad-agent-architect`, `bmad-agent-ux-designer`, `bmad-build`.
- Review / tests / retro: `bmad-code-review`, `bmad-qa-generate-e2e-tests`, `bmad-retrospective`.
- Planning output: `versyflow_bmad_output/`; install config: `_bmad/config.toml`; design system: `src/tokens`; topology: monorepo.
- Status: `npx bmad-method status`; setup/refresh: use the `bmad` skill, not hand-edited config.

BMad handles discovery, specs, architecture, and story delivery. The repository method in `.agents/skills/versyflow-method/SKILL.md` still governs execution and proof. `verify-versyflow` remains the browser proof bar; `brain/` remains the durable memory.

Legacy v6 artifacts (`_bmad/bmm`, `cis`, `tea`, `wds`, `versyflow_bmad_output` history) are retained until the user explicitly approves migration or cleanup. Do not delete them as a side effect of a v7 task.

<!-- /bmad:context -->

<!-- BACKEND:START -->

## Backend — aucun

Ce dépôt est **100 % frontend** : l'application ne fait aucun appel à un backend.
Les données (profils, famille, mémorisation, sémantique, marketplace) vivent en
local derrière les interfaces de `src/infrastructure/repository/ports.ts`, et le
mode de données se choisit via `VITE_DATA_MODE` (`mock` par défaut).

- Mode et repositories : `src/dev/mode.ts`, `src/infrastructure/repository/mode-repositories.ts`.
- Bible : JSON local dans `public/data/bible/` (chargé paresseusement via `src/services/bible-text-service.ts`).
- Aucun secret n'est requis pour lancer, tester ou builder l'application.

<!-- BACKEND:END -->

<!-- PLAYBOOK:START -->

## Règles d'écran (UX/UI Playbook 2026)

Chaque écran de `app/` est jugé par `node scripts/audit-playbook.mjs` : les
règles ci-dessous sont recalculées sur le dépôt, jamais déclarées. Un écran
n'est pas « beau » ou « laid » : il est lisible, prévisible, cohérent, rapide.

**Structure.** Un seul `h1` par écran (A01) — le titre de `FullScreenPage` ou
`OnboardingShell` ; tout autre titre est un `h2`. Une région `<main>` nommée par
coquille et un `<nav>` nommé par navigation (A02). Au plus cinq entrées dans la
barre principale (A04). Un seul objectif et une seule action primaire (A06).

**États.** Cinq états avant de dire un écran fini (E01) : vide, chargement,
erreur, succès, limite. Vide = message court + **une** action (`EmptyState`).
Chargement = squelette **à la forme du contenu** (`ScreenSkeletons`, une forme
par écran), jamais un spinner plein écran ; aux 91 routes paresseuses, le repli
suit la famille d'écran (`RouteSkeletons`). Erreur = ce qui s'est passé, ce qui
n'a pas été perdu, un bouton de reprise. Un `disabled` explique comment
l'activer (E05).

**Typographie.** Rien d'utile sous 12 px à l'échelle par défaut (C01) : le
micro-libellé est un choix documenté, pas un défaut. 45 à 80 caractères par
ligne de lecture (C04). Aucune taille littérale `text-[Npx]` dans un écran.

**Couleur.** Aucune couleur en dur (L01) : tout passe par les jetons du preset
(`--color-*`, `--gc`, `--tx`). Contraste 4,5:1 pour le corps, 3:1 pour le grand
texte, les icônes et l'anneau de focus (B01–B03). Jamais d'information portée
par la couleur seule (B04) : un état a aussi un texte ou une icône.

**Cibles.** 24 × 24 px au minimum partout (D01), 44 px sous `pointer: coarse`
(iOS, D02) et 48 px sur Android (D03) — `.touch-target` et `--tap-min` portent
ces planchers. Aucune action destructrice collée à une action fréquente (D06).

**Formulaire.** Un libellé visible relié au champ (F01), l'erreur sous le champ
avec `aria-invalid` et une annonce (F02, F03), clavier adapté (`type`,
`inputMode`).

**Clavier.** Lien d'évitement en premier (`SkipLink`), focus visible partout
(`:focus-visible`), focus déplacé après navigation (`useRouteFocus`) sans le
voler (H01, H04), fermeture par Échap pour les surfaces superposées.

**Mouvement.** `prefers-reduced-motion` respecté globalement (I03) ; aucune
boucle d'animation infinie, aucune animation au-delà de 400 ms sans raison
(I04). Le balayage du squelette est la seule boucle admise : elle porte
l'attente, et elle est coupée en mouvement réduit.

**Zoom.** `user-scalable=no` est interdit (C02, H05) : le texte doit tenir à
200 % sans perte ni défilement horizontal.

**Honnêteté.** Aucun chiffre sans source ni date (K02) ; trois statuts
seulement : vérifié / estimé / non fait. Aucune case pré-cochée pour un
consentement (K01). Aucune promesse que l'application ne tient pas (G04).
<!-- PLAYBOOK:END -->
