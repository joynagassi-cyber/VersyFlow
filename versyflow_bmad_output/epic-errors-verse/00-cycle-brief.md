# Cycle Brief — Verset introuvable (UX-07 Page 04)

**Statut** : incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `src/components/bible/ContinuousBibleReader.tsx`.
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/07-cas-erreur/07-cas-erreur.md` (Page 04 — Verse Not Found).
**Story** : `ERROR-02 — Le verset introuvable est annoncé`.

## Problème

Une URL valide avec un verset absent (`/bible/explorer/joh/3?verse=999`) affichait le chapitre sans aucun message. Le texte `errors.verseNotFound` n'était rendu que pour un **chapitre** introuvable, dans un `<p>` sans `role="status"` : rien n'était annoncé au lecteur d'écran.

## Périmètre

- Calculer `initialVerseMissing` à partir du chapitre chargé et du `?verse=`.
- Afficher « Verset non disponible dans cette traduction » dans une région `role="status" aria-live="polite"`.
- Ajouter la même annonce au message de chapitre introuvable.
- Conserver le chapitre visible et le bouton retour.
- Aucun nouveau réseau, aucune donnée, aucune migration, aucune nouvelle clé i18n.

## Hors-périmètre

- Le toast auto-disparaissant de la spec : le message reste inline et lisible.
- La redirection automatique : le chapitre reste consultable ; le retour est explicite.
- Les autres états d'erreur (hors ligne, FSRS, corruption).

## Preuves

- Test : **1/1** dans `tests/design/verse-not-found.test.ts`.
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), message + chapitre Jean 3 + retour.
- Suite complète : **306 fichiers / 2 577 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.
