# Cycle BMad — Révision FSRS (UX-04)

**Date** : 2026-12-19
**Statut** : premier cycle construit et vérifié.
**Écran prioritaire** : `app/review/session.tsx` (séance de révision), avec la file `app/review/queue.tsx` comme entrée.
**Story** : `REVIEW-01 — Chaque notation annonce son intervalle`.

## Problème observé

La séance affiche quatre options de notation avec un intervalle visible :
« À revoir 10 min », « Difficile 17 j », « Bon 22 j », « Facile 1 mois ».
Mais le nom accessible de chaque bouton ne contenait que le libellé :

- avant : `aria-label="Bon"` avec un indice visuel `aria-hidden="true"` ;
- un lecteur d'écran annonçait donc « Bon », sans l'intervalle qui permet de
  choisir.

C'est une information portée par un texte visible mais exclue de l'arbre
d'accessibilité. Le défaut a été reproduit au navigateur avant correction.

## Périmètre

- Rendre l'intervalle présent dans le nom accessible des quatre boutons.
- Conserver l'indice visuel et la mise en page 2×2 / 4 colonnes.
- Ajouter un test composant et une preuve navigateur 390/1440 × clair/sombre.
- Ne pas modifier le moteur FSRS, la file, la persistance ou les libellés.

## Hors-périmètre

- Le compte à rebours de révélation automatique reste visuel (`aria-hidden`) ;
  il est noté comme suite, pas corrigé ici.
- La refonte de la file ou du bilan n'est pas dans ce cycle.
- Aucun backend, aucune nouvelle donnée.

## Preuves

- Avant : `aria-label` = « À revoir », « Difficile », « Bon », « Facile ».
- Après : `aria-label` = « À revoir — 10 min », « Difficile — 17 j »,
  « Bon — 22 j », « Facile — 1 mois ».
- Navigateur : **4/4** combinaisons conformes, sans erreur console ni
  débordement.
- Test composant : la notation « Bon » expose un nom accessible contenant un
  intervalle.
- Détail : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Annoncer le compte à rebours de révélation automatique (timer accessible).
- Vérifier le parcours complet notation → bilan avec une session multi-cartes.
- Confirmer les libellés d'intervalle avec une session réelle, pas seulement le
  seed démo.
