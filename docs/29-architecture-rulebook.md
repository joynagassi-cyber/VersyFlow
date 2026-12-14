# VersyFlow — Architecture Rulebook

Complément de `docs/09-architecture.md`. Ce document décrit les dépendances
réelles du dépôt, mesurées le 14 décembre 2026. Il ne fixe pas des règles
idéales que le code ne suit pas.

## 1. Les couches réelles

| Couche         | Dossier                   | Rôle                                                                                          |
| -------------- | ------------------------- | --------------------------------------------------------------------------------------------- |
| Écrans         | `app/`                    | Une route = un fichier. Assemble coquille, sections et hooks.                                 |
| Coquilles      | `src/shells/`             | `AppShell`, en-tête, panneaux de lecture, `RouteContent` (transition, `Suspense`, squelette). |
| Composants     | `src/components/`         | Présentation réutilisable, organisée par domaine.                                             |
| Hooks          | `src/hooks/`              | Orchestration d'un écran : chargement, état local, appels aux services.                       |
| Services       | `src/services/`           | Cas d'usage : révision, mémorisation, Bible, notifications, i18n.                             |
| Domaines       | `src/domains/`            | Types, règles pures, moteurs (FSRS, mémorisation, notifications, sémantique).                 |
| Infrastructure | `src/infrastructure/`     | Dépôts, stockage, import Bible, migration, télémétrie, artefact WASM.                         |
| Store          | `src/store/`              | État global Zustand (apparence, interface, profil, famille).                                  |
| Capacités      | `src/capabilities/`       | Paquets de fonctionnalités qui exposent leur propre store/service.                            |
| Dev            | `src/dev/`                | Mode mock : données et dépôts de démonstration.                                               |
| Thème et i18n  | `src/theme/`, `src/i18n/` | Jetons de thème, catalogue de 45 langues.                                                     |

## 2. Dépendances mesurées

Comptage des imports par alias `@/` (un import par occurrence, fichiers
`.ts`/`.tsx`, 14 décembre 2026) :

| De                   | Vers                 | Occurrences |
| -------------------- | -------------------- | ----------: |
| `app/`               | `src/components`     |         436 |
| `app/`               | `src/services`       |          93 |
| `app/`               | `src/hooks`          |          87 |
| `app/`               | `src/store`          |          58 |
| `app/`               | `src/domains`        |          39 |
| `app/`               | `src/lib`            |          64 |
| `src/hooks`          | `src/services`       |          26 |
| `src/hooks`          | `src/domains`        |          23 |
| `src/hooks`          | `src/store`          |          21 |
| `src/hooks`          | `src/infrastructure` |           6 |
| `src/services`       | `src/domains`        |          88 |
| `src/services`       | `src/infrastructure` |          19 |
| `src/components`     | `src/domains`        |          37 |
| `src/components`     | `src/services`       |          26 |
| `src/components`     | `src/hooks`          |          18 |
| `src/components`     | `src/store`          |          22 |
| `src/infrastructure` | `src/domains`        |          28 |
| `src/store`          | `src/domains`        |           6 |
| `src/store`          | `src/infrastructure` |           6 |
| `src/shells`         | `src/components`     |          17 |
| `src/shells`         | `src/hooks`          |           6 |
| `src/domains`        | `src/infrastructure` |           4 |
| `src/domains`        | `src/services`       |           1 |
| `src/domains`        | `src/lib`            |           1 |

Ce tableau est la règle. Tout ce qui n'y figure pas n'est pas pratiqué : par
exemple `app/` n'importe presque pas `src/infrastructure` (3 occurrences,
toutes de la composition), et `src/domains/` n'importe pas React.

### Sens autorisé

```
app/ ──► shells/ ──► components/ ──► hooks/ ──► services/ ──► domains/
                                                  │              │
                                                  └──► infrastructure ◄──┘
store/ ◄── hooks/, components/, app/        dev/ remplace infrastructure en mode mock
```

- Un écran peut utiliser un composant, un hook, un service et un type de
  domaine. Il ne construit pas un dépôt.
- Un composant reçoit ses données par props ou par hook. Il lit des types de
  domaine, jamais un dépôt.
- Un hook appelle des services. Il peut lire des types et des constantes de
  domaine (23 imports).
- Un service orchestre les domaines et parle à l'infrastructure par les ports
  de `src/infrastructure/repository/ports.ts`.
- L'infrastructure implémente les ports. Elle importe les types de domaine
  (28 imports) et rien de l'UI.
- `src/domain` ne fait pas d'entrée-sortie. Les quatre imports vers
  l'infrastructure sont des exceptions nommées ci-dessous.

## 3. Exceptions réelles (à ne pas multiplier)

| Fichier                                                 | Import                                        | Pourquoi                                                                 |
| ------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `src/domains/fsrs/wasm-engine.ts`                       | artefact `@/infrastructure/wasm/fsrs_wasm.js` | Le bridge WASM charge son binaire. Moteur non sélectionné en production. |
| `src/domains/memorization/service.ts`                   | type `IStorage`                               | Le port de stockage est défini dans l'infrastructure.                    |
| `src/domains/memorization/storage-adapter.ts`           | type `IStorage`                               | Même port, adaptateur du domaine.                                        |
| `src/domains/notifications/adaptive-reminder-engine.ts` | types de `@/services/weekly-reminder-plan`    | Types de plan partagés ; import `type` seulement.                        |
| `src/hooks/*` → `src/domains/*`                         | types et constantes                           | Autorisé : le hook ne construit pas de dépôt.                            |

Les imports `type` sont effacés à la compilation. Un import de **valeur**
depuis `src/domains/` vers `src/infrastructure/` ou `src/services/` est une
dette : il faut déplacer le port dans le domaine.

## 4. Ce qui est réellement appliqué

Aucun outil ne vérifie ces règles aujourd'hui :

- `npm run lint` (ESLint 8) ne contient ni `no-restricted-imports` ni
  `import/no-restricted-paths` ;
- il n'y a pas de `dependency-cruiser` ni de plugin de frontières ;
- `npm run verify` enchaîne le typecheck, le lint, l'audit du plan, l'audit du
  playbook, la provenance des thèmes et la couverture des écrans — pas les
  couches.

La règle est donc une convention de revue. Le tableau de la section 2 est la
seule mesure ; il faut le recompter après un gros ajout.

## 5. Taille des fichiers : la réalité

Les plafonds historiques (domaines ≤ 300, services ≤ 200, composants ≤ 150,
hooks ≤ 100 lignes) ne sont pas respectés et ne sont pas vérifiés. Fichiers
les plus longs par couche, le 14 décembre 2026 :

| Couche         | Fichier                                      | Lignes |
| -------------- | -------------------------------------------- | -----: |
| Écrans         | `app/settings/appearance.tsx`                |  1 472 |
| Composants     | `src/components/bible/VerseActionBar.tsx`    |  1 576 |
| Hooks          | `src/hooks/useMemorizationWorkspace.ts`      |    892 |
| Services       | `src/services/weekly-reminder-plan.ts`       |  1 884 |
| Domaines       | `src/domains/memorization/session-engine.ts` |    990 |
| Infrastructure | `src/infrastructure/repository/ports.ts`     |    351 |
| Store          | `src/store/appearance-store.ts`              |    571 |

Un plafond utile est un plafond appliqué. Tant qu'aucun script ne mesure ces
tailles, écrire « ≤ 200 lignes » dans un document ne change pas le code. La
règle praticable est : un fichier doit avoir une responsabilité nommable, et
un nouveau découpage se fait quand une responsabilité apparaît, pas pour
atteindre un nombre.

## 6. Injection de dépendances

Le motif réel est la **fabrique de composition**, pas l'injection par
constructeur partout :

- `src/services/fsrs-factory.ts` : `getFsrsEngine()` rend un singleton
  `TsFsrsEngine`.
- `src/services/memorization-service-factory.ts` : assemble dépôt + moteur +
  profil.
- `src/infrastructure/repository/mode-repositories.ts` : choisit les dépôts
  selon `VITE_DATA_MODE`. Aujourd'hui il renvoie toujours les adaptateurs
  `Mock*`.
- Les services acceptent leurs dépendances en paramètre de constructeur
  (`ProgressService`, `ReviewQueueService`, etc.), ce qui permet de les tester
  sans singleton.

Un composant ne fait pas `new MmkvStorage()`. Un service peut recevoir un
dépôt ; il ne l'instancie pas lui-même, sauf dans sa fabrique.

## 7. Anti-patterns constatés, pas théoriques

| Constat                          | Où                                      | Effet                                           |
| -------------------------------- | --------------------------------------- | ----------------------------------------------- |
| Le nom ment sur l'implémentation | `MmkvStorage` écrit dans `localStorage` | Un lecteur croit à du stockage natif.           |
| Un drapeau toujours vrai         | `isWasmAvailable()`                     | La présence du WASM n'est pas testée.           |
| Un mode « live » sans adaptateur | `mode-repositories.ts`                  | `VITE_DATA_MODE=live` ne change rien.           |
| Des fichiers de 1 500 lignes     | écrans et services                      | Relecture et test coûteux.                      |
| Des identifiants inventés        | `getDueItems()` renvoie `item-N`        | La méthode ne peut pas piloter une file réelle. |

## 8. Mise à jour de ce document

Toute modification de la matrice se justifie par un nouveau comptage, pas par
une intention. Commande utilisée : parcours de `app/` et `src/`, extraction des
imports `@/`, regroupement par premier dossier.

---

_Document aligné sur le code au 14 décembre 2026._
