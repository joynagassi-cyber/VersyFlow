# Cycle Brief — Suivi de Progression (UX-05)

**Statut** : premier incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `app/(tabs)/progress.tsx` (tableau de progression).
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/05-suivi-progression/pages/05.1-dashboard.md` (StatCard « Streak 7 jours »).
**Story** : `PROGRESS-01 — La série affiche et annonce son unité`.

## Problème

La spec affiche « Streak **7 jours** ». La quatrième tuile de l'écran réel affichait « Série **7** » : le nombre était là, l'unité manquait. Un lecteur d'écran entendait « Série 7 », sans savoir si le chiffre comptait des jours, des versets ou des sessions.

## Périmètre

- Ajouter l'unité « jours » à la seule tuile « Série ».
- Réutiliser la clé déjà traduite `progress.days` (présente dans les 45 locales).
- Conserver les quatre tuiles, la grille 4/2 colonnes et le rendu 44 px du chiffre.
- Aucun nouveau réseau, aucune donnée, aucune migration, aucune nouvelle clé i18n.

## Hors-périmètre

- Les autres tuiles : leurs libellés (« Versets », « Maîtrisés », « À réviser ») portent déjà l'unité.
- Les graphiques détaillés : ils ont déjà `ChartFrame` et une description accessible.
- La carte de série cliquable : l'écran garde son appel à l'action unique.

## Preuves

- Contrat : **2/2** dans `tests/design/demo-progress.test.ts`.
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), démo « Série 7 jours », vraies données « Série 0 jours ».
- Suite complète : **304 fichiers / 2 573 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Vérifier les autres unités des tuiles dans les 45 locales.
- Rendre la tuile « Série » cliquable vers l'écran de série, si le parcours le demande.
- Poursuivre UX-01 Onboarding, UX-06 Paramètres ou UX-07 Cas d'erreur.
