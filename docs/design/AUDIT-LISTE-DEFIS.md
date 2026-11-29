# Liste des défis — périmètre et progression

25 novembre 2026 — `/family/challenges`.

## Corrections

La liste filtrait par famille mais ne tenait pas compte d’une déconnexion laissant encore la famille dans le store. Les défis persistés et les actions de création sont maintenant masqués hors session ou sans famille active. Un état explicite propose la connexion ou le retour au hub familial.

Le calcul utilisait toutes les valeurs de `progress`, même celles de noms absents de la liste des participants. Une entrée orpheline pouvait déplacer un défi dans « En cours », gonfler le nombre de participants ayant fini et produire un pourcentage supérieur à 100. La projection `challengeProgress` ne considère désormais que les participants uniques, borne leur contribution individuelle et neutralise les valeurs négatives/non finies ainsi que les objectifs invalides. Elle ne modifie pas les données historiques.

« À venir » devient « Pas commencé » : aucun calendrier futur n’est stocké et ce filtre signifie uniquement qu’aucun participant n’a avancé. La description vide et la note finale indiquent le fonctionnement local actuel sans promettre de synchronisation future. Les titres et passages longs peuvent se replier ; le pourcentage est isolé en LTR ; création et cartes ont une hauteur minimale de 48 px.

## Preuves

- Six nouveaux tests dans `family-challenge-list.test.tsx` : périmètre après déconnexion, absence/changement de famille, valeurs orphelines, doublons, dépassements, valeurs invalides, filtres, navigation et absence de réécriture du stockage.
- Suite design : **121 fichiers / 820 tests réussis**, en 139,84 s. Après le dernier ajustement de texte, **21 tests ciblés** repassés avec succès.
- TypeScript, lint ciblé sans avertissement et `git diff --check` réussis.
- Build mock final : réussi, 14,80 s.
- `audit-family-challenge-list.cjs` : **3 parcours réussis**, FR390/EN1440/AR320. Fixtures avec dépassement d’objectif, entrée orpheline et défi d’une autre famille ; vérification des filtres, des scores 50/0/100 %, du stockage inchangé et de l’absence d’exception JavaScript. L’absence de débordement documentaire est contrôlée dans l’état terminé.
- Captures dans `validation/family-challenge-list/`. État actif arabe inspecté lors de la première campagne ; état terminé français inspecté sur le build final. Les textes de fixture ne sont pas des données personnelles réelles.

## Limites

La projection défensive ne migre pas les données historiques et ne remplace pas les identifiants stables des participants. Les structures complètement malformées (par exemple absence de tableau `participants`) ne sont pas toutes prises en charge. Les projections des autres écrans ne sont pas toutes unifiées dans ce lot.

La liste utilise des défis locaux synchrones : l’attente du chargement des membres n’est pas assimilée à un chargement des défis. La déconnexion et les changements de famille sont vérifiés en composant, pas dans un parcours navigateur de déconnexion réel. Pas de certification multi-appareils, serveur, lecteur d’écran, téléphone physique ou totalité des langues/thèmes. L’arabe conserve des replis anglais historiques.

La suite globale du dépôt n’est pas relancée dans ce lot ; son dernier échec de budget de traductions reste ouvert. L’audit structurel des ressources a été actualisé, mais l’inventaire des références potentiellement inutilisées n’est pas recalculé ici. Le registre des 92 fichiers ne reçoit que les preuves de cet écran.
