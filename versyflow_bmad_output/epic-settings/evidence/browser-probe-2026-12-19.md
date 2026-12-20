# Preuve navigateur — Curseurs de confort

Commande :

```sh
node validation/settings-audit/check.mjs --base http://127.0.0.1:12006
```

## Avant correction

Les curseurs avaient `aria-label` mais pas `aria-valuetext` : un lecteur d'écran annonçait « 45 » ou « 0.010 », sans « ch » ni « em ».

## Après correction

```
PASS 390px light :: 45 ch | 0.010 em
PASS 390px dark  :: 45 ch | 0.010 em
PASS 1440px light :: 45 ch | 0.010 em
PASS 1440px dark  :: 45 ch | 0.010 em
```

- **4/4** combinaisons conformes.
- `aria-valuetext` est égal au texte visible pour chaque curseur.
- Aucune erreur console, aucun débordement.
- Captures : `validation/settings-audit/screenshots/`.
- Résumé machine : `validation/settings-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. Les autres réglages ne sont pas modifiés.
