# Profil unique dans les onglets des réglages

- Emplacement canonique : `/tabs/settings?tab=profile`.
- Le bouton Profil sélectionne réellement cet onglet : le sélecteur Données / Paramètres / Profil reste visible, et le contenu se rend dans le panneau des réglages.
- Un seul composant d’identité : `src/components/profile/ProfileContent.tsx`. L’ancien ProfileTab indépendant a été supprimé.
- `/profile` redirige avec remplacement d’historique vers cet onglet, conservant les liens existants (notamment le compte de la barre latérale).
- Sélection d’onglet inscrite dans l’URL : rechargement et retour navigateur restaurent le bon panneau.
- Couverture personnalisable, nom, avatar, statistiques, préférences et gestion des profils conservés ; aucune nouvelle clé de stockage.
- Choisir et créer un profil restent des opérations distinctes.

Validation : TypeScript, build mock, ESLint ciblé ; 5 tests ciblés ; Playwright sur le port 3000 à 390/1440 : Profil actif avec les onglets visibles, accès bureau, couverture Dunes conservée après rechargement, bascule vers Données et retour navigateur vers Profil, un seul h1, aucune pageerror ni débordement horizontal. Script et captures dans `validation/unified-profile/`. Pas de validation sur téléphone physique ni de certification de synchronisation distante.
