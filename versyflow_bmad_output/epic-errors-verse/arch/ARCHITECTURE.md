# Architecture — Verset introuvable

## Flux

```
ContinuousBibleReader
  → initialData = loaded[translation:book:chapter]
  → initialVerseMissing = initialVerse != null && initialData != null &&
      !initialData.verses.some(v => v.number === initialVerse)
  → <p role="status" aria-live="polite">errors.verseNotFound</p>
```

## Décision ERROR-ADR-02 — Message inline, chapitre conservé

Le lecteur affiche le chapitre même si le verset demandé est absent. Le message est une région de statut au-dessus du manuscrit, et le retour existant sert de reprise. La spec proposait un toast auto-disparaissant et une redirection ; le message inline évite de perdre le contexte de lecture et reste lisible au lecteur d'écran.

### Alternatives écartées

- **Toast 3 s** : trop court pour lire ou entendre.
- **Redirection immédiate** : efface le chapitre et le contexte.
- **Page d'erreur plein écran** : disproportionnée pour un seul verset absent.

### Conséquences

- Aucun état persisté, aucun réseau, aucune migration.
- Le chapitre introuvable porte aussi `role="status"`.
- Le test vérifie la présence de `initialVerseMissing` et des attributs.
- La preuve navigateur vérifie le message, le chapitre et le retour.

## Tests

- `tests/design/verse-not-found.test.ts` : 1/1.
- `validation/errors-verse-audit/check.mjs` : 4/4 combinaisons.
- Suite complète : 306 fichiers / 2 577 tests.
