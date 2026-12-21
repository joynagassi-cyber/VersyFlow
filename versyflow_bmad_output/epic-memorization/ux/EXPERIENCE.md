# Contrat UX — La méthode choisie est la méthode jouée

## Utilisateur et travail

**Marie**, 28 ans, mémorise des versets entre deux activités. Elle choisit une
méthode parce qu'elle sait comment elle apprend : masquer, révéler par blocs,
écrire, ou se tester avec des cartes. Son travail : mémoriser un verset en moins
de trois minutes, sans se demander si le bouton va faire ce qu'il annonce.

**Promesse** : « Je choisis une méthode, l'écran suivant la pratique. »

## Parcours

```
Bible → verset → « Mémoriser »
    → « Choisir une méthode »
    → surface qui exécute la méthode
    → exercice → notation FSRS → retour au suivi
```

Le choix de méthode est une étape de décision, pas un écran décoratif. Il doit
conserver la référence, la traduction et la sélection de versets.

## Matrice méthode → surface

| Méthode | Geste attendu | Surface | Action principale | Notation |
| --- | --- | --- | --- | --- |
| Masquage progressif | Des mots se masquent par paliers ; je les retrouve dans des cases. | Atelier, `mode=mask` | Remplir les cases, puis vérifier. | FSRS dans l'atelier |
| Révélation par blocs | Le verset revient par groupes de mots. | Atelier, `mode=reveal` | Révéler le groupe suivant. | FSRS dans l'atelier |
| Rappel actif | Je récite de mémoire, puis j'affiche le texte. | Session, `strategy=active-recall` | Afficher le texte, puis noter. | FSRS dans la session |
| Cartes | Recto : début du verset ; verso : texte entier. | Atelier, `mode=cards` | Retourner la carte, puis noter. | FSRS dans l'atelier |
| Écriture | J'écris le verset et je vois les écarts. | Atelier, `mode=write` | Écrire, vérifier, noter. | FSRS dans l'atelier |
| Masquage adaptatif | Les mots fragiles restent masqués plus longtemps. | Atelier, `mode=mask` + « Mots à risque » | Remplir les cases prioritaires, vérifier. | FSRS dans l'atelier |

**Décision de copie** : la description actuelle du masquage progressif
(« du dernier au premier ») ne décrit pas l'atelier, qui masque par paliers
(1/3, 2/3, 3/3). La copie FR/EN doit dire : « Les mots se masquent par paliers ;
retrouvez-les dans les cases. » Une méthode ne promet jamais un geste que la
surface ne fait pas.

## États

### Choix de méthode

| État | Ce que l'utilisateur voit | Action |
| --- | --- | --- |
| Chargement | Squelette à la forme du passage, méthodes visibles mais démarrage désactivé. | Attendre. |
| Prêt | Aperçu réel du passage, méthode sélectionnée, bouton « Commencer » actif. | Choisir, démarrer. |
| Passage incomplet | Message « Le passage complet doit être chargé avant de commencer. » | Réessayer ou revenir. |
| Sans coordonnées | Méthodes expliquées, bouton « Choisir un verset ». | Ouvrir la Bible. |
| Erreur | Message actionnable + « Réessayer ». | Réessayer. |

### Atelier (masquage, révélation, cartes, écriture)

| État | Ce que l'utilisateur voit | Action |
| --- | --- | --- |
| Chargement | Squelette de l'atelier. | Attendre. |
| Prêt | Référence, traduction, onglet de mode actif, exercice. | Exercer. |
| Vérification | Résultat textuel + icône, jamais la couleur seule. | Corriger, recommencer. |
| Notation | Quatre notes avec intervalle prévu. | Choisir une note. |
| Sauvegarde | « Enregistré » ou erreur avec reprise. | Réessayer. |
| Passage invalide | Message honnête, retour à la Bible. | Choisir un passage. |

### Session (rappel actif)

| État | Ce que l'utilisateur voit | Action |
| --- | --- | --- |
| Chargement | Squelette de session. | Attendre. |
| Avant révélation | Consigne de rappel, texte masqué. | « Afficher le texte ». |
| Après révélation | Texte complet, notes activées. | Noter. |
| Sauvegarde | Erreur avec reprise, aucune note appliquée deux fois. | Réessayer. |
| Terminé | Confirmation et prochaine échéance. | Continuer. |

## Interactions

- Le groupe de méthodes est un `fieldset` avec `legend`, des radios natifs et
  un état sélectionné visible (bordure + anneau + radio), jamais la couleur
  seule.
- Le bouton « Commencer » est désactivé tant que le passage complet n'est pas
  chargé ; son explication est reliée par `aria-describedby`.
- Le clavier suit l'ordre naturel : radios, puis « Commencer ». Entrée soumet.
- Après navigation, le focus va au titre de la surface cible, sans le voler.
- Le retour revient au choix de méthode avec la sélection conservée.
- Sur mobile, les cartes de méthode s'empilent, le bouton est pleine largeur,
  les cibles font au moins 48 px.
- `prefers-reduced-motion` coupe l'inclinaison/parallaxe des cartes.
- Aucun débordement horizontal à 320, 390 et 1440 px.

## Preuve navigateur

Matrice minimale : six méthodes × 390/1440 px × clair/sombre.

Pour chaque méthode :

1. Ouvrir `/memorization/start?bookId=mar&chapter=7&verse=1`.
2. Sélectionner la méthode, cliquer « Commencer ».
3. Vérifier l'URL cible et le repère de surface (onglet de mode actif ou titre
   de session).
4. Vérifier l'action principale attendue.
5. Vérifier zéro `pageerror`, zéro erreur console, zéro débordement.

Un parcours complet « Cartes » (retourner, noter, recharger) prouve que la
notation existante survit au rechargement.

## Questions ouvertes

- Faut-il afficher le nom de la méthode choisie dans l'en-tête de l'atelier,
  au-delà de l'onglet actif ? Recommandation : oui, story suivante.
- Faut-il rediriger les anciens liens `/memorization/session?strategy=flashcard`
  vers l'atelier ? Recommandation : oui, story suivante.
- Faut-il un écran de confirmation après une séance dans l'atelier ?
  Recommandation : oui, story suivante, en réutilisant `/memorization/confirm`.


## Cycle 02 — continuité et clôture

- **Ancien lien** : un favori de session avec une méthode non active ouvre
  l'atelier correspondant, sans étape morte. Le rappel actif reste en session.
- **Méthode visible** : l'en-tête de l'atelier affiche le nom de la méthode
  choisie. Le masquage progressif et le masquage adaptatif ne se ressemblent
  plus une fois arrivés dans l'atelier.
- **Fin de séance** : quand tous les versets sont notés, un bandeau
  « Passage terminé ! » annonce le résultat et propose « Continuer ». Le
  confirm affiche l'échéance FSRS réelle ou, à défaut, l'absence d'échéance —
  jamais une date inventée.
