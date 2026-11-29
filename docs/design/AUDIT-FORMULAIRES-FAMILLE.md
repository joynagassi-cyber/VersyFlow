# Audit — création de défi et préparation de séance

Date : 25 novembre 2026. Suite de `AUDIT-DEFIS-SEANCES-FAMILLE.md`.

## Périmètre et corrections

Deux écrans : `/family/challenges/new` et `/family/session/prepare`.

- Les membres arrivant après le premier rendu sont sélectionnés par défaut lorsqu’ils ont un profil exploitable. Une désélection explicite reste conservée lors de nouvelles arrivées ; le suivi de sélection utilise l’identifiant de compte.
- Un changement de famille réinitialise le brouillon et la sélection. Le chargement, une erreur de lecture ou une déconnexion empêchent la soumission. Le chargement utilise le squelette partagé des membres ; une erreur propose une nouvelle tentative, sans exposer une ancienne liste comme si elle était à jour.
- Les profils absents et les noms ambigus ne sont pas sélectionnables : le stockage historique demeure indexé par nom et ne permet pas de représenter honnêtement deux homonymes.
- Les écrans utilisent de véritables formulaires, avec soumission par Entrée et verrou contre les doubles soumissions. Une erreur d’écriture reste affichée sans navigation, sans perte du brouillon.
- Le store valide les entrées avant mutation. Un défi et son activité sont écrits ensemble ; une séance peut être créée directement démarrée. Si la persistance synchrone lève une exception, les instantanés mémoire concernés sont restaurés avant de propager l’erreur.
- Les fausses promesses de récompense, d’invitation ou de présence en ligne ont été retirées. Les participants enregistrés par ce parcours sont locaux, avec l’état `offline`.
- Contrôles de formulaire agrandis à 48 px ; noms longs repliables et compteurs isolés en direction LTR. Nouvelles consignes et sélections en FR/EN/AR.

## Preuves

### Tests de comportement

`tests/design/family-creation-states.test.tsx` : neuf tests, couvrant les membres tardifs, le maintien des désélections, le changement de famille, les profils absents et homonymes, la sélection locale, la validation du store, les erreurs de lecture et les erreurs réelles simulées de `Storage.setItem` avec reprise sans doublon pour les deux formulaires.

Avec `family-mode.test.ts`, les 24 tests ciblés ont réussi après remplacement des paragraphes de chargement par les squelettes attendus. Le test existant n’a pas été assoupli.

### Navigateur sur le build mock final

Script reproductible : `scripts/design/audit-family-forms.cjs`.
Résultats et captures : `docs/design/validation/family-forms/`.

Trois parcours réussis : français 390 px, anglais 1440 px, arabe RTL 320 px. Chaque parcours injecte une exception de quota dans le véritable appel local `Storage.setItem`, vérifie que le disque ne change pas, que le brouillon reste affiché et qu’aucune navigation n’a lieu. Après restauration du stockage, Entrée crée exactement un défi puis exactement une séance démarrée, contenant des participants locaux. Aucune exception JavaScript non interceptée n’a été relevée. Les boutons et champs visibles du formulaire de défi ont également été mesurés à au moins 48 px (tolérance de mesure 0,5 px).

Les captures finales française et arabe ont été inspectées. Elles confirment notamment l’erreur visible et les libellés locaux ; l’arabe conserve encore plusieurs textes historiques en anglais. Les captures montrent l’état défilé après soumission, pas toute la hauteur de chaque écran.

### Vérifications transversales

- TypeScript : réussi.
- ESLint ciblé : aucune erreur ni avertissement.
- Build mock : réussi, 10,89 s.
- `git diff --check` : réussi.
- Audit des ressources relancé : FR/EN sans clé manquante ; arabe 1 287 clés manquantes, sans divergence de variables détectée. Ce contrôle structurel ne certifie pas la qualité linguistique.
- Suite design finale (`npx vitest run tests/design`) : **119 fichiers / 804 tests réussis**, en 121,19 s.

Une exécution plus large, `npx vitest run`, a aussi été effectuée : **234 fichiers réussis, 3 fichiers en échec ; 2 031 tests réussis, 2 échoués**. Les échecs sont consignés sans masquer leur portée : le test Node `scripts/design/route-inventory.test.mjs` est collecté par Vitest qui n’y trouve pas de suite ; `preview-isolation.test.ts` recherche littéralement une déclaration de route absente sous cette forme ; `keys-exist.test.ts` dépasse son ratio de clés déclarées/utilisées (1 961 contre un seuil de 1 820). Ils ne sont pas corrigés en assouplissant leurs assertions dans ce lot. La validation globale du dépôt n’est donc pas annoncée verte.

## Limites et suite

La restauration décrite concerne une exception **synchrone du stockage local** : elle ne prouve ni transaction serveur, ni autorisation distante, ni synchronisation multi-appareils. Les données anciennes corrompues ne sont pas toutes migrées. La migration des participants vers des identifiants persistants stables reste nécessaire ; désactiver les homonymes n’en est pas un substitut définitif.

Les états dynamiques sont partagés entre preuves navigateur et tests de composant ; ils ne sont pas tous photographiés. Aucun test sur appareil physique, clavier virtuel ou lecteur d’écran n’est revendiqué. Les 45 langues et toutes les combinaisons de thème ne sont pas certifiées. Le registre des 92 fichiers a été mis à jour uniquement pour ces deux écrans, sans assimiler couverture de routes et audit exhaustif.
