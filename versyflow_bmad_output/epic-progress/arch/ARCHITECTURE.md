# Architecture — Tuile de série

## Flux

```
ProgressScreen
  → stats (réelles ou DEMO_STATS)
  → statCards : { label, value, unit? }
  → <strong>{value}<span>{unit}</span></strong>
```

## Décision PROGRESS-ADR-01 — Unité optionnelle dans la carte

Le tableau `statCards` accepte un champ `unit?: string`. Seule la carte « Série » le renseigne avec `t('progress.days', 'jours')`. Le rendu place l'unité dans un `<span className="text-base font-semibold text-text-muted">` à l'intérieur du `<strong>`.

### Alternatives écartées

- **Nouvelle clé i18n** : la parité des 45 locales échouerait. Rejeté.
- **Unité dans le libellé** (« Série (jours) ») : moins directe à la lecture et à l'oral.
- **Unité dans un texte séparé** : le lecteur d'écran pourrait la lire après un saut de bloc ; le `<strong>` garde « 7 jours » ensemble.

### Conséquences

- Aucun état, aucun appel réseau, aucune migration.
- Le test de contrat vérifie la présence de `unit` et du rendu `{value}` + `{unit && ...}`.
- La preuve navigateur vérifie le texte réel « Série 7 jours » et l'absence de débordement.

## Tests

- `tests/design/demo-progress.test.ts` : 2/2.
- `validation/progress-audit/check.mjs` : 4/4 combinaisons.
- Suite complète : 304 fichiers / 2 573 tests.
