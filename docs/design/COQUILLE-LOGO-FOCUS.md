# Coquille, logo et lecture — 25 novembre 2026

## Méthodes

- Architecture d’interface : une seule coquille par taille, frontière Suspense à l’intérieur de la zone de contenu ; pas de barre latérale recopiée par page.
- Ergonomie / accessibilité : commande visible, clavier et geste comme voies alternatives ; aucun geste secret obligatoire.
- Économie comportementale et expérimentation : une hypothèse de fidélisation n’est pas une preuve d’effet produit.

## Livré en code

- Routes applicatives gardées regroupées sous TabLayout/AppShell, y compris notes, réglages, Bible et révisions. Authentification et onboarding restent hors coquille.
- FullScreenPage et Apparence utilisent la hauteur de leur parent, pas une seconde page Ionic plein viewport.
- Frontière Suspense interne : coquille conservée pendant le chargement d’un écran. Attente invisible avant 120 ms, contenu rendu dès qu’il est prêt, sans maintien artificiel du squelette.
- Dix-neuf routes reliées à leurs composants ScreenSkeletons dédiés (sémantique, famille, révisions, flashcard, analytics), plus trois préfixes de détail. Les autres restent sur six familles : **le mapping élément par élément de toutes les pages n’est pas achevé**.
- Menu Bible à trois points : taille du texte, lecture continue, numéros, focus ; branchement aux réglages persistés existants.
- Focus Bible : masque navigation, panneau secondaire et en-tête ; sortie par bouton, Échap ou mouvement tactile vers le haut de plus de 60 px, dérive horizontale inférieure à 60 px. Ne bloque pas le défilement natif. Le geste révèle durablement les commandes (désactive le focus).
- Logo original tracé par VTracer 0.6.15 + Pillow 13.0.0 : 37 chemins générés, pas de dessin manuel ; masque alpha teinté par `--acc-text`. Source, SHA256, paramètres et procédure dans `scripts/brand/`. Les faibles halos raster sont volontairement supprimés.
- Nom accessible explicite ajouté au champ de recherche de couverture et à l’import.

## Vérifications reproductibles

- `npm run typecheck` : PASS.
- `npm run build:mock` : PASS.
- `npx vitest run tests/design/route-skeletons.test.tsx` : 25 PASS.
- ESLint ciblé coquilles / logo / réglages Bible / FullScreenPage / DesktopRail : PASS avant le dernier ajout des correspondances de route.
- `LD_LIBRARY_PATH=/tmp/al2023/lib node docs/design/validation/persistent-shell/check.cjs` : 10 ouvertures profondes PASS à 390 et 1440 px, navigation présente, focus et Échap, pas de débordement horizontal ni pageerror ; captures et JSON dans ce dossier.
- Audit heuristique : avant 42 PASS / 9 PARTIAL / 25 UNVERIFIABLE / 1 FAIL ; après 43 PASS / 9 PARTIAL / 25 UNVERIFIABLE / 0 FAIL. **Pas une certification d’accessibilité**.

## Limites / critères encore ouverts

- Pas de campagne visuelle de tous les 92 écrans ; pas de mesure CLS, chargements réseau ralentis ni budget réel de 400 ms. Ne pas fabriquer un délai de 400 ms pour ralentir une page prête.
- Le geste tactile est implémenté mais pas validé sur téléphone physique. La campagne automatisée vérifie focus et Échap, pas le swipe.
- Les nouvelles chaînes ont des replis français ; traduction internationale dédiée à compléter.
- Logo contrôlé dans la capture bureau ; campagne de comparaison des contours à toutes les tailles et tous les thèmes non effectuée.
- Les états vide/erreur/hors-ligne de toutes les pages, zoom 200 %, clavier exhaustif et appareils iOS/Android restent à contrôler.

## Recherche de fidélisation — propositions, pas fonctionnalités déjà livrées

Source primaire consultée : Beshears, Lee, Milkman, Mislavsky, Wisdom, _Creating Exercise Habits Using Incentives: The Trade-off Between Flexibility and Routinization_, publié en ligne le 15 octobre 2020, Management Science. https://doi.org/10.1287/mnsc.2020.3706

Le résumé publié rapporte qu’une récompense quotidienne flexible produit davantage de visites en salle qu’une récompense liée à une fenêtre rigide de deux heures, pendant et après intervention. Cela concerne l’exercice rémunéré : ni la lecture spirituelle, ni la rétention d’une application. L’extrapolation doit donc être testée.

| Priorité | Proposition                                                               | Hypothèse et mesure                                                                                                       | Garde-fou                                                                |
| -------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1        | Objectif hebdomadaire souple, jours de repos acceptés, reprise sans dette | Inspiré de la flexibilité de l’étude ; tester retour volontaire J7/J28, nombre de semaines avec au moins une séance utile | Pas de série punitive, aucun message culpabilisant                       |
| 2        | « Reprendre ici » : passage, verset et brouillon de session               | Hypothèse de réduction de friction (pas un résultat de l’étude) ; mesurer réussite de reprise et séance terminée          | Pas d’auto-démarrage, données locales minimales                          |
| 3        | Parcours de deux minutes et charge de révision plafonnée                  | Hypothèse produit à tester ; séance utile terminée et mémorisation différée, pas seulement ouvertures                     | Montrer le choix de durée, pas de gonflement artificiel de notifications |

Protocole : établir une ligne de base ; assignation aléatoire au niveau utilisateur uniquement après cadre de consentement approprié ; objectif primaire et taille d’échantillon pré-définis selon taux initial / effet minimal utile ; au moins une fenêtre entière de 28 jours par cohorte ; analyser séparément nouveaux/anciens utilisateurs, langues et qualité de connexion si effectifs suffisants ; rapporter intervalles d’incertitude et abandons. Garde-fous : désactivation des rappels, plaintes de pression, erreurs, poids réseau et rétention du texte. Aucun pourcentage d’amélioration promis ; aucune expérimentation ni télémétrie ajoutée dans cette livraison.
