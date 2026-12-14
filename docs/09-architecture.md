# VersyFlow — Architecture Technique

> Ce document décrit le code réel du dépôt. Les compteurs (routes, corpus) sont
> mesurés dans [AUDIT.md](AUDIT.md) ; en cas d'écart, c'est le code qui fait foi.

---

## 1. Vue d'ensemble

VersyFlow est une **application web (SPA) React 18 + TypeScript + Vite 6**,
empaquetée pour Android et iOS par **Capacitor 8**. Il n'y a **ni React Native,
ni Expo, ni backend** : tout s'exécute dans la WebView et toutes les données
restent sur l'appareil.

```
React 18 + React Router 6 + Ionic 7 (racine IonApp)
        ↓
Screens (app/) + coquilles (src/shells/) + composants (src/components/)
        ↓
Hooks (src/hooks/) · Stores Zustand (src/store/) · Capabilities (src/capabilities/)
        ↓
Services d'orchestration (src/services/)
        ↓
Domaines purs (src/domains/)
        ↑ ports implémentés par
Infrastructure (src/infrastructure/) : dépôts, stockage, chargement biblique, bundle WASM
```

### Principes réellement appliqués

1. **Domaine sans React** — `src/domains/` ne contient que des types, des règles
   et, pour certains domaines, un `service.ts` qui orchestre son propre port
   (`memorization`, `family`, `learner-profile`, `semantic-memory`).
2. **Inversion de dépendances** — les écrans et services dépendent d'interfaces
   (`src/infrastructure/repository/ports.ts`, `src/domains/*/repository.ts`),
   jamais d'un adaptateur concret.
3. **Un seul point de composition** — `src/infrastructure/repository/mode-repositories.ts`
   décide quelle implémentation sert chaque port.
4. **Frontière d'exécution locale** — `src/dev/network-guard.ts` refuse toute
   requête hors origine avant qu'elle ne parte.

---

## 2. Démarrage (`src/main.tsx`)

L'ordre des effets est significatif :

1. `@/dev/mock/install-isolation` — redirige les clés de stockage avant que le
   moindre store persisté ne soit évalué.
2. `installNetworkGuard()` — garde réseau.
3. `installTouchPlatform()` — pose `html[data-platform]` avant le premier rendu
   (cibles tactiles Android).
4. `bootStoresPromise` :
   - amorçage du backend de démonstration (`bootstrapDevBackend`) quand le mode
     est `mock` ;
   - `initI18next()` puis application de `dir` / `lang` ;
   - hydratation de `settings`, `appearance`, `ui` et de `auth` (persist) ;
   - câblages : synchronisation, télémétrie, séries, rappels.
5. `Promise.race` entre l'amorçage et un délai de 2 s : l'application rend quand
   même si l'initialisation traîne (`BootSplash`).
6. Le routeur déclare ~99 routes, toutes paresseuses sauf la coquille
   `app/(tabs)/_layout` (la navigation ne doit pas disparaître pendant un
   chargement). Le repli de `Suspense` suit la famille d'écran (`RouteFallback`).

### Modes de données (`src/dev/mode.ts`)

| Mode            | Portée de stockage                       |
| --------------- | ---------------------------------------- |
| `mock` (défaut) | `versyflow:mock-scope:v1:*`, seed fictif |
| `live`          | clés réelles de l'appareil               |

Résolution : `?data=` → `localStorage['versyflow:data-mode']` → `VITE_DATA_MODE`
→ `mock`. Les deux modes restent **100 % locaux**.

---

## 3. Couche UI (`app/`, `src/shells/`, `src/components/`)

- `app/` : un fichier par route. Aucun accès direct au stockage.
- `src/shells/` : coquilles responsives (`MobileShell`, `DesktopShell`,
  `AppShell`, `RouteContent`) et panneau de lecture.
- `src/components/` : composants partagés, primitives `ui/` (Radix, Vaul,
  Motion), squelettes d'écran.

Les écrans consomment l'état par les hooks et les stores. Ils importent aussi
des **types** de domaine (19 composants) et, pour 11 d'entre eux, des services
(barre d'action de verset, éditeur de profil, modes de mémorisation). C'est la
pratique en place ; une règle « zéro import de domaine depuis un composant »
serait fausse.

### État

- `src/store/` : stores transverses (`settings`, `appearance`, `ui`, `auth`,
  `bible`, `highlight`…).
- `src/capabilities/` : état de fonctionnalité (`analytics`, `comparison`,
  `memory` avec ses stratégies).

---

## 4. Couche services (`src/services/`)

Orchestration sans état persistant propre :

- `fsrs-factory.ts` — fabrique du moteur FSRS.
- `bible-text-service.ts` — accès au corpus par niveaux.
- `review-queue-service.ts`, `learner-profile-service.ts`,
  `progress-service.ts`, `notification-service.ts`, `backup`…
- Fabrication des dépôts : les services demandent le port au point de
  composition, ils ne construisent pas d'adaptateur.

---

## 5. Domaine (`src/domains/`)

Domaines présents : `analytics`, `bible`, `family`, `family-invitation`, `fsrs`,
`i18n`, `learner-profile`, `memorization`, `navigation`, `notifications`,
`progress`, `semantic-memory`, `streaks`, `telemetry`, plus les événements
(`src/domains/events.ts`).

```
src/domains/fsrs/
├── engine.ts          → IFsrsEngine, Rating, FsrsState, FsrsReview
├── ts-fsrs-engine.ts  → TsFsrsEngine (moteur utilisé)
├── wasm-engine.ts     → WasmFsrsEngine (présent, non sélectionné)
├── fallback-engine.ts → Sm2FallbackEngine (présent, non sélectionné)
├── entities.ts        → DEFAULT_FSRS_STATE
├── retention.ts       → estimateRecall (courbe de rétention)
├── rating.ts          → boutons d'évaluation et conversions
└── pedagogy.ts        → libellés et recommandations pédagogiques
```

Le moteur FSRS est déterministe : chaque méthode accepte un instant `now`
injecté, ce qui rend les tests reproductibles.

---

## 6. Infrastructure (`src/infrastructure/`)

| Sous-dossier  | Rôle                                                                |
| ------------- | ------------------------------------------------------------------- |
| `repository/` | Ports (`ports.ts`) et point de composition (`mode-repositories.ts`) |
| `storage/`    | `IStorage` et adaptateurs                                           |
| `bible/`      | Sources JSON/éclatées, normalisation, validation, cache de datasets |
| `semantic/`   | Schéma et accès du domaine sémantique                               |
| `migration/`  | Migrations de profils et de cibles                                  |
| `telemetry/`  | Port d'envoi de télémétrie                                          |
| `wasm/`       | Artefact `fsrs_wasm` compilé depuis `rust/fsrs-wasm/`               |

### Dépôts et composition

`mode-repositories.ts` crée des singletons paresseux et renvoie **toujours les
adaptateurs locaux** de `src/dev/mock/repositories.ts`, quel que soit le mode :

`IMemorizationRepository`, `IReviewLogRepository`, `ITranslationPreferenceRepository`,
`IFamilyRepository`, `IFamilyInvitationRepository`, `ILearnerProfileRepository`,
`IStreakRepository`, `ITelemetryUploadPort`.

`ports.ts` porte aussi la logique d'identité et de normalisation : UUID
déterministe (FNV-1a 64 bits) à partir du tuple
`user | livre | chapitre | verset | fin | traduction`, plus les règles de
migration des anciens enregistrements « un verset par ligne ». Ce code est
aujourd'hui dans le fichier de contrats plutôt que dans un module dédié.

---

## 7. Stockage

`src/infrastructure/storage/storage-types.ts` définit `IStorage`
(`get`, `set`, `delete`, `getAllKeys`, `clear`).

- `MmkvStorage` — **adaptateur utilisé par les stores ; il s'appuie sur
  `localStorage`**. Malgré son nom, aucun module MMKV natif n'est installé.
- `LocalStorageAdapter`, `CapacitorStorage`, `AsyncStorageAdapter` — mêmes
  contrats.
- Schéma de clés : `versyflow:*` ; en démonstration, tout est préfixé par
  `versyflow:mock-scope:v1:`.

Une future persistance native ou distante remplace un adaptateur, pas les
écrans.

---

## 8. Moteur FSRS

```
Écrans / services
    ↓ IFsrsEngine (src/domains/fsrs/engine.ts)
fsrs-factory.ts → new TsFsrsEngine()
    ↓
ts-fsrs 5 (FSRS-5) : createEmptyCard + fsrs().next()
```

- `TsFsrsEngine` est **le seul moteur instancié**. Il conserve les champs de
  cycle de vie FSRS-5 (`cardState`, `lapses`, `learningSteps`,
  `lastReviewedAt`, `dueAt`), normalise les états anciens ou corrompus
  (`sanitizeFsrsState`) et borne les dates dans le futur.
- `WasmFsrsEngine` implémente le même port et charge
  `src/infrastructure/wasm/fsrs_wasm.js`. L'artefact est versionné et
  **utilisable**, mais la fabrique ne l'appelle pas : aucun basculement
  WASM → TS n'est câblé.
- `isWasmAvailable()` renvoie `true` en dur : c'est un test de présence de
  fichier, pas une instanciation.
- `Sm2FallbackEngine` existe et est testé ; il n'est pas branché.

Conséquence : ne pas décrire le WASM comme moteur principal ni comme repli
automatique. Les documents `docs/13-fsrs-domain.md` et ce fichier décrivent le
port ; le code décide.

---

## 9. Corpus biblique

Source : Louis Segond 1910 (domaine public).

- `data/bible/lsg.json` — source monolithique canonique.
- `public/data/bible/lsg/index.json` — structure seule (~37 Ko) : 66 livres,
  nombre de versets par chapitre.
- `public/data/bible/lsg/<book>/<chapitre>.json` — un chapitre (~4 Ko).

`src/services/bible-text-service.ts` expose trois niveaux :

| Niveau    | Fonction                                       | Usage                                   |
| --------- | ---------------------------------------------- | --------------------------------------- |
| Structure | `loadBibleIndex`                               | listes, grille des chapitres, compteurs |
| Chapitre  | `loadBibleChapter`                             | lecteur                                 |
| Corpus    | `loadTranslationData` / `loadTranslationBooks` | recherche, statistiques, export         |

La disponibilité réelle est lue dans `public/data/bible/shipped-datasets.json`,
pas dans le catalogue de souhaits `data/bible/dataset-catalog.json`.
`SplitBibleTextSource` et `BibleJsonFileSource` implémentent la lecture ;
`parseTranslationData` reste la seule porte d'entrée des datasets.

---

## 10. Internationalisation

- 45 catalogues dans `src/i18n/locales/*.ts`.
- `SUPPORTED_LANGUAGES` et `isRTL()` dans `src/domains/i18n/config.ts`.
- `initI18next()` charge les ressources ; `DirSync` applique `dir` et `lang` ;
  `loadScriptFont()` charge la police de l'écriture à la demande.
- RTL livrés : arabe, hébreu, persan, ourdou, pachto, sindhi.

---

## 11. Offline et frontières

- Aucune requête réseau applicative : `network-guard.ts` bloque toute requête
  hors origine.
- Les assets bibliques, polices et thèmes sont servis depuis le build.
- Les notifications passent par `@capacitor/local-notifications` ; aucune
  notification distante n'est en place.

---

## 12. Étendre le produit — ce que cela demande vraiment

| But                          | Étapes réelles                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nouvelle traduction biblique | Ajouter le JSON (`data/bible/<id>.json`), générer la projection éclatée (`node scripts/bible/split-lsg.mjs`), régénérer le catalogue (`npm run bible:catalog`) et `shipped-datasets.json`, puis vérifier (`npm run bible:verify`) |
| Nouvelle langue d'interface  | Créer `src/i18n/locales/<code>.ts`, l'ajouter à `SUPPORTED_LANGUAGES`, faire passer `npm run i18n:audit`, `i18n:audit-residue`, `i18n:check-generated`                                                                            |
| Nouveau domaine              | Créer `src/domains/<nom>/` (entités + port), implémenter le port dans `src/dev/mock/repositories.ts`, l'exposer dans `mode-repositories.ts`, orchestrer depuis `src/services/`                                                    |

Aucun de ces ajouts n'est « zéro code ».

---

## 13. Vérifications

```
npm run typecheck   # types
npm run lint        # ESLint
npm test            # Vitest
npm run verify      # types + lint UI + corpus LSG + tests design + audits
```

Le contrat d'architecture est aussi vérifié par les audits statiques
(`scripts/audit-plan.mjs`, `scripts/audit-playbook.mjs`) et par la revue de
`AI_RULES.md`, qui décrit la pile réelle.
