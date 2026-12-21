# Cycle BMad 02 — Continuité, visibilité, clôture

**Date** : 2026-12-19
**Statut** : construit et vérifié.
**Stories** : 02 (anciens liens), 03 (méthode visible), 04 (fin de séance).
**Périmètre** : `session.tsx`, `workspace.tsx`, `confirm.tsx`, service de
routage, tests et preuve navigateur.

## Problèmes traités

1. **Anciens liens** : un favori `/memorization/session?strategy=flashcard`
   affichait encore le rappel générique. Il redirige maintenant vers l'atelier.
2. **Méthode invisible** : l'atelier ne disait pas quelle méthode avait été
   choisie, notamment entre masquage progressif et adaptatif. Un libellé
   localisé apparaît dans l'en-tête.
3. **Fin de séance absente** : l'atelier notait sans offrir de clôture. Un
   bandeau apparaît quand tous les versets sont notés, avec un lien vers le
   confirm et l'échéance FSRS réelle.

## Décisions

- **ADR-04** : les anciens liens connus sont redirigés par une fonction pure,
  avec `replace` ; le rappel actif et les valeurs inconnues restent en session.
- **ADR-05** : la méthode voyage dans l'URL (`method`) et dans un libellé
  visible ; l'onglet de mode reste l'état d'interaction.
- **ADR-06** : la fin de séance est une confirmation, pas une navigation
  automatique ; le confirm accepte `interval` et `scheduledDays`.

## Preuves

- Navigateur : **24/24** méthodes, **6/6** anciens liens, **cartes/fin PASS**,
  **cartes/rechargement PASS**, 390/1440 × clair/sombre.
- Suite : **303 fichiers / 2 565 tests**, 0 échec.
- Typecheck : OK. Lint : 0 erreur. Build : OK.
- Détail : `stories/STORY-02.md`, `STORY-03.md`, `STORY-04.md`,
  `evidence/browser-probe-2026-12-19.md`.

## Suites

- Vérifier le rendu de l'intervalle sur une vraie session planifiée.
- Ajouter un test composant du bandeau de fin (le navigateur le couvre déjà).
- Poursuivre Verse Moments après validation humaine VM-007.
