# Cycle Brief — Onboarding (UX-01)

**Statut** : premier incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `src/components/onboarding/WelcomeStory.tsx` (récit d'accueil).
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/01-onboarding-complet/pages/01.1-welcome-screen.md`.
**Story** : `ONBOARDING-01 — Mettre le récit d'accueil en pause`.

## Problème

Le récit d'accueil enchaîne cinq scènes sur ~36 s (4,2 + 5,2 + 8,2 + 18 s). Le seul contrôle était « Passer », qui saute à la fin : il n'existait ni pause ni reprise. La légende est une région `aria-live="polite"` ; un lecteur d'écran peut être interrompu par la scène suivante avant d'avoir fini, et une personne qui lit lentement ne peut pas retenir le rythme.

## Périmètre

- Ajouter un bouton pause/reprendre visible dès la première scène.
- Utiliser le state `hold` déjà présent ; la reprise repart de la scène courante.
- Conserver « Passer » et les actions d'entrée disponibles.
- Aucun nouveau réseau, aucune donnée, aucune migration.
- La copie du récit reste dans `welcome-copy` (fr/en ; les 43 autres langues lisent l'anglais), donc aucune clé à ajouter aux 45 locales.

## Hors-périmètre

- La séquence elle-même, ses durées et son contenu.
- Le formulaire d'inscription et la sélection de langue.
- Le démarrage en pause sous `prefers-reduced-motion` : les animations sont déjà coupées, et le contrôle permet désormais d'arrêter le rythme.

## Preuves

- Test : **3/3** dans `tests/design/welcome-story.test.tsx` (dont pause/reprise).
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), scène 0→0→1.
- Suite complète : **304 fichiers / 2 574 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Décider si le récit doit démarrer en pause sous `prefers-reduced-motion`.
- Vérifier les actions d'entrée au clavier et à 200 % de zoom.
- Poursuivre UX-06 Paramètres ou UX-07 Cas d'erreur.
