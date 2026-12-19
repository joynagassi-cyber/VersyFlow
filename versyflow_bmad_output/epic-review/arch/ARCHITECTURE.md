# Architecture — Révision FSRS

## Flux actuel

```
ReviewQueueService.getPrioritizedQueue()
  → ReviewSessionScreen (items, index, revealed)
  → buildRatingPreviews(record.fsrsState, { locale, modality: 'review' })
  → quatre boutons { label, hint }
  → rate(rating) → fsrs engine → updateRecordAfterReview → feedback
```

## Décision REVIEW-ADR-01 — Nom accessible composé

Le bouton de notation utilise `aria-label={`${label} — ${hint}`}`. Le `hint`
provient de `buildRatingPreviews`, la même source que l'indice visible. Aucun
état supplémentaire, aucun appel réseau, aucun changement de persistance.

### Alternatives écartées

- **Retirer `aria-hidden` de l'indice** : le nom accessible deviendrait une
  concaténation moins prévisible et l'ordre de lecture dépendrait du DOM.
- **`aria-describedby`** : correct, mais ajoute un identifiant par bouton pour
  un contenu déjà court ; le nom composé est plus simple et testable.

### Conséquences

- Les tests existants qui ciblaient le nom exact « session.ratingGood » sont
  passés à une regex, car le nom contient désormais l'intervalle.
- Le nom accessible dépend de la locale ; la preuve navigateur est en français.
- Le compte à rebours de révélation automatique reste hors de ce contrat.

## Tests

- `tests/design/practice-playbook.test.tsx` : le bouton « Bon » expose un nom
  contenant un intervalle.
- `validation/review-audit/check.mjs` : 390/1440 × clair/sombre, file et
  séance, quatre notations, nom accessible et débordement.
