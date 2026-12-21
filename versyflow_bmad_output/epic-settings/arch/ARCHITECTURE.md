# Architecture — Curseurs de confort

## Flux

```
AppearanceScreen
  → SliderRow({ label, value, display, min, max, step, onChange })
  → <input type="range" aria-label={label} aria-valuetext={display} />
```

## Décision SETTINGS-ADR-01 — `aria-valuetext` sur le curseur partagé

`display` est déjà la chaîne visible formatée avec son unité. Le curseur l'expose via `aria-valuetext`. Une seule modification couvre tous les curseurs qui utilisent `SliderRow`.

### Alternatives écartées

- **Dupliquer le formatage dans un `aria-label`** : le nom du réglage et sa valeur seraient mélangés.
- **Ajouter un texte caché séparé** : le lecteur d'écran pourrait lire deux valeurs.
- **Modifier les bornes** : inutile ; la valeur numérique reste correcte.

### Conséquences

- Aucun état, aucun réseau, aucune migration.
- Le test vérifie que chaque curseur annonce exactement la valeur visible.
- La preuve navigateur vérifie les deux curseurs à 390 et 1440 px.

## Tests

- `tests/design/settings-playbook.test.tsx` : 14/14.
- `validation/settings-audit/check.mjs` : 4/4 combinaisons.
- Suite complète : 304 fichiers / 2 575 tests.
