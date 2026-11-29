# Mémorisation : chargement borné et placement des modes

## Cause identifiée dans le code

`resolveBibleTextSource()` renvoyait une source éclatée, mais `LocalBibleRepository.getVerse()` passait par `source.load()`. Cette méthode reconstruit le corpus en lisant les 1189 chapitres séquentiellement. Un exercice sur un seul verset attendait donc des lectures inutiles de toute la Bible. Une lecture suspendue, de texte ou d’historique, pouvait aussi maintenir `loading` indéfiniment : le hook n’avait pas de délai de sortie.

## Correction

- Port `IBibleTextSource.loadChapter` optionnel ; le repository l’utilise pour les chapitres/versets si disponible. La source monolithique et les usages exigeant le corpus entier restent compatibles. Filtre canonique et validation des numéros conservés.
- Lecture atomique de la sélection exacte conservée : aucune réussite partielle si un verset manque, aucun mélange de versets et notation indépendante inchangée.
- Délai global de 12 secondes par tentative. En cas de dépassement, état d’erreur réessayable, pas de versement silencieux vers un autre texte ou vers une fiche FSRS neuve. Résultats tardifs ignorés, temporisateur nettoyé au démontage et après résultat.
- Quatre modes directement sous l’en-tête, avant l’exercice. Grille de quatre colonnes égales, icônes de 20 px, libellés centrés et cibles d’au moins 48 px. Suppression de la commande de repli qui décentrait l’ensemble.
- Squelette éditorial de lignes de lecture, sans grande carte arrondie factice.

## Validation

- `tests/design` + tests Bible ciblés : **104 fichiers, 773 tests réussis**.
- Tests ajoutés : lecture du chapitre réel sans appel du corpus, filtre canonique, propagation d’erreur, sortie de lecture suspendue, reprise et rejet du résultat tardif, démontage sans poursuite des lectures.
- Chromium sur le build mock servi au port 3000, Genèse 3:15.17, largeurs **390 / 893 / 1440 px** : une seule requête `gen/3.json`, aucun autre chapitre demandé, exercice prêt en environ **0,9–1,8 seconde** dans cet environnement local ; ce n’est pas une garantie de temps sur tout appareil.
- À ces trois largeurs : quatre boutons de largeur égale et même ligne, au-dessus du contenu, changement des quatre modes effectif, absence de débordement horizontal.
- Chapitre volontairement bloqué par interception navigateur : erreur au délai, bouton « Nouvel essai », reprise vers l’exercice prêt. Aucune erreur JavaScript observée.
- TypeScript, build mock et ESLint des fichiers principaux modifiés : PASS. Les avertissements déjà présents dans le repository Bible et le fichier global des squelettes ne sont pas présentés comme corrigés.

Captures : `validation/memorisation-chargement-mobile.png`, `validation/memorisation-chargement-bureau.png`, `validation/memorisation-reprise-erreur.png`.

Aucun déploiement distant effectué ; l’aperçu local utilise le build corrigé. La validation ne certifie pas l’ensemble des traductions et toutes les combinaisons d’appareils.
