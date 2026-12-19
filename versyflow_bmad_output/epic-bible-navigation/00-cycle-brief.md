# Cycle Brief — Navigation Biblique (UX-03)

**Statut** : premier incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `app/bible/explorer.tsx` (livres → chapitres → versets).
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/03-navigation-biblique/03-navigation-biblique.md` (Page 01, SearchBar).
**Story** : `BIBLE-01 — La recherche de livre comprend noms, abréviations et codes`.

## Problème

La spec demande une recherche par **nom, abréviation ou code**. La recherche réelle ne filtrait que `displayName` et `id` :

| Requête | Avant | Attendu |
|---|---|---|
| `Gn` | 0 livre | Genèse |
| `Mt` | 0 livre | Matthieu |
| `Jn` | 0 livre | Jean |
| `JHN` | 0 livre | Jean |
| `genese` | 0 livre | Genèse |
| `Jean` | 4 livres | Jean, 1 Jean, 2 Jean, 3 Jean |

Un étudiant qui tape l'abréviation de sa Bible ne trouvait donc pas le livre. De plus, le nombre de résultats positifs n'était pas annoncé : seul l'état vide avait un message.

## Périmètre

- Extraire un filtre pur `filterBibleBooks` et une normalisation `normalizeBookSearch`.
- Utiliser les alias existants (`BOOK_ALIASES`) et les codes USFM (`USFM_TO_VFLOW`).
- Annoncer le nombre de résultats avec la clé déjà traduite `bible.bookCount`.
- Aucun nouveau réseau, aucune donnée, aucune migration, aucune nouvelle clé i18n.

## Hors-périmètre

- La recherche de versets : cet écran cherche des **livres**.
- La recherche par référence complète (`Jn 3:16`) : elle existe dans le résolveur de références, pas dans cette barre.
- Le style visuel de la liste et la navigation chapitres/versets.

## Preuves

- Unitaire : **6/6** (`tests/unit/bible-book-search.test.ts`).
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), 6 requêtes, aucune erreur console, aucun débordement.
- Suite complète : **304 fichiers / 2 572 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Chercher une référence complète depuis la même barre, avec le résolveur existant.
- Vérifier les 45 locales sur l'annonce du nombre.
- Mesurer le temps de filtrage sur les 66 livres à chaque frappe (négligeable, mais à prouver).
