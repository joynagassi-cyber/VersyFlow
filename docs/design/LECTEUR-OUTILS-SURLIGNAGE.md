# Outils du lecteur et surlignage

## Défauts corrigés

- HighlighterIcon était un alias de PenIcon, comme PenLineIcon : les outils partageaient réellement la même géométrie. Le surligneur utilise maintenant le vrai Highlighter de Solar ; Note utilise Notes. Des libellés visibles complètent les icônes.
- Le surlignage était une bande en dégradé entre 58 % et 92 % de la boîte typographique. Remplacement par un fond translucide couvrant les glyphes, cloné par ligne. Le fond porte sur un span textuel, excluant numéro et largeur vide en mode blocs. Sélection toujours signalée séparément par un soulignement pointillé.
- Note et Tag ne sont plus des formulaires ajoutés en bas d’une barre flottante. Dialogues portalisés et opaques, largeur et hauteur bornées, défilement interne, titre/référence, fermeture Échap et restitution du focus à l’outil déclencheur.
- Les trois outils sont mutuellement exclusifs. Taguer sans nom n’applique plus un surlignage implicite.
- Barre en grille avec libellés et cibles mesurées à au moins 48 px ; pastilles 48 px et palette repliable sur plusieurs lignes. Menu à trois points du lecteur harmonisé avec les éditeurs (surface opaque, limites de hauteur et fermeture 48 px).

## Preuves

- TypeScript, build mock et ESLint ciblé : PASS.
- Sélection/surlignage + choix de verset : 17 tests PASS.
- Script `validation/reader-tools/check.cjs` sur port 3000 : 390/1440 px × clair/sombre, quatre combinaisons PASS. Sélection Jean 3:16, application Miel, fond calculé non transparent sans dégradé, chemins SVG Note/Surligner distincts, boutons de barre >=48 px, ouvertures Note/Tag/Réglages et fermeture Échap, aucun débordement horizontal ni pageerror. 16 captures et JSON conservés dans ce dossier.

## Limites

Cette campagne porte sur les outils bibliques, pas sur tous les popovers de l’application. Elle ne valide pas les claviers virtuels réels, tous les presets, toutes les traductions ni les enregistrements distants de notes/tags. Pas de déclaration de conformité WCAG globale. Les captures confirment le rendu Chromium, pas celui de tous les appareils.
