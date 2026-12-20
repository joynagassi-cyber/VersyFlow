# Cycle Brief — Cas d'erreur (UX-07)

**Statut** : premier incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `app/+not-found.tsx` (route attrape-tout 404).
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/07-cas-erreur/07-cas-erreur.md` (Page 04 Verse Not Found et reprise).
**Story** : `ERROR-01 — La page 404 annonce son titre`.

## Problème

La page 404 avait déjà un `h1` (« Cette page n'existe pas ») et une reprise « Retour à l'accueil ». Mais le titre du document restait celui de l'application : « VersyFlow — Mémorisation de versets bibliques ». Un lecteur d'écran ou un utilisateur à plusieurs onglets ne pouvait pas identifier la page d'erreur par son titre.

## Périmètre

- Poser `document.title` à « Cette page n'existe pas — VersyFlow ».
- Restaurer le titre précédent au démontage.
- Réutiliser la clé existante `notFound.title`.
- Aucun changement visuel, aucune donnée, aucun réseau, aucune migration.

## Hors-périmètre

- Les autres états d'erreur (hors ligne, repli FSRS, corruption, verset introuvable).
- La navigation et la reprise, déjà présentes.
- Le contenu de la page 404.

## Preuves

- Test : **1/1** dans `tests/design/not-found-title.test.tsx`.
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), titre exact et reprise `/tabs/home`.
- Suite complète : **305 fichiers / 2 576 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Traiter l'état « verset introuvable » de la spec Page 04.
- Vérifier les autres états d'erreur (hors ligne, corruption, FSRS).
- Clore le cycle UX-07 après revue humaine.
