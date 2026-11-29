# Apparence — correction des thèmes et des accents

## Corrections

- Un preset remplace l’ancien fond image/dégradé et l’ancien accent fixe ; une nouvelle image ou un nouveau dégradé repart de sa palette. Un accent fixe choisi ensuite fonctionne aussi sur un dégradé.
- `useTheme` ne réécrit plus les couleurs Ionic historiques à chaque montage d’écran. `ThemeManager` applique le mode avec le plan ; les couleurs utilisées par les primitives référencent les jetons CSS actifs.
- Les accents fixes passent par les mêmes variables primaire, Ionic et encre que les autres thèmes. Une extraction d’image ne peut plus les écraser.
- Les résultats d’extraction tardifs sont ignorés après un changement de fond, mode ou cadrage. Un identifiant d’image inconnu ne déclenche plus un repli magenta.
- Le pont des anciens jetons complète les variantes claires et le voile ; les boutons pleins utilisent la paire primaire/encre, pas un dégradé vers une couleur de surface. La palette change atomiquement pour éviter les couleurs intermédiaires étrangères au thème pendant 800 ms.
- L’éditeur présente directement les 39 presets avec leurs pastilles ; l’aperçu est un spécimen de lecture en direct. Suppression du second sélecteur Clair/Sombre et de son bouton Appliquer ambigu. Enregistrement immédiat indiqué, sections et commandes moins arrondies.

## Vérifications effectuées

- TypeScript : PASS. Build mock : PASS. ESLint des fichiers de correction : vérifié (dernier avertissement de type import corrigé).
- Suite `tests/design` : **100 fichiers, 722 tests PASS**, dont sélection/écrasement des accents et courses d’extraction.
- Navigateur Chromium sur le build servi au port 3000 : **39 presets × clair/sombre = 78 combinaisons**. Comparaison des variables calculées et du fond du bouton d’exemple avec le token primaire déclaré dans les feuilles CSS ; pas seulement comparaison entre deux alias.
- Six accents fixes : couleur réelle du bouton conforme ; navigation vers les réglages et rechargement : choix conservé. Captures 1440 et 390 px, aucun débordement horizontal mobile, aucune erreur JavaScript détectée.
- Captures : `validation/apparence-themes-corriges-{bureau,mobile}.png`.

## Limites explicites

Ces tests ne certifient pas le contraste de chaque composant de toute l’application, ni chaque image du catalogue. Des thèmes comportent volontairement du rose ; ce n’est plus une couleur de repli imposée aux autres thèmes. Les presets exclusivement sombres restent signalés comme tels.

La capture utilisateur montrait un ancien aperçu Accueil ; le build courant a été régénéré et vérifié sur le port 3000. Cela ne prouve pas qu’un déploiement distant utilise ce build : aucun déploiement distant n’a été effectué.

Un lancement de toute la suite du dépôt (au-delà de `tests/design`) a aussi révélé un seuil global d’inflation des clés i18n dépassé ; ce seuil n’a pas été assoupli. Les clés manquantes rencontrées ont été corrigées en réutilisant `auth.login`, et la parité FR/EN a été revérifiée. Ne pas présenter la totalité des tests du dépôt comme certifiée verte.
