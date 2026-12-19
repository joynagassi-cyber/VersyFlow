# Cycle BMad 01 — Fidélité de la méthode de mémorisation

**Date** : 2026-12-19
**Statut** : cycle 01 construit et vérifié le 2026-12-19 ; suites identifiées.
**Périmètre** : `app/memorization/start.tsx` → `app/memorization/session.tsx` / `app/memorization/workspace.tsx`.
**Sources** : `versyflow_bmad_output/_progress/phase-handover.md` (priorité Scénario 02), `docs/design/APPLICATION-PLAYBOOK.md` (première famille restante : `app/memorization/session.tsx`), `.agents/skills/verify-versyflow/references/features/memorization.md`, sonde Playwright du 2026-12-19.

## Problème

L'écran « Choisir une méthode » propose six méthodes réellement jouables. Mais
les six mènent au même écran `/memorization/session`, qui affiche toujours le
même geste : « Afficher le texte », puis quatre notes FSRS. Le paramètre
`strategy` est transmis dans l'URL, mais le moteur de session est créé sans
`setStrategy` et l'interface ne lit jamais la stratégie.

Conséquence : le choix de méthode est décoratif. L'utilisateur croit choisir
« Cartes » ou « Écriture », et retrouve un rappel générique. C'est une promesse
non tenue (règle K02/G04) et une perte de confiance au cœur du produit.

## Preuve navigateur (2026-12-19)

Sonde Playwright, build mock, 390 × 844, français, stockage démo isolé :

| Méthode choisie | URL obtenue | Interface obtenue |
| --- | --- | --- |
| Masquage progressif | `/memorization/session?strategy=progressive-masking...` | « Afficher le texte » + 4 notes |
| Cartes | `/memorization/session?strategy=flashcard...` | « Afficher le texte » + 4 notes |
| Écriture | `/memorization/session?strategy=recall-writing...` | « Afficher le texte » + 4 notes |

Aucune erreur console, aucun débordement. Les modes de l'atelier sont, eux,
réellement fonctionnels et atteignables par URL : `mode=reveal`, `mask`,
`cards`, `write`, `initials`. Ils notent déjà en FSRS et persistent le résultat.

## Objectif du cycle

Chaque méthode proposée doit ouvrir la surface qui l'exécute réellement, avec
une action principale cohérente et une notation FSRS. Aucune méthode ne doit
être silencieusement ignorée.

## Critères de réussite

- 6/6 méthodes mènent à une surface dont l'interaction principale correspond à
  la méthode.
- Seul « Rappel actif » ouvre la session planifiée générique ; les autres
  ouvrent l'atelier dans le mode correspondant.
- La preuve navigateur couvre 6 méthodes × 390/1440 px × clair/sombre, sans
  erreur console et sans débordement horizontal.
- Les tests de routage couvrent les six méthodes et les plages de versets.
- La copie des méthodes décrit ce que la surface fait réellement.

## Périmètre

- Table de routage méthode → surface, dans la couche service.
- `start.tsx` utilise cette table au lieu de coder `/memorization/session`.
- Conservation de `bookId`, `chapter`, `verses`, `translationId`.
- Correction de la description du masquage progressif pour refléter les paliers
  réels de l'atelier.
- Tests unitaires de la table + mise à jour du test d'écran existant.
- Preuve navigateur des six méthodes.

## Hors périmètre

- Nouvel algorithme FSRS, nouveau modèle de données, backend.
- Refonte visuelle de l'atelier ou de la session.
- Écran de confirmation après une séance dans l'atelier (story suivante).
- Vérification sur appareils natifs, lecteurs d'écran, 45 langues.
- Verse Moments, bloqué par la validation humaine VM-007.

## Décisions

- **ADR-01** : la table méthode → surface est la source unique de vérité ; le
  choix de méthode ne code aucune route en dur.
- **ADR-02** : l'atelier est la surface des stratégies (masquage, révélation,
  cartes, écriture) ; la session planifiée est la surface du rappel actif.
- **ADR-03** : une méthode affichée doit avoir une exécution réelle ; sinon elle
  n'est pas proposée. La copie décrit le geste réel, pas une intention.

## Risques et parades

| Risque | Parade |
| --- | --- |
| Changement de coquille entre le choix et l'atelier | Conserver la référence, la traduction et le retour ; l'onglet de mode actif rend la méthode visible. |
| Deux méthodes de masquage semblent identiques | Le mode adaptatif conserve le panneau « Mots à risque » ; la copie distingue les deux gestes. |
| Anciens liens `/memorization/session?strategy=flashcard` | Story suivante : redirection de la session vers la surface mappée. La story 01 corrige le parcours neuf. |
| L'atelier n'a pas l'écran de confirmation de la session | Story suivante : fin de séance et retour au suivi ; la notation FSRS est déjà persistée. |

## Prochaine étape

Construire la **story 01** (`stories/STORY-01.md`), puis rejouer la matrice
navigateur. Les stories suivantes traiteront la visibilité de la méthode dans
l'atelier, la redirection des anciens liens et la fin de séance.


## Résultat du cycle 01 (2026-12-19)

Le choix de méthode est désormais fidèle : les six méthodes ouvrent la surface
qui les exécute. La session planifiée reste le rappel actif ; l'atelier prend
les modes masquage, révélation, cartes et écriture.

- Typecheck : OK. Lint : 0 erreur. Suite : **303 fichiers / 2 561 tests**.
- Build : OK. Preuve navigateur : **24/24** combinaisons, cartes/rechargement
  PASS.
- Détail : `stories/STORY-01.md` et `evidence/browser-probe-2026-12-19.md`.

Suites recommandées : redirection des anciens liens de session, nom de la
méthode dans l'en-tête de l'atelier, fin de séance dans l'atelier.
