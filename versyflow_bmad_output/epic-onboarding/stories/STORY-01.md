# Story 01 — Mettre le récit d'accueil en pause

**ID** : ONBOARDING-01
**Epic** : `epic-onboarding`
**Statut** : construite et vérifiée le 2026-12-19

## Récit

En tant que personne qui découvre l'application, je veux mettre le récit en pause et le reprendre, afin de lire à mon rythme sans perdre ma place.

## Critères d'acceptation

- Un bouton « Mettre en pause » est visible dès la première scène.
- La pause fige la scène, la légende et la barre de progression.
- Le bouton devient « Reprendre » et expose `aria-pressed="true"`.
- La reprise repart de la scène courante, pas du début.
- « Passer » saute à la fin et arrête le récit.
- Les actions d'entrée restent disponibles.
- Aucun réseau, aucune donnée, aucune migration, aucune clé i18n ajoutée aux 45 locales.
- Un test de récit et une preuve navigateur couvrent le comportement.

## Implémentation

- `src/components/onboarding/WelcomeStory.tsx` : bouton dans la barre, effet avec `SCENE_DURATIONS.slice(scene)`.
- `src/i18n/locales/fr.ts` / `en.ts` : `welcomeStory.pause` et `welcomeStory.resume`.
- `tests/design/welcome-story.test.tsx` : test pause/reprise.
- `validation/onboarding-audit/check.mjs` : 4 combinaisons.

## Résultat

- Test : **3/3**.
- Navigateur : **4/4** ; scène 0→0→1 ; pause stable, reprise avance.
- Suite complète : **304 fichiers / 2 574 tests**, 0 échec.
