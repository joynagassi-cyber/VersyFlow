# Progression : vues ciblées et courbe FSRS

## Livré

- Quatre indicateurs essentiels et synthèse hebdomadaire conservés. Pas de deuxième rangée de six indicateurs redondants dans cet écran.
- Sélecteur horizontal Mémoire / Activité / Répertoire, boutons natifs avec état aria-pressed et focus visible.
- Mémoire par défaut : courbe, puis statut et facilité côte à côte au bureau ; empilés au téléphone.
- Activité : sélection quotidienne / calendrier / jours de semaine sur une ligne ; régularité complémentaire. Répertoire : statuts, équilibre, livres aux noms complets.
- Courbe par verset, probabilités bornées à 0–100 %, sans lissage pouvant dépasser ces limites. Révisions enregistrées identifiées, historique plein et futur en tirets. Référence pointillée sans révision depuis le premier point connu.
- Fonction de rappel véritable `fsrs().forgetting_curve`, mêmes paramètres par défaut que le moteur de production. L’ancien calcul exponentiel de rappel du moteur est remplacé par cette même fonction.
- Historique maximal visible de 30 jours et projection de 14 jours sans nouvelles révisions. Les notes « again » peuvent abaisser la stabilité : aucun gain systématique inventé.
- Un état sauvegardé sans journal permet seulement une projection ; il ne devient pas un marqueur de révision enregistrée. Dates futures et stabilités invalides exclues.
- Les journaux sont rattachés aux identifiants des versets chargés (identifiant de dépôt ou historique composite). Les profils explicites excluent les autres profils ; `default`, sans sélection d’apprenant, reste la vue du compte courant. Les lignes anciennes sans profil suivent les conventions existantes du service. Cela ne constitue pas une refonte générale de l’isolation des services.
- Le bouton de simulation n’affiche plus simultanément des statistiques fictives et une courbe réelle : les analyses sont masquées en simulation. Aucune écriture de données de démonstration.

## Vérifications exécutées

- Suite design : 105 fichiers, 742 tests réussis avant ajout du dernier cas de corruption/échec.
- Dernière passe ciblée : 5 fichiers, 55 tests réussis (courbe, tableau monté, noms bibliques et parité/API FSRS).
- TypeScript, build mock et git diff --check réussis. ESLint ciblé sans erreur (avertissements async sans await du contrat moteur).
- Chromium, 390 / 893 / 1440 pixels, clair et sombre : courbe réellement rendue avec les données du compte mock, changement des trois vues, calendrier, isolation de la simulation, absence de débordement documentaire, aucune pageerror.
- Captures : validation/progression-memoire-bureau.png et progression-memoire-mobile.png. Le compte mock utilise les données de démonstration du dépôt, non des observations d’un utilisateur réel.

## Limites

La probabilité reste une estimation FSRS, pas une mesure cognitive. La référence sans révision est un scénario contrefactuel explicité. Pas de certification globale des dépôts multi-profils, de synchronisation distante ou de déploiement distant. La correction de l’horodatage interne de planification du moteur n’est pas incluse dans ce lot. Le chantier distinct du surlignage et de la barre d’actions du lecteur reste hors périmètre.
