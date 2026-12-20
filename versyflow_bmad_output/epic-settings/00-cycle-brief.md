# Cycle Brief — Paramètres (UX-06)

**Statut** : premier incrément construit et vérifié.
**Date** : 2026-12-19.
**Écran** : `app/settings/appearance.tsx` (Réglages → Apparence → Texte).
**Spec** : `versyflow_bmad_output/C-UX-Scenarios/06-parametres/pages/06.1-settings.md` (hub Réglages et ses réglages de confort).
**Story** : `SETTINGS-01 — Les curseurs de confort annoncent leur valeur`.

## Problème

Les deux curseurs de l'onglet Texte affichent une valeur avec unité (« 45 ch », « 0.010 em »). Le `<input type="range">` n'avait que `aria-label` : un lecteur d'écran annonçait « 45 » ou « 0.010 » sans l'unité, et sans le texte visible à côté du libellé.

## Périmètre

- Ajouter `aria-valuetext={display}` au curseur partagé `SliderRow`.
- La valeur annoncée est exactement la valeur visible.
- Conserver le libellé, la valeur visible, les bornes et le pas.
- Aucun nouveau réseau, aucune donnée, aucune migration, aucune nouvelle clé i18n.

## Hors-périmètre

- Les autres réglages (thème, accent, fond, icône, verre).
- Les interrupteurs et les sélecteurs, déjà couverts par `ui/Switch` et leurs groupes.
- Le hub Réglages lui-même.

## Preuves

- Test : **14/14** dans `tests/design/settings-playbook.test.tsx` (dont le nouveau contrat).
- Navigateur : **4/4** combinaisons (390/1440 × clair/sombre), valeurs « 45 ch | 0.010 em ».
- Suite complète : **304 fichiers / 2 575 tests**, 0 échec.
- Détails : `stories/STORY-01.md`, `evidence/browser-probe-2026-12-19.md`.

## Suite

- Vérifier les autres curseurs et champs numériques des réglages.
- Passer au hub Réglages (recherche, sections, zone de danger) si nécessaire.
- Poursuivre UX-07 Cas d'erreur.
