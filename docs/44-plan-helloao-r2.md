# 44 — Plan : corpus bible.helloao.org et hébergement Cloudflare R2

Date : 19 décembre 2026. Statut : **plan, rien n'a été supprimé ni téléversé.**

## 1. Décision demandée par l'utilisateur

1. Garder bible.helloao.org (AO Lab) comme source principale de traductions.
2. Ne conserver localement que ce que helloao n'a pas (ou ce qu'il a sous une autre forme).
3. Héberger l'ensemble sur Cloudflare R2, pour que toutes les traductions soient disponibles.
4. Prendre en compte les références croisées, les commentaires et les autres données annexes, et comparer avec YouVersion.

## 2. Ce que helloao offre (documentation consultée)

| Donnée                  | bible.helloao.org                                                                                                                                      | YouVersion (docs consultées)                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Traductions             | 1 530 traductions, 1 170 langues, JSON, sans clé                                                                                                       | Accès par clé, versions activées une à une                                         |
| Références croisées     | Oui : jeu de données `cross_references` (OpenBible.info, environ 345 000 références, CC BY 4.0)                                                        | Non vu dans les endpoints consultés                                                |
| Commentaires            | 26 commentaires : Matthew Henry, Jamieson-Fausset-Brown, John Gill, Adam Clarke, Keil-Delitzsch (AT), John Calvin, Tyndale Open Study Notes (CC BY-SA) | Non vu dans les endpoints consultés                                                |
| Jeux de données annexes | 6 jeux : personnes, lieux, événements, groupes de peuples, mots interlinéaires, lexique de Strong, candidats « verset du jour »                        | Non vu                                                                             |
| Notes de traducteur     | Présentes dans les réponses `passage` (à confirmer dans le JSON)                                                                                       | Non vérifié                                                                        |
| Téléchargement en masse | Autorisé selon la licence de chaque texte : `api.zip` (1,5 Go), `bible.db` (11 Go), `bible.eng.db` (1,5 Go)                                            | Interdit : pas de copie permanente, pas de téléchargement en masse (guide caching) |

**Conséquence** : helloao couvre les références croisées et les commentaires, que YouVersion ne fournit pas dans les documents consultés. YouVersion n'apporte donc pas de gain sur ces points.

## 3. Correspondance des 57 traductions locales avec helloao

Méthode : correspondance par nom, langue et édition, à partir de `available_translations.json` (fichier fourni le 19 décembre 2026). **Les textes eux-mêmes n'ont pas été comparés.** Chaque ligne « probable » doit être confirmée par comparaison du contenu (empreinte sha256 ou sondage de versets) avant suppression.

Légende : **probable** = même texte et même édition ; **à confirmer** = édition ou périmètre incertain ; **absente** = helloao n'a pas de correspondance.

| Id local        | Traduction helloao proposée | Statut                                                              |
| --------------- | --------------------------- | ------------------------------------------------------------------- |
| lsg             | fra_lsg                     | probable (voir §5 : version réparée localement)                     |
| frlsg-eb        | fra_lsg                     | à confirmer (édition eBible)                                        |
| ostervald       | fra_ost                     | probable                                                            |
| darby           | fra_jnd                     | probable                                                            |
| francrampon     | fra_ncl                     | probable                                                            |
| kujv            | eng_kja                     | probable                                                            |
| web             | eng_web                     | probable                                                            |
| webu            | eng_webu                    | probable                                                            |
| asv             | eng_asv                     | probable                                                            |
| bsb             | BSB                         | probable                                                            |
| en-ylt          | eng_ylt                     | probable                                                            |
| en-beb          | eng_bbe                     | probable                                                            |
| en-webster      | eng_wbs                     | probable                                                            |
| luther1912      | deu_l12                     | probable                                                            |
| schlatter1951   | —                           | **absente** (helloao a Schlachter 1951 `deu_sch`, autre traduction) |
| de-tkw          | deu_tkw                     | probable                                                            |
| rv1909          | spa_r09                     | probable                                                            |
| es-onbv         | spa_onbv                    | probable                                                            |
| es-godword      | spa_pdt                     | à confirmer                                                         |
| ru-synodal      | rus_syn                     | probable                                                            |
| uk-kulish1871   | ukr_pan                     | à confirmer                                                         |
| uk-bju1996      | ukr_1996                    | probable (licence non renseignée)                                   |
| uk-freedom      | ukr_ufb                     | probable                                                            |
| la-vulgate      | lat_clv                     | probable (Clementine Vulgate 1598)                                  |
| it-diodati1885  | ita_dio                     | probable                                                            |
| it-riveduta1927 | ita_riv                     | à confirmer (année)                                                 |
| pt-onbv         | por_onbv                    | probable                                                            |
| pt-brbsl        | por_bsl                     | à confirmer                                                         |
| nl-1917         | nld_                        | probable                                                            |
| nl-nbg1951      | nld_nbg                     | probable (licence non renseignée)                                   |
| da-1931         | dan_det                     | probable (licence non renseignée)                                   |
| sv-ntplus       | swe_svk                     | à confirmer (licence `not-allowed`)                                 |
| sv-folk         | swe_fol                     | probable (licence non renseignée)                                   |
| ar-nav          | ARBNAV                      | probable                                                            |
| fa-opcb         | pes_opcb                    | probable                                                            |
| cmn-uvs         | —                           | à confirmer (cmn_cuv ou cmn_cu1 ?)                                  |
| cmnswcb         | cmn_swcb                    | probable                                                            |
| cmn-cu89t       | cmn_cuv                     | à confirmer                                                         |
| jp-freedom      | jpn_meb                     | probable                                                            |
| ko-1910         | kor_old                     | probable                                                            |
| vie1934         | vie_1934                    | probable                                                            |
| myajvb          | mya_jvb                     | probable                                                            |
| heb             | heb_wlc                     | à confirmer (périmètre AT/NT)                                       |
| hi-irv          | HINIRV                      | probable                                                            |
| ml-irv          | mal_irv                     | probable                                                            |
| so-bible        | som_sim                     | probable (licence `not-allowed`)                                    |
| sw-ulb          | swh_ulb                     | probable                                                            |
| tl-ulb          | tgl_ulb                     | probable                                                            |
| urd-irv         | urd_irv                     | probable                                                            |
| ta-irv          | tam_irv                     | probable                                                            |
| te-irv          | tel_irv                     | probable                                                            |
| bn-irv          | ben_irv                     | probable                                                            |
| yo-ulb          | yor_bib                     | à confirmer (pas de ULB yoruba chez helloao)                        |
| ig-ulb          | ibo_bib                     | à confirmer                                                         |
| ha-ulb          | hau_ulb                     | probable                                                            |
| st-hone         | —                           | **absente** (helloao n'a aucune traduction en sotho)                |
| ku-sorani       | ckb_bib                     | probable                                                            |

Total : **44 probables, 11 à confirmer, 2 absentes** (schlatter1951, st-hone).

Pour cette correspondance, je n'ai pas réussi à trouver d'identifiant helloao pour le cmn-uvs ni pour le heb : ce sont les deux cas les plus incertains.

## 4. Ce qu'il faut garder localement (avant confirmation)

- `schlatter1951` et `st-hone` : absentes de helloao, à garder.
- Les 11 « à confirmer » : à garder jusqu'à comparaison.
- Les 44 « probables » : supprimables seulement après (a) mise en R2 vérifiée et (b) comparaison de contenu.

## 5. Points de vigilance

- **LSG** : `repair-lsg-text.mjs` et `split-lsg.mjs` ont modifié le texte LSG localement. La version locale n'est pas forcément identique à `fra_lsg`. Comparer avant toute suppression.
- **Licences** : sur les 1 530 traductions, 806 ont `commercialUse` = `not-allowed`, et 17 n'ont pas de licence renseignée. Héberger sur R2 une copie publique de ces textes est une question juridique, pas technique. À trancher avant mise en ligne.
- **Attribution** : une attribution est demandée pour certaines traductions (dont CC BY 4.0 pour OpenBible et CC BY-SA pour Tyndale : partage à l'identique pour les dérivés).
- **Bulk** : utiliser `api.zip` ou `bible.db` (documentés par helloao) plutôt que des milliers d'appels unitaires.
- **Supabase** : le bucket `bible-datasets` (public, 57 fichiers, 452 Mo) contient les mêmes textes. Sa suppression ou conservation doit suivre la même décision.

## 6. Architecture R2 (sans backend)

- R2 sert des fichiers statiques : compatible avec une application 100 % frontend, sans serveur applicatif.
- Le navigateur lit les fichiers par URL publique, avec une configuration CORS sur le bucket.
- Pas de clé API à exposer : l'accès est public en lecture. Les identifiants d'écriture ne doivent jamais apparaître dans le dépôt ni dans le chat.
- Coût : à vérifier sur la page tarifaire Cloudflare avant décision (stockage au Go-mois, frais de sortie à confirmer).

## 7. Ordre des étapes proposé

1. Confirmer les 11 cas « à confirmer » et les 2 absentes (comparaison de contenu).
2. Décider du périmètre juridique pour les 806 traductions `not-allowed` (inclure, exclure, ou demander l'avis d'un juriste).
3. Téléverser sur R2 les traductions retenues, avec vérification sha256 (le fichier `available_translations.json` fournit un sha256 par traduction).
4. Vérifier la lecture depuis l'application via URL publique.
5. Seulement alors : supprimer les doublons locaux et, si décidé, le bucket Supabase.

## 8. Ce qui n'est pas fait

- Aucune suppression locale, aucune suppression Supabase.
- Aucun téléversement R2 : il n'y a pas de connecteur Cloudflare dans cette session.
- Pas de vérification du contenu des textes (sandbox sans accès à `bible.helloao.org`).

## 9. Mise à jour : utiliser l'API JSON de helloao directement (19 décembre 2026)

Décision de l'utilisateur : lire les textes via l'API JSON de bible.helloao.org, sans serveur propre, et ne garder localement que les versions que helloao n'a pas.

### 9.1 Ce que cela change

- **Pas de serveur ni d'hébergement** pour les textes : helloao les héberge.
- **Pas de bulk R2 obligatoire.** R2 ne sert plus qu'à conserver les « surplus » et, si la licence le permet, une copie de secours.
- **Compatible avec le frontend seul** : `fetch` vers helloao, sans clé. La page `docs/` indique que l'API est lisible par navigateur (CORS `*`, à confirmer sur la réponse réelle).
- **Références croisées et commentaires** disponibles par la même API (`/api/d/{dataset}/…`, `/api/c/{commentary}/…`).

### 9.2 Ce qui ne change pas : les licences

- helloao **signale** la licence de chaque traduction (`license.commercialUse`, `publicDomain`, `attribution`). Il ne **filtre** rien pour nous.
- Sur 1 530 traductions, 806 ont `commercialUse` = `not-allowed`. Si VersyFlow est commercial, ces traductions doivent être exclues côté application.
- Les obligations d'attribution (par exemple CC BY 4.0 pour OpenBible, CC BY-SA pour Tyndale) restent à afficher dans l'application.
- La licence de consommation de l'API elle-même (conditions d'utilisation, quotas, disponibilité) n'a pas été trouvée publiée. À vérifier avant mise en production.

### 9.3 Risque : dépendance à un tiers

- Si helloao est indisponible ou change son API, l'application perd les textes.
- Mitigation proposée : cache local des traductions dont la licence l'autorise, et les surplus (voir 9.4).

### 9.4 Surplus à garder (localement ou sur R2)

- `schlatter1951` : absente de helloao (aucune correspondance dans le catalogue de 1 530).
- `st-hone` (sotho) : absente de helloao (aucune traduction en sotho dans le catalogue).
- Les 11 « à confirmer » : à garder jusqu'à comparaison de contenu.

### 9.5 Points restants

- Comparaison de contenu des 11 cas incertains (non faite ; nécessite d'interroger les chapitres helloao un par un).
- Vérifier les conditions d'utilisation de l'API helloao pour une application.
- Décider de la politique de cache local selon la licence de chaque traduction.

## 10. Objectif produit et licences (19 décembre 2026)

VersyFlow est une application gratuite, sans publicité. Son objectif : permettre à chaque chrétien d'ancrer la Bible dans son cœur, au quotidien.

**Conséquence sur les licences.** Gratuit et sans publicité ne suffit pas à dire que l'usage est « non commercial » au sens des licences. Il faut :

- Vérifier, pour chaque traduction retenue, le texte de `licenseUrl` et non seulement le champ `commercialUse`.
- Confirmer qu'aucune monétisation n'est prévue (achats intégrés, dons liés à l'app, partenariats) : elle pourrait changer la lecture de « non commercial ».
- Respecter les attributions et la restriction de redistribution, même pour les traductions à usage non commercial.

Les 806 traductions marquées `not-allowed` ne sont donc pas exclues par principe : elles relèvent d'une revue cas par cas. Le périmètre sera décidé après lecture de chaque licence.
