# Preuve navigateur — Tuile de série

Commande :

```sh
node validation/progress-audit/check.mjs --base http://127.0.0.1:12004
```

## Avant correction

La quatrième tuile affichait « Série **7** » (démo) ou « Série **0** » (vraies données), sans unité.

## Après correction

```
PASS 390px light :: Série 7 jours (valeur: 7 jours)
PASS 390px dark  :: Série 7 jours (valeur: 7 jours)
PASS 1440px light :: Série 7 jours (valeur: 7 jours)
PASS 1440px dark  :: Série 7 jours (valeur: 7 jours)
```

- **4/4** combinaisons conformes.
- Vraies données : « Série 0 jours » ; démo : « Série 7 jours ».
- Aucune erreur console, aucun débordement.
- Captures : `validation/progress-audit/screenshots/`.
- Résumé machine : `validation/progress-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. Les autres tuiles et les graphiques détaillés ne sont pas modifiés.
