# Sidebar et contour de contenu — référence utilisateur

## Adaptation livrée

La référence ReUI fournie est une référence de structure, pas de données : panneau latéral sobre, marque en tête, groupes nommés, identité en pied et surface applicative indépendante. Les composants existants React Router/Zustand/Solar sont conservés ; pas de faux espaces de travail, projets, chiffres ou compte Nadia Rahman.

- Sidebar utilisant la surface du thème, état actif neutre, icônes 20 px, cibles 48 px et un seul contrôle de repli/dépliage.
- Destinations regroupées en Espace de travail, Pratiquer, Bibliothèque & étude, Progression & activité. Préférences de visibilité et déduplication des liens Bible/Mémorisation conservées.
- Le pied affiche le nom et l’email réels du store quand disponibles, sinon « Mode local / Sur cet appareil ». Il ouvre le profil existant ; aucun menu de compte factice n’est ajouté.
- `DesktopShell` porte un fond de panneau ; le contenu `desktop-inset` a son contour de 1 px, un rayon de 12 px et une marge extérieure de 8 px. Le header et le contenu restent à l’intérieur du cadre ; le repli du rail recalcule la marge via `--rail`.
- Le contour appartient au shell, pas au texte biblique. Le lecteur ne reçoit pas de carte supplémentaire. Les routes plein écran existantes ne sont pas converties arbitrairement en nouvelles routes de shell.
- Le shell mobile et son tiroir ne changent pas.

## Validation effectuée

- TypeScript, ESLint ciblé, build mock et `git diff --check` : PASS.
- Suite `tests/design` : **104 fichiers / 738 tests PASS**. Dont trois tests comportementaux de sidebar : repli synchronisé, groupes/visibilité, vraie identité en pied.
- Chromium sur le build servi au port 3002 : **893 / 1440 px × clair / sombre**, puis contrôle mobile 390 px. Mesures du cadre (8 px haut/droite, séparation du rail), bord de 1 px, rayon 12 px, repli à 72 px sans débordement horizontal, pied accessible, routes Réglages et Profil effectives. Aucun `pageerror` détecté.
- Captures : `validation/sidebar-inset-sombre.png`, `validation/sidebar-inset-tablette-clair.png`, `validation/sidebar-inset-replie.png`.

Ce lot concerne la sidebar et la surface applicative encadrée. Il ne prétend pas corriger le surlignage et les outils de verset signalés dans la demande précédente ; cette demande reste distincte, après le blocage d’accès alors rencontré. Aucun déploiement distant effectué.
