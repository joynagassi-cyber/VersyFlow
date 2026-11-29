# Points et niveaux — périmètre, transitions et barème réel

Date : 25 novembre 2026. Écran `/family/points` et hook `useFamilyPoints`.

## Défauts confirmés et corrigés

1. Le filtre `!familyId || c.familyId === familyId` incluait tous les défis du participant quand aucune famille n’était sélectionnée. Le calcul exige maintenant une session authentifiée, un profil actif, une famille et un nom non vide. Seuls les défis de la famille sélectionnée sont retenus.
2. Les statistiques asynchrones n’étaient pas associées au profil qui les avait produites. Lors d’un changement de profil, l’ancien total pouvait subsister pendant la nouvelle lecture. Elles portent maintenant un identifiant de profil, vérifié au rendu ; une réponse tardive de l’ancien chargement est ignorée.
3. Le barème affichait des points de révision FSRS, de série quotidienne et un plafond de 100 points alors que le total additionne uniquement `pointsForRecords` et `pointsForChallenge`, sans application de `applyDailyCap`. L’écran ne promet plus ces mécanismes non appliqués à ce total. Il explique les deux sources réellement utilisées, avec 10 points par verset en cours, ou 30 s’il est maîtrisé, plus les scores des défis sélectionnés. Le barème métier du service n’a pas été modifié.
4. Quand les défis sont disponibles mais que les versets ne peuvent pas être lus, le total est explicitement partiel. Les compteurs de versets affichent un tiret plutôt qu’un zéro présenté comme mesuré. Une lecture réussie vide reste un véritable zéro. Le libellé d’indisponibilité n’affirme plus à tort que le profil est toujours absent : chargement et erreur de lecture peuvent aussi l’expliquer.
5. « Historique récent » est renommé « Contributions des défis », car il ne s’agit pas d’un journal chronologique de crédits. Les montants de contribution n’ont plus de préfixe d’attribution. Les signes du barème sont isolés en LTR pour éviter `10+` en RTL ; les boutons atteignent 48 px minimum.

## Preuves

### Tests de comportement

`tests/design/family-points-scope.test.tsx` : huit tests couvrant l’absence de famille, la sélection et le changement de famille, l’attente du nouveau profil, une ancienne réponse tardive, la déconnexion/retrait de profil, une lecture impossible, un total partiel et une lecture vide réussie.

Campagne `tests/design` + service de points : **121 fichiers / 820 tests réussis**, en 144,34 s (814 tests design et 6 du service). Après le dernier ajustement directionnel des montants : les **29 tests ciblés** passent à nouveau. TypeScript, lint ciblé sans avertissement et `git diff --check` réussissent. Build mock final réussi, 15,83 s.

### Navigateur

Script reproductible : `scripts/design/audit-family-points.cjs`.
Preuves : `validation/family-points/`.

Trois parcours réussis sur le build final : FR390, EN1440, AR320. Chacun utilise un compte de démonstration fictif, un défi de sa famille et un défi d’une autre famille. Le script vérifie les titres du barème et des contributions, l’absence de la contribution étrangère et de la ligne de révision non comptabilisée, une contribution attendue de 50, le stockage des défis inchangé, l’absence de débordement documentaire et d’exception JavaScript non interceptée.

Captures française et arabe inspectées ; le relevé arabe final confirme aussi les signes `+10`, `+30`, `+50` dans le bon ordre. Sur la fixture française, les huit versets dont deux maîtrisés donnent 120 points, auxquels s’ajoutent 50 points de défi, soit le total affiché de 170.

Les erreurs de service, les transitions de profil et le total partiel sont contrôlés au niveau du hook, pas par injection d’erreur dans le navigateur ni par une capture de chacun de ces états.

## Limites et suite

- Le nom affiché demeure la clé historique des participants. Le filtre de famille et de profil ne remplace pas une migration vers des identifiants stables, ni une autorisation serveur.
- Le changement de compte avec données locales historiques et les jeux multi-appareils ne sont pas certifiés par ces tests.
- L’état indisponible explique plusieurs causes, sans interface distincte de reprise pour chaque erreur du service de mémorisation. Cette finesse d’état reste ouverte.
- Aucun plafonnement journalier, crédit distant ou calcul FSRS/série n’est ajouté dans ce lot : l’interface décrit le total existant au lieu de simuler ces fonctions.
- Les autres consommateurs du service de points ne sont pas intégralement audités ici ; les anciennes données corrompues ne sont pas toutes assainies.
- La suite globale du dépôt n’a pas été relancée. Son dernier échec de budget de traductions reste ouvert. Le relevé de références précédent n’est pas régénéré dans ce lot et ne doit pas être pris comme inventaire actuel après ajout des nouvelles consignes.
- Audit structurel des ressources actualisé : FR/EN sans clé manquante, AR avec 1 286 absentes. L’arabe conserve des replis anglais historiques. Pas de certification de toutes les langues, tous les thèmes, lecteurs d’écran ou téléphones physiques.

Le registre des 92 fichiers est mis à jour uniquement pour les preuves de cet écran, sans déclarer l’audit global terminé.
