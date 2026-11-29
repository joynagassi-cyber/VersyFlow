# Traductions automatiques — travail non approuvé

## État actuel : lot intégré

**44 langues sur 45 sont structurellement complètes. Il reste 562 absences, toutes en dzongkha.** Les lots ont intégré 54 894 entrées (dont 1 281 brouillons twi et 719 brouillons dzongkha rédigés par l’assistant) dans les fichiers de locale, avec provenance explicite et sans approbation native. Les copies anglaises non justifiées n’ont pas été utilisées pour ramener le compteur à zéro.

→ **[Bilan du lot intégré, provenance, limites et reprise](ETAT-INTEGRE.md)**

Les informations ci-dessous décrivent **l’instantané historique antérieur à cette intégration**. Les 5 447 propositions initiales ne doivent pas être additionnées une deuxième fois au lot intégré. Les files se trouvent dans `remaining/` ; celle du twi est désormais vide.

## Instantané historique du 25 novembre 2026

**Ce dossier n'est pas importé par l'application. Aucun de ces brouillons n'est une approbation linguistique.**

- 1 214 textes sources distincts préparés pour 42 colonnes de langues prises en charge par le pilote.
- Instantané local : **5 447 propositions** ayant passé les contrôles mécaniques du collecteur.
- 50 117 entrées non résolues dans cet instantané ; 49 résultats identiques à la source à examiner explicitement ; 16 résultats rejetés pour variables altérées (11 anciennes variables à accolades simples, 5 variables i18next).
- L'instantané source contient 55 629 entrées : les 55 551 absences structurelles initiales **plus 78 formes plurielles cibles** supplémentaires. Il précède la réutilisation des 173 libellés contextuels. Ce n'est donc pas le compteur actuel des absences de l'application.
- Compteur runtime après réutilisation : **55 378 absences structurelles**, zéro divergence de variables. Les brouillons ne sont pas comptés comme des traductions livrées.

## Sources et provenance

[Classeur du lot](https://docs.google.com/spreadsheets/d/11EGVShtZSrrE7PvoAjFonBl1dnnjk1sJFs3WBOYEK68/edit) : Google Sheets `GOOGLETRANSLATE`, traduction automatique depuis l'anglais. Le calcul externe était encore en cours lors du prélèvement ; sa disponibilité et son achèvement ne sont pas garantis par l'application.

[Pilote](https://docs.google.com/spreadsheets/d/1AjHFSZuV-u8d-F2sWAt21dkFhoWt_prCnWq23uvqYnw/edit) : refus constatés pour le dzongkha (`dz`, également essai `dzo`) et le twi (`tw`, ramené par le service à `ak`). Pas de substitution par le tibétain ni par une autre langue. La fonction AI du classeur ne constitue pas une solution vérifiée : le service a demandé une génération manuelle dans le navigateur.

- `manifest.json` conserve les sources, clés, locales et l'ordre des lignes de l'export initial.
- `snapshot-2026-11-25/*.json` contient uniquement les propositions récupérées, toutes marquées `machine-draft`, `nativeReviewed: false`.
- `snapshot-2026-11-25/report.json` contient les comptes par langue et les SHA-256 du manifeste et de l'export XLSX collecté.
- Les 1 214 textes sont dédupliqués pour limiter les requêtes, **pas pour déclarer les contextes interchangeables**. Un même texte anglais peut avoir plusieurs sens : chaque clé doit être relue en contexte. Les familles plurielles doivent être revues ensemble, et non approuvées à partir d'une traduction automatique de la seule forme anglaise.

## Reproduire et reprendre

Aucune dépendance Python supplémentaire. L'export existant et les bundles d'un traducteur ne sont jamais écrasés.

```sh
node scripts/i18n/export-machine-drafts.cjs CHEMIN_NOUVEAU_LOT
# Importer draft.csv dans un nouveau Google Sheet en conservant les formules.
# Exporter ce classeur à une seule feuille au format XLSX après calcul.
python3 scripts/i18n/collect-machine-drafts.py \
  CHEMIN_NOUVEAU_LOT/manifest.json EXPORT.xlsx CHEMIN_NOUVEL_INSTANTANE
```

Pour reprendre **le classeur actuel**, utiliser le `manifest.json` de ce dossier, pas un manifeste régénéré depuis un code qui aurait changé : le collecteur vérifie toutes les sources et l'ordre exact des colonnes/lignes. Toujours choisir un nouveau répertoire d'instantané. Les cellules `Loading...`, vides et les erreurs du service restent non résolues ; elles n'entrent jamais dans les bundles.

Avant intégration : repartir d'un export de revue récent, éliminer les clés déjà présentes, vérifier les sources, relire les traductions, les variables, les accords et le contexte, puis enregistrer une véritable approbation nominative. `apply-reviewed-bundle.cjs` refuse volontairement les fichiers de ce dossier. Ne pas remplacer en masse `machine-draft` par `approved`.

La validation native du twi et du dzongkha reste à obtenir. La publication mondiale reste bloquée.
