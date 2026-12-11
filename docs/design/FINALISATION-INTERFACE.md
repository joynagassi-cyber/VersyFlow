# Finalisation transversale de l’interface et passage à l’intégration

25 novembre 2026. Branch de travail : `arena/be23bbba-versyflow`.

## Statut et sens de la clôture

Cette campagne remplace les arrêts successifs par écran par une validation transversale du socle actuel. Elle permet de préparer l’intégration backend sans redessiner les pages. Elle **ne constitue pas une certification exhaustive des 45 langues, de tous les états de chaque écran et de tous les appareils**. Le registre détaillé conserve ces variantes ouvertes ; elles ne sont pas cochées par déduction d’un nombre de routes.

## Corrections du dernier passage

- Classement familial : un défi terminé ne donne plus 50 points à un membre non participant. Le service exige la liste des participants et neutralise les progressions non finies ou négatives. Une erreur de lecture des membres propose une reprise au lieu d’un faux état vide. Les défis datés dans le futur n’entrent pas dans la période courante. Le texte de départage décrit le véritable tri, sans inventer de régularité mesurée.
- Fil d’activité et classement : les données de famille conservées en mémoire ne sont plus affichées après déconnexion ou sans famille active. Le composant d’accès est partagé. Les réactions du fil ont des cibles de 48 px.
- Recherche : reprise de l’index en place, avec conservation de la saisie ; une absence ou une panne d’index affiche une alerte sans faux « aucun résultat ». Le changement de traduction déclenche une nouvelle lecture. Deux tests dédiés couvrent la reprise et le rejet de lecture.
- Cohérence système : tailles d’icônes ramenées à l’échelle 16/20/24/32 dans les composants concernés ; treize rayons CSS bruts passent par le multiplicateur de thème, sans changement de leur valeur à l’échelle 1.
- Ressources : 46 anciennes clés FR/EN de parcours remplacés (authentification, ancien panneau d’apparence, ancienne sauvegarde) ont été retirées après revue des références, sans élargir le seuil du test. Les textes originaux restent archivés dans `validation/test-contracts/retired-copy.json`. Les candidates restantes ne sont pas supprimées automatiquement. Le budget recalculé passe à 1 926 clés pour 1 545 références potentielles : 124,66 %, sous le seuil inchangé de 125 %.
- Outils de preuve : les contrôles obsolètes de fondu de palette à 800 ms et de rail à 700 px ont été remplacés par le contrat actuel (palette atomique, Motion 400 ms, rail 768 px). Le contrôle d’écran reconnaît les vrais composants de chargement/erreur et les redirections. Ses mutations de test sont remises en phase avec les branches réelles : quatre défauts injectés sur quatre sont détectés. Un `role="status"` de chargement ne suffit plus à prouver un état d’erreur.

## Campagne navigateur

`validation/final-interface/summary.json` : **95 URL / 285 rendus initiaux**, FR390 clair, EN1440 sombre, AR320 sombre ; aucun débordement documentaire, clé technique affichée, exception JavaScript ou échec de chargement détecté par ce script. Les URL résolues sont conservées : une redirection ne valide pas l’écran demandé.

Cette matrice a été jouée avant les dernières corrections. Le build final reçoit un **recontrôle de 15 rendus** sur les routes modifiées ou sensibles : activité, classement, recherche, choix de traduction comparée, paramètres. Aucun problème détecté ; détails dans `rechecks.json` et `rechecks-summary.json`.

`audit-final-journeys.cjs` rejoue ensuite sept campagnes existantes sur le build mock final : onboarding, sauvegarde/restauration, intégrité défis/séances, formulaires de création, résultats, points et liste des défis. Le statut de chaque commande est consigné dans `validation/final-interface/journeys.json`. Les captures détaillées et assertions restent dans les sous-répertoires propres à chaque campagne.

Ces campagnes contrôlent des mutations et des reprises ciblées, notamment les erreurs de stockage, mais ne prétendent pas exercer toutes les combinaisons possibles ni toutes les pages en session authentifiée.

## Résultats de livraison

| Contrôle final                     | Résultat                                                                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `npx vitest run`                   | **240 fichiers / 2 060 tests réussis**, 444,67 s                                                                        |
| `npm run verify`                   | **Réussi, code de sortie 0** ; dont 122 fichiers / 823 tests design réussis, 201,86 s                                   |
| Build production `npm run build`   | **Réussi**, 15,63 s pour Vite après projection LSG et compilation TypeScript                                            |
| Build mock final                   | **Réussi**, 15,19 s                                                                                                     |
| Matrice initiale                   | **285 rendus / 95 URL, 0 anomalie détectée**                                                                            |
| Recontrôle sur build final         | **15 rendus, 0 anomalie détectée**                                                                                      |
| Campagnes métier sur build final   | **7 scripts réussis ; chacun 3/3 parcours FR/EN/AR**, soit 21 parcours                                                  |
| Budget de références de traduction | **Réussi**, 124,66 % pour une limite inchangée de 125 %                                                                 |
| Audit des écrans, analyse statique | **86 candidats écran, 0 manque bloquant mesuré**, 4/4 mutations de contrôle détectées ; pas une certification des états |
| Playbook                           | 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE, **0 FAIL** ; système 6 PASS / 0 FAIL                                             |
| Audit du plan                      | 16 PASS / 2 PARTIAL / 4 non mesurés, **0 FAIL**                                                                         |
| Lint transversal                   | **0 erreur, 160 avertissements** ; ils ne sont pas masqués ni présentés comme une exécution propre                      |
| `git diff --check`                 | **Réussi**                                                                                                              |

L’ancien échec global de budget de traductions est donc résolu et vérifié dans la suite complète. Les captures métier ont été renouvelées par les sept campagnes ; les limites propres à leurs scripts restent applicables. La compilation production émet des avertissements Vite sur les modules Node externalisés des sources bibliques à double usage ; le succès de compilation n’est pas une recette exhaustive du mode production connecté.

## Réserves conservées pour la publication

- FR/EN : aucune clé de référence manquante. AR : 1 263 clés manquantes avec repli anglais, aucune divergence de variables détectée. Les autres langues restent détaillées dans `AUDIT-RESSOURCES-LANGUES.md`. Une certification linguistique mondiale n’est pas acquise.
- Le lint transversal comprend des avertissements historiques ; ne pas le présenter comme une exécution sans avertissement. Les fichiers ajoutés/modifiés de ce dernier passage ont aussi un lint ciblé.
- Le manifeste de provenance des thèmes signale encore `objets/obj-miroir` sans visuel (99 portfolios/paysages présents sur les 100 thèmes de ce manifeste). Le contrôle de provenance ne mesure pas ici toutes les tonalités ; la collection entière ne reçoit donc pas de certification visuelle finale.
- L’audit de plan conserve deux points partiels et quatre dimensions non mesurées par ce script ; le playbook conserve neuf points partiels et vingt-cinq non vérifiables par son analyse statique. Ils ne deviennent pas « réussis » grâce à un test de route.
- Les tests navigateur ne remplacent pas les téléphones physiques, claviers virtuels, lecteurs d’écran, tests multi-appareils ou tous les thèmes. Les données historiques totalement corrompues ne sont pas toutes migrées.
- Les participants historiques demeurent indexés par nom ; une migration stable est nécessaire avant d’en faire un système partagé. Les gardes client ne sont pas une autorisation serveur.
- Le socle produit a un build de production ; la recette fonctionnelle décrite utilise le mode mock. Les garanties réseau, transactionnelles, présence, invitations livrées et récompenses distantes ne sont pas certifiées ni simulées comme acquises.

## Passage au backend

Le contrat et l’ordre de réalisation sont dans `PASSAGE-AU-BACKEND.md` : identités et autorisations d’abord, transactions et idempotence ensuite, puis synchronisation et conflits. Aucun service distant n’a été créé, aucune base de production n’a été migrée et aucun secret n’a été demandé. L’intégration doit réutiliser les services/adaptateurs et les pages actuelles.
