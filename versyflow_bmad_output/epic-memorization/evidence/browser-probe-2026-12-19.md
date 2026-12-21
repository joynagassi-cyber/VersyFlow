# Preuve navigateur — état initial du choix de méthode

**Date** : 2026-12-19
**Build** : `npm run build` (mock), `npm run preview -- --port 12000`
**Navigateur** : Chromium headless (Playwright 1.65), 390 × 844, `reducedMotion: reduce`
**Stockage** : mode démo isolé (`versyflow:mock-scope:v1:`), compte
`usr_demo0000000000000000000000000`, langue FR, traduction LSG.

## Sonde 1 — choix de méthode

URL : `/memorization/start?bookId=mar&chapter=7&verse=1`

- `h1` : « Choisir une méthode »
- Six méthodes visibles : Masquage progressif, Révélation par blocs, Rappel
  actif, Cartes, Écriture, Masquage adaptatif.
- Aperçu réel : Marc 7:1.
- Bouton « Commencer » actif.

## Sonde 2 — trois méthodes, trois fois le même écran

| Méthode | URL après « Commencer » | `h1` | Texte principal |
| --- | --- | --- | --- |
| Masquage progressif | `/memorization/session?strategy=progressive-masking&bookId=mar&chapter=7&verseStart=1&verseEnd=1` | Mémorisation | « Prenez un moment pour retrouver le passage de mémoire… Afficher le texte… À revoir / Difficile / Bon / Facile » |
| Cartes | `/memorization/session?strategy=flashcard&bookId=mar&chapter=7&verseStart=1&verseEnd=1` | Mémorisation | Identique |
| Écriture | `/memorization/session?strategy=recall-writing&bookId=mar&chapter=7&verseStart=1&verseEnd=1` | Mémorisation | Identique |

**Constat** : la stratégie change dans l'URL, pas dans l'interface. Le moteur de
session est créé sans `setStrategy`. Le choix de méthode est décoratif.

## Sonde 3 — l'atelier implémente réellement les modes

URL de base : `/memorization/workspace?bookId=mar&chapter=7&verses=1&translationId=lsg&mode=…`

| Mode | `h1` | Interaction visible | Débordement | Erreurs |
| --- | --- | --- | --- | --- |
| `reveal` | Marc 7:1 | « Révéler », niveaux Mot par mot / Par groupe / Verset entier | 0 px | 0 |
| `mask` | Marc 7:1 | « 4 MOTS MASQUÉS », cases à remplir, « Vérifier » | 0 px | 0 |
| `cards` | Marc 7:1 | Carte recto/verso, quatre notes FSRS | 0 px | 0 |
| `write` | Rappel par écriture | Zone d'écriture, « Vérifier », référence de mémoire | 0 px | 0 |
| `initials` | Rappel par initiales | Charpente du verset, « Afficher le texte » | 0 px | 0 |

**Constat** : les surfaces existent, sont fonctionnelles et notent déjà en FSRS.
Le défaut est uniquement le routage depuis le choix de méthode.

## Captures

- `/tmp/bmad-probe/01-start-mobile.png`
- `/tmp/bmad-probe/02-masquage-progressif-mobile.png`
- `/tmp/bmad-probe/02-cartes-mobile.png`
- `/tmp/bmad-probe/02-ecriture-mobile.png`
- `/tmp/bmad-probe/workspace-reveal.png`
- `/tmp/bmad-probe/workspace-mask.png`
- `/tmp/bmad-probe/workspace-cards.png`
- `/tmp/bmad-probe/workspace-write.png`
- `/tmp/bmad-probe/workspace-initials.png`

Les captures seront recopiées dans `validation/memorization-methods/` après la
construction de la story.

## Limites

- Chromium headless, mock local, 390 × 844 pour la sonde de choix ; la matrice
  finale couvrira 390/1440 et clair/sombre.
- Pas d'appareil natif, pas de lecteur d'écran, pas de zoom 200 %.
- La sonde prouve le routage et le rendu, pas la qualité pédagogique de chaque
  méthode.


## Résultat après construction (2026-12-19)

Commande :

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 12001
node validation/memorization-methods/check.mjs --base http://127.0.0.1:12001
```

Résultat : **24/24 PASS** (six méthodes × 390/1440 × clair/sombre), plus
« cartes/rechargement : PASS ».

| Méthode | URL cible vérifiée |
| --- | --- |
| Masquage progressif | `/memorization/workspace?...&mode=mask` |
| Révélation par blocs | `/memorization/workspace?...&mode=reveal` |
| Rappel actif | `/memorization/session?strategy=active-recall...` |
| Cartes | `/memorization/workspace?...&mode=cards` |
| Écriture | `/memorization/workspace?...&mode=write` |
| Masquage adaptatif | `/memorization/workspace?...&mode=mask` |

Contrôles par combinaison : URL, `mode`/`strategy`, `bookId`, `chapter`,
`verses`/`verseStart`, `translationId`, onglet de mode actif, action principale,
zéro `pageerror`, zéro erreur console, zéro débordement.

- Typecheck : OK. Lint : 0 erreur. Suite complète : **303 fichiers / 2 561
  tests**, 0 échec. Build : OK.
- Captures représentatives : `validation/memorization-methods/screenshots/`
  (390 clair et 1440 sombre pour chaque méthode).
- Résumé machine : `validation/memorization-methods/summary.json`.

Limites : Chromium headless, données démo, pas d'appareil natif ni de lecteur
d'écran ; la preuve porte sur le routage et le rendu, pas sur la qualité
pédagogique de chaque méthode.


## Lot 2 — anciens liens, méthode visible, fin de séance (2026-12-19)

Commande : `node validation/memorization-methods/check.mjs --base http://127.0.0.1:12001`

Résultat :

- **24/24** méthodes (390/1440 × clair/sombre), avec `method` et libellé
  `data-method-label` vérifiés.
- **6/6** anciens liens : les cinq méthodes non actives redirigent vers
  l'atelier, `active-recall` reste en session.
- **cartes/fin PASS** : après notation, le bandeau « Passage terminé ! »
  apparaît ; « Continuer » ouvre le confirm avec « Prochaine révision » et un
  intervalle réel.
- **cartes/rechargement PASS** : la notation survit au rechargement.
- Suite complète : **303 fichiers / 2 565 tests**, 0 échec.
- Typecheck : OK. Lint : 0 erreur (828 avertissements préexistants). Build : OK.

Le résumé machine `validation/memorization-methods/summary.json` contient
désormais `oldLinks`, `cardsCompletion` et `cardsReload`. Les 12 captures
représentatives sont dans `validation/memorization-methods/screenshots/`.

Limites : Chromium headless, données démo, pas de natif ni de lecteur d'écran.
