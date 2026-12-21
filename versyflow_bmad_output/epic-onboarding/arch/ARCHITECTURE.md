# Architecture — Récit d'accueil

## Flux

```
WelcomeStory
  → scene, hold, demoStage
  → useEffect : SCENE_DURATIONS.slice(scene) → setTimeout(scene + index + 1)
  → bouton pause/reprendre : setHold(!hold)
  → barre de progression : animationPlayState = hold ? paused : running
```

## Décision ONBOARDING-ADR-01 — Pause sur le state `hold`

Le state `hold` existait déjà pour `pickMode` et `skip`. Le bouton de la barre le bascule. L'effet des scènes utilise `SCENE_DURATIONS.slice(scene)` et dépend de `scene` : une reprise replanifie les durées restantes depuis la scène courante, au lieu de rejouer la séquence depuis zéro.

### Alternatives écartées

- **Nouveau state `paused`** : dupliquerait `hold` et créerait deux sources de vérité.
- **Rejouer depuis zéro** : la personne perdrait sa place.
- **Démarrage en pause sous mouvement réduit** : les animations sont déjà coupées ; le contrôle suffit pour ce premier incrément, et le comportement reste à décider.

### Conséquences

- `pickMode` et `skip` continuent de mettre `hold` à vrai ; le bouton affiche alors « Reprendre ».
- La barre de progression se fige pendant la pause.
- Les tests existants du récit passent ; un test de pause/reprise est ajouté.
- Aucun état persisté, aucun appel réseau, aucune migration.

## Tests

- `tests/design/welcome-story.test.tsx` : 3/3.
- `tests/unit/i18n/welcome-copy.test.ts` : 5/5.
- `validation/onboarding-audit/check.mjs` : 4/4 combinaisons.
- Suite complète : 304 fichiers / 2 574 tests.
