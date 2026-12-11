# Poursuite de l’audit — onboarding, pannes, ressources linguistiques

## Périmètre réellement exercé

Cette campagne complète l’audit des rendus initiaux, sans clore artificiellement les 92 fichiers du registre. Elle vérifie le parcours de préparation **non terminé**, ses écritures en échec, la reprise, le retour après connexion, et les branches asynchrones de la comparaison. Elle recense également les ressources des **45 langues** déclarées au runtime.

## 1. Onboarding : trois parcours de bout en bout

Script : `scripts/design/audit-onboarding.cjs`. Résultats et captures : `validation/onboarding-states/`.

| Configuration           | Parcours                                                                                                | États et contrôles |
| ----------------------- | ------------------------------------------------------------------------------------------------------- | ------------------ |
| FR, 390 px, clair       | identité locale fictive → langue → Bible → profil → rythme → explication FSRS → rappel → prêt → accueil | réussis            |
| EN, 1440 px, sombre     | même parcours                                                                                           | réussis            |
| AR, 320 px, sombre, RTL | même parcours                                                                                           | réussis            |

Les comptes `example.test` et mots de passe fictifs appartiennent uniquement aux contextes navigateur jetables. L’implémentation d’authentification actuelle est locale (`MockAuthService`) : aucun serveur d’authentification ni envoi d’e-mail réel n’est certifié ici.

Pour chaque parcours :

- huit rendus d’étapes inspectés : un h1, pas de débordement documentaire, captures et chemin réellement résolu ;
- recherche de langue sans résultat, puis restauration de la liste ;
- traduction effectivement sélectionnée ;
- nom de profil invalide → alerte → saisie valide → création ;
- objectif de trois versets sélectionné, rechargement de `/` → reprise du rythme enregistré ;
- explication FSRS rendue et action suivante fonctionnelle ;
- rappel désactivé par défaut, horaire désactivé avec explication ; activation puis désactivation vérifiées ;
- écriture du marqueur durable de fin volontairement refusée (`QuotaExceededError`) → alerte et maintien sur l’écran prêt, sans fausse réussite ; restauration du stockage → réessai réussi ;
- rechargement après fin → accueil ; connexion de retour → accueil sans rejouer l’onboarding ;
- aucune exception JavaScript non interceptée relevée.

Les captures sont des vues de navigateur sans clavier virtuel réel. Permissions et notifications natives, lecteurs d’écran et matériel physique restent à exercer.

## 2. Comparaison : défauts corrigés dans les états de données

### Erreur technique sans reprise

L’écran affichait directement `Error.message` dans une petite ligne italique, sans action de reprise. Il annonce désormais une erreur localisée dans le contexte de la version concernée (`role=alert`) avec un bouton de réessai d’au moins 48 px. Le détail technique n’est pas rendu comme texte utilisateur. Les traductions existantes de `common.error` et `common.retry` sont réutilisées.

### Réponse tardive appliquée à une nouvelle référence

Un chargement lancé pour un verset pouvait terminer après la sélection d’une nouvelle référence et remplacer son texte. Une génération de requêtes invalide désormais les réponses de la référence/groupe précédents, ainsi que celles d’un écran démonté. La requête n’est pas forcément annulée au réseau : c’est son application à l’écran qui est rejetée.

`tests/design/comparison-data-states.test.tsx` exerce réellement les promesses de service contrôlées :

1. échec → alerte sans fuite du message technique → réessai → texte chargé ;
2. attente → corpus chargé sans le verset demandé → état indisponible, pas erreur réseau ;
3. nouvelle référence résolue avant l’ancienne → l’ancienne réponse ne remplace pas le texte actuel.

Ces trois preuves sont des tests de composant, pas des simulations réseau sur téléphone. Le cas d’une référence d’entrée entièrement absente dans l’URL reste à revoir séparément.

## 3. Localisation : défaut de chargement corrigé, dette rendue visible

### Clés imbriquées ignorées

`buildResources()` ne chargeait que `namespace.clé = chaîne`. Les objets plus profonds, notamment `settings.backupScreen.*` et `settings.verseBar.*`, existaient dans les fichiers mais n’entraient jamais dans i18next. Des valeurs de repli dans le code masquaient ce défaut, parfois dans la mauvaise langue.

`flattenNamespaces()` parcourt maintenant récursivement les seules familles explicitement déclarées. Les chaînes deviennent des clés pointées compatibles avec `keySeparator:false` ; tableaux, nombres et objets absents sont ignorés. Les ressources imbriquées de sauvegarde et de barre de verset sont testées depuis les vrais dictionnaires.

### Corrections ciblées

- neuf clés littérales manquantes ajoutées en FR/EN/AR : réglages Bible, mode concentration, premier verset sélectionné, échec d’action et aide de navigation ;
- clé française manquante de l’accueil ajoutée ;
- cinq libellés de compte français utilisaient `{{plural}}`, variable que leurs appels ne fournissaient pas : variantes i18next `_one` / `_other` ajoutées ;
- recommandation coréenne : `{next}` corrigé en `{{next}}` ;
- **45 libellés `setup` arabes**, plus l’explication du rappel Web, ajoutés après constat visuel d’un onboarding RTL mêlant de longues descriptions anglaises. Les captures finales sont régénérées. Il s’agit d’une correction linguistique initiale, pas d’une relecture éditoriale par un locuteur natif.

### Résultat structurel sur les 45 langues

Rapport reproductible : `AUDIT-RESSOURCES-LANGUES.md` ; données détaillées : `validation/locale-resources/results.json` ; commande : `node scripts/design/audit-locale-resources.cjs`.

- Référence anglaise : **1 932 clés** exposées par les namespaces actifs.
- Français : aucune clé de référence manquante ; les clés de pluriel supplémentaires sont légitimes.
- Aucune divergence de variables d’interpolation détectée entre les clés communes.
- Aucune des clés littérales repérées par l’analyse des appels `t(...)` n’est absente de la référence anglaise après correction.
- **Dette importante non résolue : les 43 autres langues ont encore des centaines à plus d’un millier de clés absentes** et utilisent donc largement le repli anglais. L’arabe reste à **1 294 clés manquantes** malgré la correction du parcours de préparation. Une absence de clé brute à l’écran ne prouve pas qu’il est intégralement traduit.

Les clés dynamiques, les variantes régionales, la justesse linguistique, la longueur réelle des textes et les glyphes ne sont pas certifiés par cet inventaire. Aucune traduction massive automatique n’a été utilisée pour faire passer cette dette pour résolue.

## 4. Vérifications transversales

- Matrice de 95 URL/scénarios rejouée après le correctif de chargement récursif et les neuf clés : **285 passages**, 0 exception JS, 0 débordement documentaire, 0 clé brute selon le filtre surveillé. Les limites et les redirections du rapport précédent restent applicables. Cette campagne précède le dernier ajout des descriptions arabes ; les parcours onboarding sont rejoués sur le build final.
- TypeScript et lint ciblé : réussis, sans avertissement sur les fichiers ciblés.
- Build mock final : réussi.
- Audit global heuristique : 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE, aucun FAIL.
- Tests complets de design : **114 fichiers / 776 tests réussis**, campagne finale de 116,16 s. Une première campagne simultanée aux navigateurs avait dépassé le seuil de cinq secondes du test géométrique : les mêmes invariants sont maintenant évalués en une passe avec collecte des rectangles invalides, sans centaines de milliers d’allocations `expect`. Aucun seuil ni invariant n’a été retiré.

## Prochaines preuves nécessaires

La revue ne doit pas être déclarée terminée : familles/défis avec données volumineuses et permissions réelles, erreurs des services distants, mode hors ligne/reconnexion, sauvegarde/restauration avec données réelles, toutes les langues et variantes typographiques, clavier virtuel et accessibilité sur appareil restent ouverts. Le registre des fichiers est mis à jour sans cocher ces variantes par déduction.
