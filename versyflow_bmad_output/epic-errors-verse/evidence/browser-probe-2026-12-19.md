# Preuve navigateur — Verset introuvable

Commande :

```sh
node validation/errors-verse-audit/check.mjs --base http://127.0.0.1:12008
```

## Avant correction

`/bible/explorer/joh/3?verse=999` affichait le chapitre sans message ; le texte `errors.verseNotFound` n'était rendu que pour un chapitre absent, sans `role="status"`.

## Après correction

```
PASS 390px light :: Verset non disponible dans cette traduction (retour: true, chapitre: true)
PASS 390px dark  :: Verset non disponible dans cette traduction (retour: true, chapitre: true)
PASS 1440px light :: Verset non disponible dans cette traduction (retour: true, chapitre: true)
PASS 1440px dark  :: Verset non disponible dans cette traduction (retour: true, chapitre: true)
```

- **4/4** combinaisons conformes.
- Le message est une région `role="status"`.
- Le chapitre Jean 3 reste visible ; le retour est présent.
- Aucune erreur console, aucun débordement.
- Captures : `validation/errors-verse-audit/screenshots/`.
- Résumé machine : `validation/errors-verse-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. Le toast auto-disparaissant et la redirection de la spec ne sont pas repris : le message inline est un choix documenté.
