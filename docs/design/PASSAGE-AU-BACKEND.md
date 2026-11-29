# Passage au backend — contrat d’intégration de l’interface

25 novembre 2026. Ce document définit la prochaine intégration ; il ne prétend pas que les mécanismes décrits sont déjà disponibles sur un serveur.

## Socle à conserver

- Routes et coquilles communes existantes, navigation mobile et rail de bureau exclusifs à 768 px, réglages sur leurs pages dédiées.
- Bible éditoriale sans carte englobante, sélection de versets et outils du lecteur, profil partagé dans l’onglet Paramètres/Profil.
- `src/shells/RouteContent.tsx` et `src/design/motion-tokens.ts` : horloge 400 ms et mouvement réduit. La durée d’animation n’est pas un délai réseau.
- Les états vide, attente, indisponibilité et erreur sont distincts dans les parcours testés. Une absence de mesure n’est pas un zéro.
- Les scores de famille sont actuellement des calculs locaux, pas des crédits distants. Ne pas transformer une projection UI en écriture comptable lors d’un rendu.

## Points de branchement existants

`src/services/family-service.ts` expose déjà des services de création de famille, invitation, acceptation, révocation, lecture des membres, départ et suppression de membre. Le contexte des écrans passe par `useFamilyRoom` et les adaptateurs de service. Les défis, séances et activités sont encore stockés dans `src/store/family-room-store.ts`. Les mémorisations passent par `memorization-service-factory` et les couches de repositories/infrastructure.

Brancher les adaptateurs existants plutôt que créer un second jeu de pages ou mettre des appels HTTP dans tous les composants. Les URL navigateur doivent rester relatives ; jamais de `localhost` dans le client déployé. Ne pas exposer de secret serveur dans les variables Vite.

## Ordre de réalisation recommandé

### 1. Identités et autorisations

Remplacer les références historiques de participants par nom par des identifiants stables : compte, profil apprenant et appartenance familiale sont trois notions distinctes. Préserver les noms comme instantanés d’affichage, pas comme clés d’autorisation. La migration doit être versionnée, sauvegardable et signaler les homonymes non résolus ; ne pas attribuer arbitrairement leur historique.

Toute lecture/écriture serveur doit vérifier la session et l’appartenance actuelle à la famille. Un `familyId` ou `participantId` envoyé par le client n’est jamais une preuve. Protéger également les lectures par identifiant deviné, les exports et les abonnements temps réel. Les droits propriétaire/administrateur/membre doivent être testés côté serveur, y compris après exclusion ou changement de famille.

### 2. Contrats et erreurs typées

Définir les schémas de famille, membership, invitation, défi, participant de défi, séance, réponses et activité. Les traductions et textes d’interface restent côté UI ; transporter des codes d’erreur stables et des données de validation, pas un message français destiné à toutes les langues.

Catégories minimales : non authentifié, interdit, introuvable, conflit de révision, validation, limite de débit, réseau indisponible, erreur serveur réessayable. À chaque rejet : conserver le brouillon et ne pas naviguer comme si la sauvegarde avait réussi.

### 3. Commandes atomiques et rejouables

Pour créer un défi : participants autorisés + défi + activité en une transaction. Pour démarrer une séance : séance et état démarré cohérents en une transaction. Chaque commande réessayable doit porter une clé d’idempotence ; un double clic, un timeout ou un redémarrage ne doit pas dupliquer la ressource.

La clôture d’un défi vérifie l’objectif avec les données serveur et ne produit qu’une activité. Une séance terminée n’accepte plus de réponse. Les compteurs de réponses incluent les échecs ; leur évolution doit être atomique et empêcher les nombres négatifs, non finis et les rapports impossibles.

Si des récompenses sont ajoutées, un registre de crédits distinct, idempotent et auditable est nécessaire. Aucun badge ou bonus ne doit être annoncé avant confirmation de son attribution effective. Le barème local existant n’applique pas de plafond quotidien au total : décider du futur contrat, puis l’implémenter et l’expliquer ensemble.

### 4. Hors ligne et synchronisation

Définir explicitement la stratégie d’outbox, les révisions, les tombstones, la résolution des conflits et le périmètre par compte. Ne pas écraser un état distant récent avec une sauvegarde locale ancienne. Ne pas fusionner les données de deux comptes après déconnexion/reconnexion.

Une réponse positive à une écriture locale n’est pas une confirmation distante. Afficher les états en attente/confirmé/échec selon les garanties réelles. Présence, invitations livrées, push et partage multi-appareils ne doivent apparaître comme actifs qu’après branchement effectif et test des reprises.

### 5. Tests d’acceptation avant bascule

- Deux comptes et deux familles ; aucun accès croisé par URL, commande ou abonnement.
- Invitation expirée, révoquée, déjà utilisée ; exclusion pendant une session ouverte.
- Même commande envoyée deux fois ; timeout après commit puis reprise ; conflit de révision.
- Déconnexion avec requête en vol, changement de profil et retour d’une ancienne réponse.
- Hors ligne prolongé, reconnexion, collision de modifications et restauration d’une sauvegarde.
- Permissions, stockage saturé, réseau lent et panne partielle sans perte du brouillon.
- Préservation des parcours existants et reprise des scripts sous `scripts/design/audit-*.cjs` avec fixtures serveur isolées.

## Ce qui n’est pas une certification de livraison mondiale

Le registre `REGISTRE-92-ECRANS.md` conserve les états non prouvés. Les campagnes FR/EN/AR ne valent pas validation linguistique des 45 langues. Les replis anglais historiques, les essais sur téléphone physique/lecteur d’écran, tous les thèmes et toutes les combinaisons dynamiques restent une recette de publication séparée. Le passage à l’intégration backend peut commencer sur le socle actuel ; l’expression « interface entièrement certifiée dans tous ses états et toutes ses langues » serait inexacte.
