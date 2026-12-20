# 43 — Évaluation : intégrer le SDK et l'API YouVersion Platform

> Statut : **évaluation documentaire**. Aucune clé API n'a été obtenue et aucun appel réel n'a été fait : l'environnement de développement n'a pas accès à `api.youversion.com`. Les chiffres de nombre de versions et de licences doivent être mesurés avec une clé avant toute décision d'intégration.

---

## 1. Ce que l'on sait de YouVersion Platform

Sources : `developers.youversion.com/api-usage` (consulté le 18 décembre 2026), dépôt `youversion/platform-sdk-react`, et les issues publiques d'autres projets qui intègrent l'API.

| Point | Constat | Source |
|---|---|---|
| Accès | Compte développeur et enregistrement d'application sur `platform.youversion.com` ; une **App Key** est envoyée dans l'en-tête `X-YVP-App-Key` | Doc officielle |
| Base | `https://api.youversion.com/v1` ; texte d'un passage via `/bibles/{id}/passages/{USFM}` | Doc officielle |
| Formats de passage | un verset, une plage dans un chapitre, un chapitre entier, une introduction de livre. **Une plage ne peut pas traverser un chapitre** : il faut découper | Doc officielle |
| SDK | JavaScript `@youversion/platform-core`, React (`platform-react-ui`, `platform-react-hooks`), Kotlin ; licence Apache 2.0 pour les SDK, l'API elle-même n'est pas open source | Dépôt GitHub, doc |
| Licences des textes | « Accepter les accords de licence pour les versions que vous voulez utiliser » : chaque version a son propre accord éditeur | Doc officielle |
| Accès refusé | sans licence acceptée pour une version, l'endpoint passage répond **403** | Issues de projets tiers |
| Attribution | la mention de droits de la version doit être affichée avec le texte | Doc et SDK |
| Cache et hors ligne | fixés par chaque accord éditeur : certains autorisent l'usage hors ligne, d'autres non | Doc et analyse tierce (voir §4) |
| Limite de débit | non publiée. Une analyse tierce cite 200 requêtes par heure, sans source officielle vérifiée ; la réponse est 429 | À vérifier avec la clé |
| Versions disponibles | dépendent de la clé et des licences acceptées ; le catalogue complet n'est pas une permission d'usage | Doc officielle |

Le choix de conception est clair : l'API est pensée pour des applications qui appellent le serveur à chaque affichage, avec un cache borné par les licences.

---

## 2. État actuel de VersyFlow (vérifié dans le dépôt)

| Élément | Constat |
|---|---|
| Traductions livrées | **une** : Louis Segond 1910, domaine public, embarquée, 66 livres, 31 170 versets, vérifiée à chaque build |
| Catalogue annoncé | 57 entrées dans `data/bible/dataset-catalog.json` et `src/services/bible-translation-names.ts` ; les autres sont marquées indisponibles à l'écran |
| Chiffre « 49 traductions » | **Non trouvé dans le dépôt.** Le chiffre le plus proche est 57 entrées de catalogue, dont une seule livrée. Il faut confirmer la source du chiffre de 49 avant toute comparaison |
| Hors ligne | Principe d'architecture : apprentissage hors ligne d'abord (`docs/38` §2.3) |
| Serveur | Aucun : l'application est 100 % frontend (`AGENTS.md`) |
| Mémorisation | FSRS, comparaison de rappel, notes : toutes reposent sur un texte stable et disponible localement |

---

## 3. Intégrer YouVersion : gains et coûts

### 3.1 Gains possibles

- **Versions sous licence, en langues variées.** Les versions modernes comme NIV, ESV, NLT ou des traductions locales sont accessibles uniquement via ce type de service. C'est le gain principal : une couverture de traductions que le domaine public ne fournit pas.
- **Un SDK officiel** (JavaScript, React) qui gère la mise en forme HTML, la cohérence des références USFM et l'attribution.
- **Une marque reconnue** pour les utilisateurs qui connaissent déjà YouVersion. Ce n'est pas un gain fonctionnel, mais il peut faciliter l'adoption.

### 3.2 Obstacles pour VersyFlow

| # | Obstacle | Pourquoi c'est bloquant | Gravité |
|---|---|---|---|
| O1 | **Clé API dans le client** | Sans serveur, la clé est dans le bundle et peut être extraite. Un proxy serveur serait une rupture d'architecture (`AGENTS.md`, ADR-VM-010) | Élevée |
| O2 | **Cache et hors ligne dépendent de chaque licence** | Une version « en ligne uniquement » casse la mémorisation hors ligne pour cette version. Il faut une licence écrite pour chaque version utilisée | Élevée |
| O3 | **Licences par version** | Chaque version nécessite un accord distinct, avec ses conditions (plafond de versets affichés, mention de droits exacte, usage IA parfois interdit) | Élevée |
| O4 | **Limite de débit non publiée** | Une lecture chapitre par chapitre, plus une réutilisation des données en cache, peut atteindre la limite sans préavis | Moyenne |
| O5 | **Plages qui traversent un chapitre** | Il faut découper côté client et assembler les textes, ce qui complique le suivi de progression sur plusieurs chapitres | Faible |
| O6 | **Recherche et sémantique** | La mémoire sémantique et la recherche indexent le texte ; les licences peuvent l'interdire sans accord explicite | Moyenne |
| O7 | **Clé de développement vs production** | Il faut un enregistrement, une vérification de l'application et possiblement une revue ; délai inconnu | Moyenne |

**Conclusion provisoire :** YouVersion n'est pas compatible, en l'état, avec le cœur de VersyFlow (mémorisation hors ligne, frontend seul). Il pourrait servir pour une **lecture en ligne** de versions sous licence, à condition de résoudre O1 et O2.

---

## 4. Alternative à évaluer : bible.helloao.org (AO Lab)

Source : `bible.helloao.org/docs/` (consulté le 18 décembre 2026). **Les chiffres ci-dessous sont des affirmations de l'éditeur de l'API, non vérifiées.**

- Présenté comme **1 530 traductions**, **sans clé API**, **sans limite d'usage publiée**, avec un droit de stocker et de télécharger pour le hors ligne.
- Classement de l'éditeur : 131 traductions « idéales » (domaine public), 489 « viables » (licences ouvertes avec conditions), 910 « restreintes » (ND, NC, ou conditions personnalisées).
- Le détail par traduction reste déterminant : il faut lire la licence de chacune avant usage.

Ce service ne couvre pas les grandes versions sous copyright, car celles-ci ne peuvent venir que d'un éditeur licencié.

**Intérêt pour VersyFlow :** il correspond à l'architecture (pas de clé, hors ligne possible) et élargit fortement le catalogue du domaine public et des licences ouvertes. C'est probablement un meilleur retour sur effort que YouVersion pour le hors ligne.

---

## 5. Comparaison

| Critère | Aujourd'hui (LSG) | YouVersion Platform | bible.helloao.org |
|---|---|---|---|
| Traductions utilisables hors ligne | 1 | Variable selon licence ; inconnu sans clé | Nombreuses, selon licence de chacune |
| Clé API | Aucune | Obligatoire, dans le client | Aucune |
| Compatible frontend seul | Oui | Partiel (clé exposée) | Oui |
| Versions sous copyright modernes | Non | Oui, sous licence | Non |
| Attribution à afficher | Domaine public | Obligatoire par version | Par traduction |
| Intégration technique | Faite | SDK officiel, mais licences à négocier | API JSON simple, à valider |
| Risque juridique | Nul | Accords et conditions par version | Faible à modéré, selon traduction |

---

## 6. Mesures à faire avant toute décision

Une évaluation chiffrée demande des données que le dépôt ne contient pas :

1. **Obtenir une clé YouVersion** (compte développeur sur `platform.youversion.com`) et lister les versions en français et en anglais via `GET /v1/bibles?language_ranges[]=fr`.
2. Pour chaque version utile, lire la licence (`GET /v1/licenses`) : usage hors ligne, plafond d'affichage, mention exacte, usage IA.
3. Mesurer la limite réelle de débit avec un script de test contrôlé, et noter les réponses 429.
4. Vérifier le volume de données par chapitre et par version, pour évaluer le cache hors ligne.
5. Faire la même liste pour bible.helloao.org, en retenant uniquement les traductions à licence ouverte.
6. Confirmer la source du chiffre « 49 traductions » pour que la comparaison repose sur un fait vérifié.

---

## 7. Recommandation

1. **Ne pas intégrer YouVersion dans le cœur de VersyFlow** tant que O1 (clé dans le client) et O2 (cache hors ligne) ne sont pas résolus. Cela suppose une décision d'architecture explicite.
2. **Lancer une spike courte** : obtenir une clé, lister les versions FR et EN et lire leurs licences. Cela ne demande aucun code de production.
3. **Évaluer bible.helloao.org en parallèle**, car il répond mieux aux contraintes d'architecture pour le hors ligne. Il faut vérifier les licences traduction par traduction avant toute activation.
4. Dans tous les cas, **la mention de droits doit être affichée** avec chaque texte, et les versions sous licence ne doivent pas alimenter la recherche sémantique ni l'IA sans accord écrit.

Décision à prendre par le responsable produit : accepter ou non une lecture en ligne de versions sous licence, séparée de la mémorisation hors ligne.

---

## 8. Mesure du stockage Supabase (18 décembre 2026)

Lecture seule sur le projet `VersyFlow` (`dspqvyesfngxuwqhceog`), table `storage.objects` :

| Élément | Mesure |
|---|---|
| Buckets | 1 : `bible-datasets` (**public = true**) |
| Fichiers | **57**, un par entrée de `data/bible/dataset-catalog.json` |
| Taille totale | 452 687 584 octets (environ 432 Mio) |
| Dernière modification | entre le 20 septembre et le 4 octobre 2026 |

**Ce que cela change :**

- Le chiffre de 49 n'apparaît toujours pas : le stockage contient 57 fichiers, comme le catalogue.
- `docs/SOURCES.md` indique que les 56 traductions supplémentaires ne sont **pas livrées** et n'ont aucun fichier versionné. Or 57 fichiers existent dans un bucket **public**. Il y a donc une incohérence entre la documentation et le stockage réel.
- Aucune licence n'est documentée pour ces fichiers, alors que `docs/SOURCES.md` exige une licence vérifiable pour tout contenu embarqué.
- Aucun code de `src/` n'appelle Supabase à ce jour (vérification par recherche dans le dépôt).

**Action recommandée (non effectuée) :** vérifier si ce bucket doit être public, établir la licence de chacune des 56 traductions, et aligner `docs/SOURCES.md` avec le contenu réel. Cette décision relève du responsable produit.

---

## 9. Comparaison détaillée : bible.helloao.org contre YouVersion Platform

Sources consultées le 18 décembre 2026 :
- `bible.helloao.org/docs/guide/downloads.html` : archives complètes (api.zip 1,5 Go, bible.db 11 Go, bible.eng.db 1,5 Go).
- `bible.helloao.org/docs/reference/translations/` : champs `license`, `licenseUrl`, `licenseNotice`, `sha256`.
- `bible.helloao.org/docs/guide/getting-started.html` : endpoints, CORS, absence de clé et de limite.
- `bible.helloao.org/api/available_translations.json` : premier extrait lu (159 segments au total ; le catalogue complet n'a pas été lu en entier).

| Critère | bible.helloao.org | YouVersion Platform |
|---|---|---|
| Clé API | Aucune | Obligatoire, envoyée depuis le client |
| Limite de débit | Aucune publiée (CDN statique) | Non publiée ; réponse 429 |
| Fonctionne sans serveur | Oui : CORS `*`, fichiers statiques | Partiel : la clé est exposée |
| Hors ligne | Autorisé selon la licence de chaque traduction ; cache sans expiration | Fixé par l'accord de chaque éditeur |
| Granularité de téléchargement | Par traduction (JSON complet ou chapitre) | Par passage, à la demande |
| Archive complète | api.zip 1,5 Go, bible.db 11 Go : trop lourd pour mobile | Non proposée |
| Métadonnées de licence | Structurées par traduction (`license.commercialUse`, `derivatives`, `publicDomain`…) et `licenseUrl` | Par accord, via l'endpoint licences |
| Traductions modernes sous copyright (NIV, ESV…) | Non : seulement des licences ouvertes ou du domaine public | Oui, sous accord éditeur |
| Format | JSON structuré, version simplifiée par verset, Strong, audio | HTML ou texte par passage |
| SDK | TypeScript (`free-use-bible-api`), React, Kotlin, Swift | JavaScript, React, Kotlin |
| Nombre de traductions | 1 500+ selon l'éditeur (non vérifié en entier) | 1 000+ selon des sources tierces ; dépend de la clé |

**Points à vérifier avant adoption :**

- Une partie du catalogue n'a pas de champ `license` détecté automatiquement. Il faut alors lire la page `licenseUrl` de chaque traduction. Le premier extrait en comporte déjà (par exemple GHT, sans champ `license`).
- Les chiffres de nombre et de « traductions idéales » viennent de l'éditeur. Je n'ai pas pu appeler l'API depuis l'environnement : le domaine n'est pas autorisé pour `curl`.
- Les traductions de ce catalogue sont souvent issues d'eBible.org. Certaines figurent déjà dans notre catalogue local (identifiants en minuscules comme `web`, `darby`, `bsb`) : le recoupement reste à faire.

## 10. Verdict

**Pour VersyFlow, bible.helloao.org est nettement meilleur comme source principale**, pour quatre raisons :

1. Il respecte l'architecture : frontend seul, sans clé ni proxy.
2. Il permet le hors ligne par traduction, condition indispensable à la mémorisation.
3. Son catalogue est très large, avec des licences machine-lisibles.
4. Son modèle de téléchargement par chapitre ou par traduction convient aux téléphones.

YouVersion reste **utile comme complément**, pour accéder à des versions sous copyright modernes. Il ne doit cependant être intégré qu'après avoir résolu deux problèmes : la clé exposée côté client, et les restrictions hors ligne de chaque accord. Dans ce cas, il servirait à une lecture en ligne, séparée de la mémorisation hors ligne.

**Plan proposé :**

1. Spike sur bible.helloao.org : récupérer le catalogue complet, filtrer les traductions en français et en anglais dont `license.commercialUse` et `derivatives` sont autorisés, et télécharger un chapitre hors ligne.
2. Comparer ces traductions avec le catalogue local de 57 entrées pour éviter les doublons et les incohérences de licence.
3. Décider ensuite de l'opportunité d'un accord YouVersion pour les versions sous copyright.

---

## 11. Langues : interface VersyFlow contre bible.helloao.org

### 11.1 Les 45 langues d'interface de VersyFlow (vérifié dans `src/i18n/locales/`)

| # | Code | Langue | # | Code | Langue |
|---|---|---|---|---|---|
| 1 | am | Amharique | 24 | ms | Malais |
| 2 | ar | Arabe | 25 | my | Birman |
| 3 | bn | Bengali | 26 | ne | Népalais |
| 4 | de | Allemand | 27 | nl | Néerlandais |
| 5 | dz | Dzongkha | 28 | pl | Polonais |
| 6 | en | Anglais | 29 | ps | Pachto |
| 7 | es | Espagnol | 30 | pt | Portugais |
| 8 | fa | Persan | 31 | ru | Russe |
| 9 | fil | Filipino | 32 | sd | Sindhi |
| 10 | fr | Français | 33 | si | Singhalais |
| 11 | ha | Haoussa | 34 | so | Somali |
| 12 | he | Hébreu | 35 | st | Sotho du Sud |
| 13 | hi | Hindi | 36 | sw | Swahili |
| 14 | id | Indonésien | 37 | ta | Tamoul |
| 15 | ig | Igbo | 38 | te | Télougou |
| 16 | it | Italien | 39 | th | Thaï |
| 17 | ja | Japonais | 40 | tr | Turc |
| 18 | km | Khmer | 41 | tw | Twi |
| 19 | ko | Coréen | 42 | ur | Ourdou |
| 20 | ku | Kurde | 43 | vi | Vietnamien |
| 21 | lo | Lao | 44 | yo | Yoruba |
| 22 | ml | Malayalam | 45 | zh | Chinois simplifié |
| 23 | — | — | — | zh-Hant | Chinois traditionnel |

(Le tableau compte 45 entrées ; `zh-Hant` est la 45e, la ligne 23 est une numérotation de mise en page.)

### 11.2 Ce que bible.helloao.org annonce (non vérifié)

- Page d'accueil : **1 530 traductions dans 1 170 langues**.
- Page « Getting started » : « 1 500+ traductions dans 1 100+ langues ».

### 11.3 Ce que je n'ai pas pu vérifier

- Le comptage exact : l'environnement ne peut pas joindre `bible.helloao.org` avec `curl`. Le catalogue complet (`/api/available_translations.json`) fait 159 segments à lire un par un, ce qui n'est pas raisonnable dans cet outil.
- Le dépôt GitHub `HelloAOLab/bible-translations` ne contient que la traduction AAB : il ne sert pas de catalogue complet.

### 11.4 Commande pour le comptage exact (à exécuter hors sandbox)

```bash
# Nombre de traductions et de langues distinctes
curl -s https://bible.helloao.org/api/available_translations.json \
  | jq '{translations: (.translations|length), languages: ([.translations[].language]|unique|length)}'

# Couverture des 45 langues d'interface (codes ISO 639-3 à valider)
curl -s https://bible.helloao.org/api/available_translations.json \
  | jq -r '[.translations[].language] | unique | .[]' > /tmp/hao_langs.txt
```

Pour la couverture, il faut convertir les 45 codes ISO 639-1 de VersyFlow en codes ISO 639-3 (par exemple `fr` → `fra`, `en` → `eng`, `zh` → `cmn`), puis compter ceux qui figurent dans `/tmp/hao_langs.txt`. Cette conversion est à valider avant d'interpréter le résultat, notamment pour `ku`, `ps`, `ms` et `zh`.
