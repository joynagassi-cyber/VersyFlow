# Audit — sauvegarde/restauration et chargement Famille

## Résultat de cette passe

La revue ne clôt pas tous les états des 92 fichiers. Elle corrige des défauts de données et d’honnêteté fonctionnelle sur Sauvegarde et le chargement partagé Famille, puis les exerce avec fichiers, téléchargements et promesses contrôlées.

## Sauvegarde : défauts trouvés et corrections

### Import sans contrat de fichier

Avant : tout objet contenant un tableau `records` était accepté, même sans provenance/version. Une ligne munie de `bookId` et `translationId` pouvait être écrite sans validation de sa référence, de son texte ou de son état FSRS. Les lignes invalides étaient parfois ignorées avec un message de réussite. Une forme sans tableau pouvait devenir « 0 importé ».

Maintenant, `src/services/backup-service.ts` :

- accepte l’enveloppe `app: versyflow, version: 1, records: [...]` et les anciennes listes brutes ;
- refuse les formats étrangers, versions inconnues et documents mal formés ;
- limite le fichier à 10 MiB et la liste à 10 000 entrées, avec contrôle du compte avant la validation détaillée ;
- valide toutes les lignes **avant la première écriture** : types, bornes numériques finies, livre/chapitre reconnu, ordre d’un intervalle, état FSRS, texte et métadonnées attendues ;
- retire les champs inconnus et les identifiants de propriétaire/profil importés ;
- n’essaie pas de vérifier que le texte correspond mot pour mot à un corpus Bible distant. Les numéros de versets ont des bornes structurelles : la présence exacte d’un verset dans chaque traduction n’est pas certifiée par ce parseur.

### Écrasement de progression et écritures partielles

L’ancien import envoyait chaque ligne à `upsert`, ce qui pouvait remplacer une progression existante.

Le nouvel import est **additif** : après relecture des passages actuels, il ignore les tuples déjà présents et les doublons internes au fichier. Les passages existants de ce compte ne sont pas remplacés par ceux du fichier dans ce parcours séquentiel.

Une confirmation présente le nombre de lignes validées et la politique de conservation avant toute écriture. Annuler ne modifie rien. Lecture de fichier, export et import sont verrouillés contre les doubles lancements locaux.

**Ce n’est pas une transaction de base de données.** Si le stockage échoue après plusieurs écritures, le message annonce le nombre ajouté et ignoré, et que l’opération s’est interrompue. Sélectionner le même fichier permet de reprendre en ignorant les lignes déjà ajoutées. Aucune suppression/compensation risquée n’est tentée. Les modifications simultanées dans plusieurs onglets restent à exercer et ne bénéficient pas ici d’un verrou transactionnel inter-onglets.

Le compte attendu est vérifié avant les opérations et **après la résolution asynchrone de l’identité dans le service**, avant de lire/écrire le dépôt. Une bascule vers un autre compte ne doit pas détourner l’import vers ce nouvel utilisateur. Les méthodes habituelles du service restent compatibles lorsque cet argument optionnel n’est pas fourni.

### Faux contrôles et portée trompeuse

Les interrupteurs « sauvegarde automatique » et « sync cloud » modifiaient uniquement un état React, sans fonctionnalité derrière. Ils ont été supprimés, non remplacés par des interrupteurs factices grisés. Une explication indique que ces fonctions ne sont pas disponibles, même après connexion.

L’écran dit maintenant précisément ce qu’il exporte : **les passages mémorisés du compte et leur progression**, pas une sauvegarde intégrale de l’application. Les notes, réglages et journaux détaillés de révision ne sont pas inclus. Les actions sont désactivées et expliquées sans compte local.

Les statuts utilisent `role=status` ou `role=alert`. Les nouvelles explications sont disponibles en FR/EN/AR ; les autres langues peuvent utiliser le repli anglais, comme indiqué dans l’audit des ressources.

## Famille : un seul chargement partagé

La page Membres dupliquait le chargement de `useFamilyRoom`. Le réessai créait notamment une nouvelle requête dont le nettoyage n’était pas rattaché à l’effet de la page. Elle utilise maintenant le même hook que les autres écrans familiaux.

Corrections de `useFamilyRoom` :

- liste et erreur associées au compte/famille qui les ont produites ;
- aucune donnée de l’ancienne famille rendue dans la nouvelle en attendant son chargement ;
- réponse tardive abandonnée après changement de contexte ou démontage ;
- chargement remis au repos lorsque la famille disparaît ;
- exception synchrone du service aussi interceptée ;
- erreur localisée plutôt que détail technique ;
- membre sans profil rendu comme « Membre sans nom », pas comme un identifiant de compte ;
- le premier membre de la liste n’est plus arbitrairement utilisé pour désigner « moi » : le nom personnel vient du profil actif appartenant au compte.

Sur Membres : attente, panne avec réessai, liste vide et liste remplie restent distinctes. L’absence de session mène à une explication et une connexion ; l’absence de famille à un état dédié. Aucune invitation réseau réelle n’est certifiée par ce changement.

## Preuves exécutées

### Navigateur — sauvegardes, trois configurations

Script : `scripts/design/audit-backup.cjs`.
Résultats et captures : `validation/backup-states/`.

FR 390 clair, EN 1440 sombre, AR 320 sombre/RTL, avec connexion **locale fictive** et contextes jetables :

1. téléchargement d’un JSON et contrôle de l’enveloppe ;
2. si le compte est vide, premier import d’une fixture via l’interface ;
3. fichier étranger rejeté avec alerte, sans confirmation ni écriture ;
4. fichier valide ouvert en confirmation, puis annulé → export inchangé ;
5. fichier mélangeant un passage existant modifié, un nouveau passage et son doublon → un seul ajout ; texte et compteur de révision existants conservés ;
6. réimport du même fichier → aucun ajout supplémentaire ;
7. aucune exception JS et aucun débordement documentaire détectés.

Les JSON téléchargés servent à comparer les données puis disparaissent avec le contexte Playwright ; seul le bilan est conservé. Les fixtures ne sont pas des données utilisateur réelles.

### Hooks/services — douze tests nouveaux

- 6 tests de parseur/import : provenance/version, validation complète, limites, conservation des champs utiles, retrait des propriétaires, doublons, panne partielle et reprise, panne de lecture et changement de compte ;
- 2 tests du service : compte changé après résolution d’identité → aucune lecture/écriture dans son dépôt ; compte attendu → lecture normale ;
- 4 tests du hook Famille : panne/reprise distincte du vide, absence de profil sans fuite d’identifiant, changement de famille avec réponses inversées, disparition de famille et exception synchrone.

### Contrôles transversaux

- 12 rendus initiaux : Sauvegarde, Accueil Famille, Membres et membre absent, chacun en FR390/EN1440/AR320 ; aucune exception, clé brute surveillée ou sortie horizontale détectée. Résultats : `validation/backup-family-routes/`.
- Campagne complète : **117 fichiers / 788 tests réussis**, 116,26 s. Le test statique exigeant encore un interrupteur dans Sauvegarde a été corrigé : il vérifie les vrais interrupteurs existants et interdit explicitement le retour des faux contrôles de cloud/automatisation.
- TypeScript réussi. Lint ciblé : aucune erreur ; six avertissements préexistants du service local (hors nouvelles branches) restent signalés, pas présentés comme un lint sans avertissement.
- Build mock réussi. Géométries des squelettes Sauvegarde/Membres reprises aux quatre largeurs et testées après mise à jour.
- Audit heuristique global : 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE ; aucun FAIL.

## Limites et prochaines campagnes

Cette passe ne certifie pas la synchronisation distante, les notifications natives, les invitations Famille réelles, la restauration d’une application entière, les écritures concurrentes de plusieurs onglets, les 45 langues en rendu ni l’accessibilité sur appareil physique. Les tests de panne Famille et d’import partiel sont des tests de hook/service contrôlés, pas une campagne réseau sur téléphone.

Le registre par fichier est mis à jour dans `REGISTRE-92-ECRANS.md`. La dette linguistique reste visible dans `AUDIT-RESSOURCES-LANGUES.md` ; les nouvelles clés ne sont pas assimilées à une traduction complète de toutes les pages.
