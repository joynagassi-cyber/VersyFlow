# 40 — Verse Moments · Sprint 1 : fondation du domaine (brouillon)

> Suite de `docs/39-verse-moments-sprint0.md`. Statut : **brouillon isolé, non intégré à l'application**.
> VM-101 dépend de VM-007 (ADR approuvées) : ce code est donc un prototype de domaine, à ajuster après approbation.

## Module

`src/domains/sermon-context/` — domaine pur, sans import React, Ionic, Capacitor ni SDK YouTube.

| Fichier                 | Contenu                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `entities.ts`           | Types `VideoSource`, `SermonSegment`, `ContextAnalysis`, `BibleReference`, `ReviewStatus`, `PublicationReview`, `LearningLink` |
| `errors.ts`             | `DomainIssue` (code + message) et `SermonContextError`                                                                         |
| `time-range.ts`         | Validation des plages temporelles (VM-105), détection de chevauchement                                                         |
| `video-source.ts`       | Création normalisée d'une source YouTube (VM-102), clé de déduplication, gate des droits                                       |
| `sermon-segment.ts`     | Création d'un segment en `draft` (VM-103) et gate de publication `checkSegmentPublication`                                     |
| `review-transitions.ts` | Table des transitions de revue (VM-106)                                                                                        |
| `repositories.ts`       | Contrats de repositories, types seulement (VM-104)                                                                             |

## Tickets

| ID     | Tâche                              | État                                        |
| ------ | ---------------------------------- | ------------------------------------------- |
| VM-101 | Créer le domaine `sermon-context`  | Fait (brouillon)                            |
| VM-102 | `VideoSource` + tests              | Fait — 7 cas                                |
| VM-103 | `SermonSegment` + tests            | Fait                                        |
| VM-104 | Repositories (contrats compilés)   | Fait (types)                                |
| VM-105 | Validateurs temporels, cas limites | Fait                                        |
| VM-106 | Transitions de revue               | Fait — proposition à valider (ADR-VM-009)   |
| VM-107 | Suite verte                        | Fait — 25 tests passent, `tsc` et ESLint OK |

## Points à valider

- Transitions de revue (`review-transitions.ts`) : proposition, non approuvée.
- Gate de publication : une source `unavailable` bloque la publication (spec §5 M01 dit seulement « ne pas la présenter comme lisible » ; à confirmer).
- Le domaine suppose que l'adaptateur extrait l'identifiant YouTube ; il ne parse pas d'URL.

## Hors périmètre (volontairement)

Aucune UI, aucun adaptateur YouTube, aucun branchement dans `src/main.tsx` ou `app/`. Ces éléments relèvent de Sprint 2 et suivants, après G0.
