# Architecture — Recherche de livre

## Flux

```
useBibleBooks().byId (66 BookMeta)
  → filterBibleBooks([...byId.values()], query)
  → sections Ancien / Nouveau Testament
  → cartes de livre
  → région role="status" : formatChapterCount(bible.bookCount, count)
```

## Décision BIBLE-ADR-01 — Filtre pur sur les alias existants

`src/domains/bible/book-search.ts` expose :

- `normalizeBookSearch(value)` : NFD, suppression des diacritiques, minuscules, trim.
- `filterBibleBooks(books, query)` : renvoie les livres dont
  - le `displayName` normalisé contient la requête (recherche partielle par nom) ;
  - l'`id` normalisé est exactement la requête (code interne) ;
  - le code USFM (`USFM_TO_VFLOW`) est exactement la requête ;
  - un alias de `BOOK_ALIASES` est exactement la requête (abréviations, noms alternatifs).

Les alias et codes sont **exacts** pour éviter les faux positifs : `Jn` ne renvoie pas `1 Jn` via le code `1JN`. Les noms restent partiels : `Jean` renvoie Jean et les épîtres.

### Alternatives écartées

- **`haystack.includes(query)` sur tout** : simple, mais `Jn` matchait `1JN` et `JOH` matchait `1joh`. Rejeté après le premier test.
- **Nouvelle table d'alias** : dupliquerait `BOOK_ALIASES` et `USFM_TO_VFLOW`. Rejeté.
- **Nouvelle clé i18n** : la parité des 45 locales échouait. Rejeté ; `bible.bookCount` est déjà traduite.

### Conséquences

- Le filtre est testable sans React (`tests/unit/bible-book-search.test.ts`).
- L'explorateur ne fait plus de `.toLowerCase()` inline.
- L'annonce du compteur est une région `role="status"` ; elle ne s'affiche que pour les résultats positifs, l'état vide gardant son message.
- Aucun état, aucun appel réseau, aucune migration.

## Tests

- Unitaire : noms, abréviations, codes USFM, accents, casse, épîtres, requête vide, requête inconnue.
- Navigateur : 4 combinaisons × 6 requêtes ; compteur et absence de débordement.
- Suite complète : 304 fichiers / 2 572 tests.
