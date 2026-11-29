# Dzongkha — brouillons de libellés rédigés par l’assistant

## Statut

**719 entrées intégrées, 645 textes sources distincts. Aucune relecture native, aucune approbation linguistique.** Les textes préexistants n’ont pas été écrasés. Les doublons de source concernent plusieurs clés d’interface ; ils ne sont pas des traductions différentes.

Ce lot couvre des libellés et actions, pas les citations bibliques ni les explications longues du fonctionnement. La terminologie chrétienne, les nuances et la fluidité dzongkha doivent être revues par des locuteurs. Le fait de contenir des caractères du bloc tibétain ne prouve pas que le texte est du dzongkha correct ; le test de caractères est seulement un garde-fou contre des copies anglaises. Aucun texte n’a été importé depuis un corpus tiers, et aucun modèle externe n’a produit ces propositions.

## Fichiers et traçabilité

- `source-inventory.json` : inventaire ordonné des 1 196 sources distinctes de la file initiale (1 281 clés), avant ce lot.
- `labels.tsv` : index zéro-based dans cet inventaire, tabulation, proposition dzongkha. Les index servent seulement à retrouver une source exacte, pas à attribuer des réponses d’un service externe par position.
- `dz.json` : bundle d’import autonome avec source anglaise et clé exactes pour chaque entrée ; `nativeReviewed: false` et `review: assistant-authored`.
- `../integrations/assistant-dzongkha-labels-2026-11-25.json` : valeurs effectivement acceptées, statut par entrée et empreintes SHA-256.

Simulation reproductible, sans écriture :

```sh
node scripts/i18n/apply-machine-drafts.cjs \
  docs/i18n/machine-drafts/assistant-dzongkha-2026-11-25 \
  /tmp/nouvelle-provenance-dz.json
```

Sur le dictionnaire déjà enrichi, les 719 clés sont ignorées car elles existent : les traductions actuelles sont prioritaires. Ne jamais écraser une provenance existante pour rejouer un import.

## Vérifications effectuées

- Import strict : 719 acceptées, zéro rejet, aucun écrasement.
- Audit runtime : 562 absences restantes, toutes en dzongkha ; zéro divergence de variables.
- Suite i18n existante : 16 fichiers, 228 tests réussis ; trois nouveaux tests de provenance dzongkha réussis séparément.
- TypeScript application, build production et build mock réussis ; avertissement Vite de gros chunks conservé.
- Navigateur : 16/16 cas twi/dzongkha × clair/sombre × 320/1280 px × accueil/lecteur. Résultats : `docs/design/validation/twi-dzongkha-drafts/results.json`. Cela ne valide ni tous les écrans, ni les glyphes un par un, ni la justesse des formulations.
- Barrière de publication mondiale toujours bloquée : aucune approbation native.

Le moteur d’import est désormais testé dans un répertoire temporaire avec ressources synthétiques, sans dépendre de clés encore absentes dans une vraie langue. Les contrôles de rejet de copie anglaise, de variables altérées et de pluriels non validés restent inchangés.
