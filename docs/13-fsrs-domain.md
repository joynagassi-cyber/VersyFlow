# VersyFlow — Domaine FSRS

Ce document décrit le code FSRS réel du dépôt. Il ne décrit pas une intention :
chaque affirmation ci-dessous se vérifie dans un fichier nommé.

## 1. Ce qui tourne

Un seul moteur est créé en production : `TsFsrsEngine`
(`src/domains/fsrs/ts-fsrs-engine.ts`). Il enveloppe la bibliothèque
`ts-fsrs` 5.4.2 (`fsrs()` avec ses paramètres par défaut, soit
`request_retention = 0.9`).

Trois implémentations existent dans `src/domains/fsrs/` :

| Fichier              | Classe              | Statut                                                 |
| -------------------- | ------------------- | ------------------------------------------------------ |
| `ts-fsrs-engine.ts`  | `TsFsrsEngine`      | **seul moteur sélectionné** par la fabrique            |
| `wasm-engine.ts`     | `WasmFsrsEngine`    | présent, exporté, **jamais instancié par la fabrique** |
| `fallback-engine.ts` | `Sm2FallbackEngine` | présent, **utilisé seulement par des tests**           |

`src/services/fsrs-factory.ts` ne contient aucun choix entre moteurs :
`getFsrsEngine()` construit `new TsFsrsEngine()`, et `isWasmAvailable()`
renvoie `true` en dur (commentaire inclus). Il n'y a donc **aucune chaîne de
repli WASM → SM-2** à l'exécution.

Le crate Rust `rust/fsrs-wasm/` (dépendance `fsrs = "6.6"`, `wasm-bindgen`)
est compilé et versionné sous `src/infrastructure/wasm/fsrs_wasm.js` et
`fsrs_wasm_bg.wasm`. `WasmFsrsEngine` sait charger cet artefact, mais
personne ne l'appelle en production.

## 2. Le port `IFsrsEngine`

Déclaré dans `src/domains/fsrs/engine.ts` :

```ts
export enum Rating {
  AGAIN = 1,
  HARD = 2,
  GOOD = 3,
  EASY = 4,
}

interface IFsrsEngine {
  newState(requestedRetries: number, now?: Date | number): Promise<FsrsState>;
  currentState(state: FsrsState, now?: Date | number): FsrsState;
  review(state: FsrsState, rating: Rating, now?: Date | number): Promise<FsrsReview>;
  previewRatings?(state: FsrsState, now?: Date | number): Record<Rating, FsrsReview>;
  explain(state: FsrsState, rating: Rating): Record<string, string>;
  getDueItems(states: FsrsState[], now: Date): string[];
}
```

`previewRatings` est optionnel dans le port et implémenté par
`TsFsrsEngine` : il renvoie les quatre issues d'une révision au même instant,
ce qui alimente les libellés d'intervalle des boutons de note. L'horloge est
toujours injectable (`now`), donc les tests ne dépendent pas de l'heure
courante.

### État réel

`FsrsState` porte les champs FSRS-5 réellement manipulés :
`stability`, `difficulty`, `recallProbability`, `lastInterval`,
`nextInterval`, `elapsedDays`, `repetitions`, `requestedRetention`, plus les
champs de cycle de vie `cardState` (0 nouveau, 1 apprentissage, 2 révision,
3 réapprentissage), `lapses`, `learningSteps`, `lastReviewedAt`, `dueAt`.

`DEFAULT_FSRS_STATE` (`src/domains/fsrs/entities.ts`) vaut stabilité 1,
difficulté 5, rappel 0.9, intervalle suivant 1 jour. C'est une valeur
d'amorçage, pas un calcul.

## 3. Normalisation et rappel

`sanitizeFsrsState(raw, nowMs)` accepte un état partiel, ancien, corrompu
(`NaN`, négatif) ou décalé par une horloge d'appareil, et rend un état valide
sans jamais lever d'exception :

- `requestedRetention` est borné à **0,70 – 0,97**, sinon 0,9 ;
- une stabilité absente sur un état déjà révisé est remplacée par
  `max(0.4, lastInterval || nextInterval)` ;
- `lastReviewedAt` n'est jamais dans le futur ;
- un `dueAt` absent est reconstruit depuis `lastReviewedAt + nextInterval`.

`estimateRecall(stability, elapsedDays)` (`retention.ts`) appelle
`model.forgetting_curve()` de `ts-fsrs` et borne le résultat à `[0, 1]`. Il
renvoie `null` si la stabilité est inconnue : aucune probabilité n'est
inventée. Ce n'est pas une mesure : c'est la courbe du modèle.

`explain()` renvoie aujourd'hui trois phrases **en français**, non traduites
(stabilité, difficulté, probabilité). Ce n'est pas branché à l'i18n.

## 4. Qui appelle le moteur

`getFsrsEngine()` est appelé par les services et les écrans qui ont besoin de
planifier : file de révision, session de révision, résumé, calendrier,
session et atelier de mémorisation, progression, analytique, succès, profil,
barre d'action du verset.

Le calcul d'une révision se fait dans `local-memorization-service.ts` :
`sanitizeFsrsState` → `review(state, rating, now)` →
`reconcileModalityReview` (`pedagogy.ts`, qui ajuste le résultat selon la
modalité d'apprentissage) → écriture de `fsrsState` et de `nextReviewAt`
(epoch ms) sur l'enregistrement de mémorisation.

La persistance passe par les dépôts (`src/infrastructure/repository/ports.ts`).
En mode `mock` (défaut, `VITE_DATA_MODE`), ce sont les adaptateurs `Mock*` de
`src/dev/mock/repositories.ts`. `MmkvStorage` est un adaptateur qui écrit dans
`localStorage` : aucun module MMKV natif n'est installé.

## 5. Ce qui n'existe pas

- **Aucune optimisation de poids.** Les poids sont ceux de `ts-fsrs`, jamais
  ajustés sur les données d'un utilisateur.
- **Aucun `getDueItems` exploitable tel quel.** L'implémentation renvoie des
  identifiants synthétiques (`item-0`, `item-1`) et non les identifiants des
  versets. La file réelle est construite par les services de révision, pas par
  cette méthode.
- **Aucun affichage « Stabilité estimée / Probabilité » garanti.** Les écrans
  affichent l'intervalle prévu (`previewRatings`, `formatIntervalHuman`) ; le
  reste dépend de l'écran.
- **Aucun calcul FSRS en Rust à l'exécution.** Le crate et son binaire
  existent, le bridge existe, la fabrique ne les utilise pas.

## 6. Comportement attendu d'une révision

```
écran de révision / mémorisation
  → getFsrsEngine()                    (src/services/fsrs-factory.ts)
  → engine.review(state, rating, now)  (TsFsrsEngine → ts-fsrs)
  → reconcileModalityReview(...)       (src/domains/fsrs/pedagogy.ts)
  → { fsrsState, nextReviewAt }        (enregistrement de mémorisation)
  → affichage de l'intervalle suivant  (pedagogy.formatIntervalHuman)
```

Une notation `AGAIN` sur une carte en révision incrémente `lapses` et renvoie
la carte en réapprentissage ; les intervalles courts (minutes) sont conservés
quand `scheduled_days` vaut 0. Ce comportement vient de `ts-fsrs`, pas d'un
code maison.

---

_Document aligné sur le code au 14 décembre 2026. Le détail des couches est
dans `docs/09-architecture.md`._
