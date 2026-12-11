# Menus et fenêtres — campagne transversale

## Modifications

- Contrat de tous les `DialogContent` partagés : surface opaque même en thème image/dégradé, hauteur bornée au viewport et zones sûres, défilement interne, retour à la ligne et fermeture nommée de 48 px. Conservation des titres, du focus piégé et d’Échap de Radix ; restitution du focus au déclencheur pour les dialogues contrôlés sans Trigger.
- Sélecteur partagé : déclencheur et options >=48 px, largeur et hauteur bornées par le viewport / l’espace Radix disponible, indicateur aligné après le texte. Aucun consommateur actif de ce composant n’a été trouvé : il s’agit d’une protection du composant, pas d’une validation de tous les sélecteurs natifs.
- Comparaison : ancienne superposition personnalisée remplacée par Dialog ; liste des traductions lisible sur 320 px, noms et langues sur deux niveaux au lieu de badges cassés lettre par lettre.
- Déconnexion du profil et réinitialisation : remplacement de `window.confirm` par ConfirmDialog, focus initial sur Annuler, état occupé et erreur affichée sans fermer si échec. Actions métier préexistantes conservées ; aucun effacement réel effectué pendant les tests.
- Raccourcis QuickDock : ancien dialogue non géré migré vers Dialog. Ce composant n’est actuellement monté par aucune coquille : pas de prétention de validation en parcours utilisateur.
- Menu Plus : hauteur bornée sur écrans courts. Les menus Hamburger / Plus conservent leur géométrie spécialisée et leurs primitives Radix.
- Le dialogue de langue du sous-onglet Paramètres était sans déclencheur : entrée de langue rétablie, dans une fenêtre séparée.
- Tests statiques actualisés pour suivre le composant Profil déplacé et RouteContent, au lieu de tester d’anciens emplacements ou anciennes classes de modales. Le contrat sombre utilise un token de transparence, pas une exception de composant.

## Validation

- **109 fichiers / 760 tests design PASS** : `/tmp/vf-overlays-full-final-tests.log` (151,90 s). Ce n’est pas la suite entière du dépôt.
- TypeScript, build mock, ESLint ciblé : PASS ; `git diff --check` PASS.
- **76 routes × 2 combinaisons = 152 parcours** : 390 px sombre et 1440 px clair. Coquille présente, absence de débordement horizontal et pageerror ; sur mobile ouverture de Plus, bornes dans le viewport, Échap et retour de focus. Résumé : `validation/all-overlays/summary.json`.
- **32 ouvertures approfondies** : comparaison, réinitialisation (sans confirmer), langue, couverture ; hamburger et Plus sur mobile. Largeurs/hauteurs : 320×568, 390×844, 1440×900, clair et sombre. Fenêtre dans le viewport, pas de débordement interne horizontal, Échap ; Annuler reçoit le focus de confirmation. Scripts, JSON et captures dans `validation/all-overlays/`.
- Les quatre combinaisons des outils bibliques étaient déjà testées dans `validation/reader-tools/`.

## Incidents de mesure conservés, pas masqués

Le premier balayage (attentes trop courtes et navigateur réutilisé) est conservé comme `routes-initial-incomplete.json`. Le balayage stabilisé attend la coquille et crée une page isolée par route. Pendant celui-ci, un rebuild concurrent a invalidé des chunks sur analytics/profil ; six reprises isolées après build sont enregistrées dans `rechecks.json`. Le focus Plus est mesuré après la restitution différée Radix, pas immédiatement au retrait du DOM. `summary.json` combine les mesures par route/taille/mode sans supprimer les fichiers bruts.
Les captures initiales en thème image ont ralenti le moteur graphique headless sur bureau ; la campagne approfondie finale utilise un fond standard, pas une certification de toutes les photos ni de tous les modes de verre.

## Périmètre non couvert

Les 76 URL sont les routes applicatives statiques extraites du routeur, plus les cinq onglets. Les routes dynamiques exigeant un membre, challenge ou contenu réel ne sont pas inventées ; auth/onboarding, pages dev et tous leurs états ne font pas partie de ce balayage. Celui-ci est un contrôle de navigation/menu, pas l’exécution de chaque action de chaque écran. Pas de garantie globale WCAG, ni de validation des écritures distantes, du clavier virtuel ou des appareils physiques. Les glyphes CJK de certaines traductions restent dépendants des polices disponibles sur l’appareil.
