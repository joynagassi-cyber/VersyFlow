# Architecture — Méthode de mémorisation : quelle surface exécute quoi

## État actuel

| Élément | Rôle réel | Problème |
| --- | --- | --- |
| `app/memorization/start.tsx` | Choix de méthode, aperçu du passage. | Construit toujours `/memorization/session?strategy=…`, quelle que soit la méthode. |
| `app/memorization/session.tsx` | Session planifiée : chargement du passage, révélation, notes FSRS, confirmation. | Crée `MemorizationSessionEngine` sans `setStrategy` ; `strategyParam` ne sert qu'à l'écran de confirmation. L'UI est toujours « Afficher le texte ». |
| `app/memorization/workspace.tsx` | Atelier : `reveal`, `mask`, `cards`, `initials`, `write`. | Implémente réellement les stratégies, note en FSRS, mais n'est jamais atteint par le choix de méthode. |
| `src/domains/memorization/session-engine.ts` | `MemorizationSessionEngine` (passage) et `SessionEngine` historique (stratégie). | `MemorizationSessionEngine` n'a pas `setStrategy` ; le `SessionEngine` qui l'a n'est pas utilisé par l'écran. |
| `src/capabilities/memory/use-memory.ts` | Table des six stratégies jouables et de leurs actions. | N'est pas branchée sur la session. |
| `src/hooks/useMemorizationWorkspace.ts` | Chargement atomique du passage, notation FSRS, persistance, reprise. | Déjà la bonne base pour les modes stratégiques. |

**Conclusion** : il existe deux surfaces et une seule table de méthodes, mais
aucun contrat ne dit quelle surface exécute quelle méthode. Le choix est donc
perdu entre le décideur et l'exécutant.

## Options

### Option A — Rendre la session stratégique

Faire de `session.tsx` la surface unique : initialiser `useMemoryCapability`
avec les mots du verset, rendre les modes de l'atelier dans la session, garder
la notation FSRS de la session.

- **Avantages** : un seul parcours, un seul écran de confirmation.
- **Coûts** : la session fait déjà 837 lignes et porte le CAS, la persistance,
  les reprises et les événements ; dupliquer les modes de l'atelier crée deux
  implémentations à maintenir.
- **Risque** : élevé, pour un gain UX qui peut être obtenu autrement.

### Option B — Router chaque méthode vers la surface qui l'exécute

Le choix de méthode devient un routeur : les méthodes de masquage/révélation/
cartes/écriture ouvrent l'atelier dans le bon mode ; le rappel actif ouvre la
session planifiée.

- **Avantages** : réutilise des composants testés et déjà branchés à FSRS ;
  corrige immédiatement la promesse ; faible risque ; preuve navigateur simple.
- **Coûts** : deux coquilles visuelles ; l'atelier n'a pas encore l'écran de
  confirmation de la session.
- **Risque** : faible, avec des stories de suivi pour la confirmation et la
  visibilité de la méthode.

### Option C — Ajouter `setStrategy` au moteur de session

Ajouter la stratégie à `MemorizationSessionEngine` et laisser l'écran décider
du rendu.

- **Avantages** : le moteur porterait la stratégie.
- **Coûts** : le moteur ne rend pas l'exercice ; il faudrait quand même écrire
  les vues de masquage/cartes/écriture. Ne résout pas le problème seul.
- **Verdict** : rejetée pour ce cycle.

## Décision

**Option B.** L'atelier est la surface des stratégies ; la session planifiée
est la surface du rappel actif. La table de routage est la source unique de
vérité.

### ADR-01 — Table méthode → surface

Une fonction pure, dans la couche service, traduit une méthode et des
coordonnées en une cible `{ surface, mode|strategy, href }`. L'écran de choix ne
code aucune route en dur. Toute méthode proposée doit avoir une entrée dans la
table.

### ADR-02 — Frontière session / atelier

- **Session** : rappel actif planifié, confirmation, FSRS, reprise.
- **Atelier** : masquage, révélation par blocs, cartes, écriture, initiales,
  mots à risque. La notation FSRS et la persistance sont déjà dans
  `useMemorizationWorkspace`.
- Une méthode qui n'est pas le rappel actif ne doit pas ouvrir la session
  générique.

### ADR-03 — Honnêteté de la copie

La description d'une méthode décrit le geste réel de sa surface. Le masquage
progressif de l'atelier masque par paliers (1/3, 2/3, 3/3) ; la copie « du
dernier au premier » est corrigée. Aucune méthode « bientôt disponible » n'est
affichée.

## Contrat de routage

```ts
type MemorizationMethod =
  | 'progressive-masking'
  | 'incremental-reveal'
  | 'active-recall'
  | 'flashcard'
  | 'recall-writing'
  | 'smart-masking';

interface MemorizationMethodCoords {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translationId: string;
}

type MemorizationMethodTarget =
  | { surface: 'session'; strategy: 'active-recall'; href: string }
  | { surface: 'workspace'; mode: 'mask' | 'reveal' | 'cards' | 'write'; href: string };
```

| Méthode | Cible |
| --- | --- |
| `progressive-masking` | atelier, `mode=mask` |
| `incremental-reveal` | atelier, `mode=reveal` |
| `active-recall` | session, `strategy=active-recall` |
| `flashcard` | atelier, `mode=cards` |
| `recall-writing` | atelier, `mode=write` |
| `smart-masking` | atelier, `mode=mask` (mots à risque) |

**Paramètres conservés** : `bookId`, `chapter`, `verses` (ou `verseStart`/
`verseEnd` pour la session), `translationId`, `mode`/`strategy`.

**Repli** : une valeur inconnue ne casse pas l'écran ; elle retombe sur le
rappel actif et peut être signalée en console. Une méthode connue ne retombe
jamais silencieusement sur une autre.

## Flux de données

```
start.tsx
  lit bookId/chapter/verseStart/verseEnd
  charge le passage (aperçu réel)
  selected (PlayableStrategy)
  → memorizationMethodTarget(selected, coords)
      → session?strategy=active-recall…  (session.tsx)
      → workspace?mode=…&verses=…        (workspace.tsx)
          → useMemorizationWorkspace
              → chargement atomique du passage
              → ModeMask / ModeReveal / ModeCards / ModeWrite
              → rate() → FSRS + persistance + événements
```

Aucune nouvelle clé de stockage, aucun appel réseau, aucun secret.

## Modes d'échec

| Cas | Comportement |
| --- | --- |
| Passage incomplet | « Commencer » désactivé + explication reliée. |
| Sans coordonnées | Bouton « Choisir un verset ». |
| Méthode inconnue | Repli rappel actif, sans crash ; la méthode connue n'est jamais ignorée. |
| Passage invalide dans l'atelier | `LocalReadError` + reprise. |
| Échec de notation | Message + reprise idempotente (existant). |
| Ancien lien session avec une autre stratégie | Story suivante : redirection vers la cible mappée. |

## Tests et preuves

- **Unitaire** : `memorizationMethodTarget` pour les six méthodes, un verset et
  une plage, avec traduction.
- **Écran** : le test existant `tests/design/practice-playbook.test.tsx` est mis
  à jour ; chaque radio produit l'URL attendue.
- **Navigateur** : `validation/memorization-methods/check.mjs`, six méthodes ×
  390/1440 × clair/sombre ; URL, repère de surface, action principale, zéro
  erreur, zéro débordement. Parcours cartes complet avec notation et
  rechargement.

## Suites

1. Rediriger les anciens liens `/memorization/session?strategy=…` vers la
   surface mappée.
2. Afficher le nom de la méthode choisie dans l'en-tête de l'atelier.
3. Ajouter une fin de séance dans l'atelier (confirmation, prochaine échéance).
4. Évaluer l'unification session/atelier si les deux coquilles créent une
   friction réelle.
5. Verse Moments : reprendre après la validation humaine VM-007.


## Cycle 02 — contrats ajoutés

### ADR-04 — Redirection des anciens liens

`sessionStrategyRedirect(method, coords)` est une fonction pure. Elle renvoie
l'URL de l'atelier pour une méthode connue et non active, sinon `null`. La
session rend `<Navigate replace />` avant tout chargement. Une stratégie
inconnue ou absente conserve le comportement de session.

### ADR-05 — Méthode visible

`memorizationMethodTarget` ajoute `method` à l'URL de l'atelier.
`MEMORIZATION_METHOD_LABEL_KEYS` fournit la clé i18n ; `ShellHeader` affiche le
libellé et expose `data-method-label`. L'onglet de mode reste l'état
d'interaction ; le libellé est l'identité de la méthode.

### ADR-06 — Fin de séance et confirm

L'atelier suit les versets notés dans `ratedVerseNumbers` via `handleRate`.
L'ancre `discover` de `ModeReveal` n'est pas comptée. Quand tous les versets
sont notés, le bandeau propose `/memorization/confirm` avec
`{ reference, interval }`. Le confirm accepte aussi `scheduledDays`, ce qui
corrige l'intervalle de la session planifiée. Aucune échéance n'est inventée :
si l'intervalle manque, l'écran affiche l'absence d'échéance.

### Flux de fin de séance

```
ModeCards/ModeMask/ModeWrite
  → handleRate (atelier)
      → workspace.rate (FSRS + persistance)
      → ratedVerseNumbers.add(verse)
  → tous les versets notés ?
      → bandeau « Passage terminé ! »
      → Continuer → /memorization/confirm { reference, interval }
```
