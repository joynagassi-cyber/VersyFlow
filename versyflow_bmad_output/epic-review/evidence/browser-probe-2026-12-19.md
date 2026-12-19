# Preuve navigateur — Révision FSRS

Commande :

```sh
node validation/review-audit/check.mjs --base http://127.0.0.1:12001
```

## Avant correction

La séance chargée avec le seed démo affichait :

| Visible | Nom accessible |
|---|---|
| À revoir 10 min | `À revoir` |
| Difficile 17 j | `Difficile` |
| Bon 22 j | `Bon` |
| Facile 1 mois | `Facile` |

L'intervalle était donc absent de l'arbre d'accessibilité.

## Après correction

```
PASS 390px light :: À revoir=À revoir — 10 min | Difficile=Difficile — 17 j | Bon=Bon — 22 j | Facile=Facile — 1 mois
PASS 390px dark  :: À revoir=À revoir — 10 min | Difficile=Difficile — 17 j | Bon=Bon — 22 j | Facile=Facile — 1 mois
PASS 1440px light :: À revoir=À revoir — 10 min | Difficile=Difficile — 17 j | Bon=Bon — 22 j | Facile=Facile — 1 mois
PASS 1440px dark  :: À revoir=À revoir — 10 min | Difficile=Difficile — 17 j | Bon=Bon — 22 j | Facile=Facile — 1 mois
```

- **4/4** combinaisons conformes.
- File : 5 versets dus, reprise douce détectée.
- Séance : quatre notations, aucun débordement, aucune erreur console.
- Captures : `validation/review-audit/screenshots/`.
- Résumé machine : `validation/review-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. Le compte à rebours
de révélation automatique reste visuel et fera l'objet d'une story suivante.
