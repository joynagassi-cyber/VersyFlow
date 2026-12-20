# Preuve navigateur — Page 404

Commande :

```sh
node validation/errors-audit/check.mjs --base http://127.0.0.1:12007
```

## Avant correction

Le `h1` et le lien de reprise existaient, mais `document.title` restait « VersyFlow — Mémorisation de versets bibliques ».

## Après correction

```
PASS 390px light :: Cette page n'existe pas — VersyFlow (reprise: /tabs/home)
PASS 390px dark  :: Cette page n'existe pas — VersyFlow (reprise: /tabs/home)
PASS 1440px light :: Cette page n'existe pas — VersyFlow (reprise: /tabs/home)
PASS 1440px dark  :: Cette page n'existe pas — VersyFlow (reprise: /tabs/home)
```

- **4/4** combinaisons conformes.
- Le titre contient la phrase d'erreur et la marque.
- La reprise pointe vers `/tabs/home`.
- Aucune erreur console, aucun débordement.
- Captures : `validation/errors-audit/screenshots/`.
- Résumé machine : `validation/errors-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. Les autres états d'erreur ne sont pas modifiés.
