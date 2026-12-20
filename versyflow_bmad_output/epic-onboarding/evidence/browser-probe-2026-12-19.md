# Preuve navigateur — Récit d'accueil

Commande :

```sh
node validation/onboarding-audit/check.mjs --base http://127.0.0.1:12005
```

## Avant correction

Aucun bouton pause/reprendre : le récit avançait de 4,2 s à 18 s par scène, avec seulement « Passer » pour sauter à la fin.

## Après correction

```
PASS 390px light :: scène 0→0→1
PASS 390px dark  :: scène 0→0→1
PASS 1440px light :: scène 0→0→1
PASS 1440px dark  :: scène 0→0→1
```

- **4/4** combinaisons conformes.
- Pause : la scène et la légende restent stables pendant 5 s.
- Reprise : la scène suivante arrive après 6 s.
- `aria-pressed` passe de `false` à `true` puis revient à `false`.
- « Passer » et les actions d'entrée sont présents.
- Aucune erreur console, aucun débordement.
- Captures : `validation/onboarding-audit/screenshots/`.
- Résumé machine : `validation/onboarding-audit/summary.json`.

## Limites

Chromium headless, seed d'onboarding vierge, pas de lecteur d'écran réel. Le démarrage en pause sous mouvement réduit reste une décision ouverte.
