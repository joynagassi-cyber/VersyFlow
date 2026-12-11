# Audit — intégrité des défis et séances Famille

## Corrections issues de cette passe

### 1. Les URL de détail ne sont pas des périmètres d’accès

Les écrans Détail/Résultats d’un défi et Séance/Résumé cherchaient seulement un identifiant dans le store local. Une URL contenant l’identifiant d’une autre famille pouvait donc rendre ses données.

Les quatre recherches exigent maintenant l’identifiant de la famille active et une session utilisateur présente. Un élément d’une autre famille rend l’état « introuvable », pas son titre ni ses résultats.

Cela constitue un garde-fou de rendu local, **pas une autorisation serveur**. Le stockage de démonstration reste inspectable dans le navigateur et aucun backend multi-utilisateur n’est certifié par cette modification.

### 2. Compteurs de séance réellement persistés

L’écran initialisait ses compteurs à `0 / 3`. Une réponse « Pas su » ne comptait pas toujours de nouvelle carte vue ; recharger l’écran repartait de ces nombres locaux au composant.

Il lit désormais `session.cards[me]` :

- chaque réponse incrémente le total de cartes vues ;
- seule une réponse « Su » incrémente le nombre de cartes sues ;
- une séance sans réponse commence à `0 / 0`, sans cartes supposées ;
- les compteurs survivent au remontage/rechargement ;
- le rapport numérique est isolé en `bdi dir=ltr` pour ne pas afficher visuellement le dénominateur avant le numérateur en RTL ;
- réponses désactivées et expliquées sans participant actif ou après fin de séance ;
- le store refuse les participants étrangers à la séance, les nombres non finis, fractions, valeurs négatives et `known > total` ;
- une séance terminée ne reçoit plus de nouveaux compteurs et sa date de fin ne change pas à chaque appel ;
- la préparation enregistre le début de séance à son ouverture.

Les boutons restent une **déclaration locale de cartes sues/non sues**, pas un moteur d’exercice FSRS connecté à plusieurs appareils. Les libellés expliquent cette limite au lieu de prétendre offrir une carte retournable ou une présence distante.

### 3. Défi réussi seulement après l’objectif

Le bouton « Marquer comme réussi » pouvait clôturer un défi incomplet. Le store le permettait également et pouvait ajouter plusieurs activités de réussite pour des appels répétés.

Désormais :

- le bouton reste désactivé tant que tous les participants n’ont pas atteint l’objectif ;
- une explication décrit les conditions d’activation ;
- le store applique la même condition, refuse une liste de participants vide et ignore une clôture déjà effectuée ;
- « Avancer » ne peut pas créditer un non-participant, une quantité négative/non finie ou un défi terminé ;
- le collectif ne somme que les participants déclarés, en bornant leur contribution à la cible, pas d’éventuelles clés de progression orphelines.

### 4. Pas de présence, partage, points ou badge inventés

`useSyncStatus().phase === ready` signifiait seulement qu’un instantané local existait, mais pouvait afficher « En direct » et des participants connectés. Cet amalgame est supprimé sur la séance :

- état « Sur cet appareil », distinct d’une assertion sur la connexion réseau ;
- participants présentés comme enregistrés localement, sans affirmer qu’ils sont en ligne ;
- aucune promesse d’envoi de réponses/résultats ;
- le résumé montre les compteurs et participants réels, pas un bonus fixe ni un badge supposé débloqué ;
- aucune conversion des déclarations en points FSRS n’est annoncée.

Les anciennes chaînes historiques peuvent encore exister dans les catalogues ; les branches de cet écran qui prétendaient les utiliser en direct ont été retirées. Les écrans de classement et la modélisation complète des récompenses restent à auditer séparément.

## Vérifications exécutées

### Sept tests de composants/store

`tests/design/family-session-integrity.test.tsx` :

1. « Pas su » ajoute une carte vue et les compteurs sont retrouvés au remontage ;
2. participants inconnus, compteurs invalides et modification après fin refusés ;
3. clôture d’un défi incomplet refusée, puis réussite valide sans activité dupliquée ;
4. bouton de clôture activé uniquement à l’objectif collectif réel ;
5. résumé sans crédit de points ni badge fictif ;
6. défi et résultats d’une autre famille non rendus ;
7. séance et résumé d’une autre famille non rendus.

### Trois parcours navigateur avec données locales

Script : `scripts/design/audit-family-sessions.cjs`.
Preuves : `validation/family-sessions/results.json` et captures `live-*.png`, `challenge-*.png`, `summary-*.png`.

FR 390 px, EN 1440 px et AR 320 px/RTL :

- connexion locale fictive, famille/profil existants issus des fixtures mock ;
- séance avec compteurs `2 / 3` → réponse ratée → `2 / 4` ; rechargement et maintien ;
- absence d’étiquette « En direct » ;
- défi incomplet : clôture désactivée → deux avancées pour son participant → clôture permise → résultats ;
- résumé inspecté visuellement ;
- quatre URL étrangères à la famille active contrôlées par parcours (douze contrôles), sans affichage des titres privés de fixture ;
- titres longs et écran de 320 px : aucun débordement documentaire détecté sur la séance ;
- aucune exception JavaScript relevée sur ces parcours.

Les premiers essais utilisaient un identifiant de famille artificiel absent du dépôt mock : le pont de synchronisation local le remplaçait au chargement. Le script final utilise une vraie famille du dépôt de fixture pour éviter ce faux diagnostic. Aucune donnée de famille réelle ni aucun compte distant n’a été utilisé.

### Vérifications transversales

TypeScript, lint ciblé sans erreur/avertissement et build mock réussis. L’audit heuristique global reste à 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE, aucun FAIL. La suite complète finale réussit : **118 fichiers / 795 tests**, en 141,13 s.

Les nouveaux textes de garde-fou sont en FR/EN/AR. Les captures arabes mettent encore en évidence des libellés de navigation et des textes historiques en repli anglais : cette campagne valide le sens RTL et les comportements contrôlés, **pas une localisation arabe complète**. Le rapport des ressources reste à jour.

## Ce qui reste ouvert

- Les participants du store historique sont indexés par nom affiché. Deux personnes portant le même nom ou un renommage demandent une migration vers des identifiants stables ; cette migration n’est pas improvisée dans ce correctif.
- Les formulaires de création/préparation, leur sélection initiale avant arrivée asynchrone des membres et toutes les variantes d’erreur d’écriture demandent encore leurs campagnes dédiées.
- Les anciennes données de store déjà corrompues ne sont pas toutes migrées/validées par ces garde-fous d’écriture.
- Aucun jeu de séances multi-appareils, aucune invitation réseau réelle, aucun mécanisme de présence distante n’a été implémenté ou certifié.
- Pas de validation sur téléphone physique, clavier virtuel, lecteur d’écran ou totalité des 45 langues.
- Les formes dynamiques de défi/séance avec différents participants ne sont pas chacune associées à un relevé exact de squelette ; les replis génériques et la matrice mesurée existante ne valent pas certification de tous ces états.

Le registre des 92 fichiers a été mis à jour uniquement pour les preuves réellement ajoutées, sans cocher les variantes restantes par déduction.
