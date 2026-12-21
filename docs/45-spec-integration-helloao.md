# 45 — Spécification : intégration de bible.helloao.org dans VersyFlow

Destinataire : un agent de codage qui devra implémenter cette intégration.
Date : 19 décembre 2026. Statut : **spécification, aucun code écrit.**
Références : `docs/44-plan-helloao-r2.md` (plan et correspondance des 57 traductions), `docs/43-evaluation-youversion.md` (comparaison avec YouVersion), `AGENTS.md`, `docs/09-architecture.md`, `docs/DECISIONS.md` (D1, D2).

---

## 1. Objectif produit

VersyFlow est une application gratuite, sans publicité. Elle a pour but de permettre à chaque chrétien d'ancrer la Bible dans son cœur, au quotidien (lecture, mémorisation, rappel).

L'intégration doit donner accès à davantage de traductions et à des données annexes (références croisées, commentaires) sans serveur propre.

## 2. Décisions déjà prises (ne pas les remettre en cause)

1. **Source principale : l'API JSON de bible.helloao.org (AO Lab)**, lue directement depuis le navigateur. Pas de clé, pas de serveur applicatif.
2. **Pas de backend.** L'application reste 100 % frontend (`AGENTS.md`, `DECISIONS.md` D1). Aucun identifiant ne doit être embarqué ni versionné.
3. **YouVersion n'est pas intégré** (`docs/43`, §12) : clé exposée côté client, cache interdisant la conservation, couverture non vérifiée.
4. **Pas d'hébergement R2 obligatoire.** R2 n'est envisagé que pour les « surplus » (voir §6) et, si la licence le permet, une copie de secours.
5. **Licences** : helloao expose la licence de chaque traduction ; il ne l'applique pas à notre place. Usage gratuit et sans publicité ne suffit pas à dire « non commercial » : lire `licenseUrl` pour chaque traduction (`docs/44`, §10).

## 3. Périmètre fonctionnel

L'agent doit implémenter :

- **Lecture de texte** : chargement d'un chapitre d'une traduction helloao (`GET /api/{translation}/{book}/{chapter}.json`, ou `.simple.json` pour le texte seul).
- **Liste des traductions** : `GET /api/available_translations.json`, filtrée par langue (code ISO 639-3 de la traduction) et par statut de licence.
- **Données annexes** (phase 2, pas bloquant pour la phase 1) : références croisées (`/api/d/{dataset}/{book}/{chapter}.json`, jeu `cross_references`), commentaires (`/api/c/{commentary}/{book}/{chapter}.json`).
- **Attribution** : afficher le nom de la traduction, sa licence et l'attribution demandée, sur chaque écran qui montre un texte.

Hors périmètre : téléchargement en masse (`api.zip`, `bible.db`), hébergement R2, comptes utilisateurs, synchronisation.

## 4. Contraintes techniques

- **Endpoints** (base `https://bible.helloao.org`) : `api/available_translations.json`, `api/{translation}/books.json`, `api/{translation}/{book}/{chapter}.json`, `api/available_commentaries.json`, `api/available_datasets.json`. Aucun en-tête requis. Les réponses sont en JSON.
- **CORS** : à confirmer sur une réponse réelle depuis le navigateur (la documentation publique indique un accès navigateur). Si CORS échoue, arrêter et signaler : ne pas contourner par un proxy sans décision d'architecture.
- **Erreurs** : un 404 signifie qu'un identifiant de livre, de chapitre ou de traduction est invalide. Toute erreur réseau doit afficher un état d'erreur avec action de reprise (règle `AGENTS.md`, « États »).
- **Cache** : mise en cache locale uniquement pour les traductions dont la licence l'autorise (voir §5). Ne jamais mettre en cache une réponse d'erreur.
- **Ports** : les données helloao doivent passer par une interface (`src/infrastructure/repository/ports.ts` ou un port Bible dédié), pour pouvoir basculer vers une autre source ou vers des fichiers locaux sans toucher aux écrans.
- **Compatibilité** : les 57 traductions locales restent utilisables. Le service actuel (`src/services/bible-text-service.ts`, `bible-service.ts`) ne doit pas être cassé.

## 5. Règles de licence (obligatoires)

Pour chaque traduction affichée ou mise en cache :

1. Lire `license` dans `available_translations.json` : `commercialUse`, `derivatives`, `publicDomain`, `attribution`, `copyleft`.
2. Si `license` est absent ou `null` : traiter comme non autorisé tant que `licenseUrl` n'a pas été lu et validé.
3. Si `copyleft` est vrai (par exemple Tyndale, CC BY-SA) : les dérivés doivent rester sous la même licence. Décision à valider.
4. Si `attribution` est exigée : afficher l'attribution sur l'écran de lecture.
5. Les traductions `commercialUse` = `not-allowed` ne sont **pas** exclues par principe : elles restent à valider une par une (`docs/44`, §10). En attendant, elles ne doivent pas être mises en cache hors ligne ni copiées dans le dépôt.

Les décisions sur le périmètre juridique appartiennent à l'utilisateur, pas à l'agent.

## 6. Surplus local (ce que helloao n'a pas)

- `schlatter1951` : absente de helloao. À conserver.
- `st-hone` (sotho) : absente de helloao. À conserver.
- Les 11 traductions « à confirmer » (`docs/44`, §3) : à conserver jusqu'à comparaison du contenu.
- Les 44 traductions « probables » : **ne pas supprimer** avant comparaison du contenu. Attention à `lsg` : la version locale a été modifiée par `scripts/bible/repair-lsg-text.mjs` et peut différer de `fra_lsg`.

## 7. Tests attendus

- Test unitaire : le client helloao parse une réponse de chapitre (fixture JSON réduite) et renvoie les versets dans l'ordre.
- Test unitaire : le filtre de licence exclut une traduction dont `license` est absent, et affiche l'attribution quand elle est exigée.
- Test unitaire : une réponse 404 ou réseau produit un état d'erreur, pas une exception non gérée.
- Test de non-régression : les tests existants sur les 57 traductions locales passent toujours.
- Test d'architecture : aucun appel à un hôte autre que `bible.helloao.org` ni aucun identifiant codé en dur (y compris dans `tests/design/no-cloud-backend.test.ts`, qui interdit les noms de services retirés).

## 8. Commandes de build et de vérification (sans serveur)

Ces commandes ne demandent aucun identifiant ni service externe. Le dépôt est testé en installation sans scripts natifs.

| Étape                 | Commande                                       | Remarque                                                                                                        |
| --------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Installer             | `npm ci --ignore-scripts`                      | `npm ci` seul échoue sur `better-sqlite3` dans le sandbox.                                                      |
| Types                 | `npm run typecheck`                            | Vérifié : sortie 0 sur la base de départ.                                                                       |
| Tests                 | `npx vitest run` ou `npm test`                 | Vérifié : 297 fichiers de test passent sur la base de départ.                                                   |
| Lint                  | `npm run lint`                                 | Peut être lent : `--max-old-space-size=4096` est déjà dans le script.                                           |
| Audits                | `npm run plan:audit`, `npm run playbook:audit` | Règles UI et plan.                                                                                              |
| Build web             | `npm run build`                                | Appelle `copy-bible-bundled.mjs`, `split-lsg.mjs --check`, `tsc -b`, `vite build`. Non vérifié dans le sandbox. |
| Vérification complète | `npm run verify`                               | Types, lint UI, corpus LSG, tests design, audits. Non relancé après les dernières modifications.                |
| Aperçu                | `npm run dev` (port 3000)                      | Serveur de développement, pour l'aperçu utilisateur.                                                            |

Remarques :

- Le mode par défaut est `mock` (`AGENTS.md`). Aucun secret n'est requis.
- Ne pas ajouter de dépendance npm sans validation (`docs/32`).
- Ne pas modifier `data/bible/*.json` ni `public/data/bible/` sans décision explicite.

## 9. Ce qui doit être fait avant d'écrire du code

1. Confirmer les 11 traductions « à confirmer » et les 2 absentes (`docs/44`, §3 et §9.4). Les 2 absentes sont confirmées par l'absence dans le catalogue ; les 11 demandent une comparaison de contenu.
2. Lire `licenseUrl` pour les traductions à afficher en priorité (au moins fr, en, de, es, it, pt, ru, zh, ar).
3. Vérifier les conditions d'utilisation de l'API helloao pour une application (aucune publiée trouvée).
4. Vérifier CORS depuis un navigateur réel.
5. Obtenir la décision de l'utilisateur sur la politique de cache hors ligne et sur les traductions `not-allowed`.

## 10. Critères d'acceptation (phase 1)

- Un utilisateur peut choisir une traduction helloao dans une langue de l'interface et lire un chapitre.
- Aucune traduction dont la licence n'est pas validée n'est affichée sans avertissement.
- L'attribution est visible sur l'écran de lecture.
- En cas d'erreur réseau, l'écran propose une reprise.
- Les 57 traductions locales restent accessibles.
- Les tests de la section 7 passent ; `npm run typecheck` et `npx vitest run` restent verts.
