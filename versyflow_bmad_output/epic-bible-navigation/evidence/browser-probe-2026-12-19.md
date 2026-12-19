# Preuve navigateur — Recherche biblique

Commande :

```sh
node validation/bible-audit/check.mjs --base http://127.0.0.1:12003
```

## Avant correction

| Requête | Livres trouvés |
|---|---|
| `Gn` | 0 |
| `Mt` | 0 |
| `Jn` | 0 |
| `JHN` | 0 |
| `genese` | 0 |
| `Jean` | 4 |

## Après correction

```
PASS 390px light :: Gn=1 (1 livre) | Mt=1 (1 livre) | Jn=1 (1 livre) | JHN=1 (1 livre) | genese=1 (1 livre) | Jean=4 (4 livres)
PASS 390px dark  :: Gn=1 (1 livre) | Mt=1 (1 livre) | Jn=1 (1 livre) | JHN=1 (1 livre) | genese=1 (1 livre) | Jean=4 (4 livres)
PASS 1440px light :: Gn=1 (1 livre) | Mt=1 (1 livre) | Jn=1 (1 livre) | JHN=1 (1 livre) | genese=1 (1 livre) | Jean=4 (4 livres)
PASS 1440px dark  :: Gn=1 (1 livre) | Mt=1 (1 livre) | Jn=1 (1 livre) | JHN=1 (1 livre) | genese=1 (1 livre) | Jean=4 (4 livres)
```

- **4/4** combinaisons conformes.
- Le compteur est annoncé pour chaque résultat positif.
- Aucune erreur console, aucun débordement.
- Captures : `validation/bible-audit/screenshots/`.
- Résumé machine : `validation/bible-audit/summary.json`.

## Limites

Chromium headless, seed démo, pas de lecteur d'écran réel. La recherche de référence complète (`Jn 3:16`) n'est pas couverte par cette barre.
