# Expérience — Navigation Biblique

## Persona et intention

Un étudiant en théologie connaît les abréviations de sa Bible : « Gn », « Mt », « Jn », « 1 Co ». Il veut atteindre le livre en une frappe, sans se souvenir du nom complet ni du code interne de l'application.

## Parcours

1. Onglet Explorer → liste des 66 livres, groupée Ancien/Nouveau Testament.
2. Recherche : nom complet, abréviation ou code USFM.
3. Sélection d'un livre → grille des chapitres.
4. Sélection d'un chapitre → versets, puis détail.

## États

- **Chargement** : squelette de liste, annonce vocale.
- **Vide** : « Aucun livre trouvé » + action « Effacer ».
- **Résultats** : liste filtrée + annonce du nombre.
- **Erreur** : message de disponibilité, action « Réessayer ».
- **Succès** : livre sélectionné, chapitres affichés.

## Recherche

- Le champ a un libellé visible (« Rechercher un livre ») relié par `htmlFor`.
- La recherche ignore la casse et les diacritiques : « genese » trouve « Genèse ».
- Les abréviations et codes sont reconnus : `Gn`, `Mt`, `Jn`, `JHN`, `MRK`, `JOH`.
- Une recherche large reste prévisible : « Jean » renvoie Jean et les trois épîtres ; « Jn » ne renvoie que Jean.
- Le nombre de résultats positifs est annoncé dans une région `role="status"` : « 1 livre », « 4 livres ».

## Accessibilité

- Aucune information portée par la couleur seule.
- Le compteur est textuel et annoncé ; l'état vide a déjà son message.
- Les cibles restent à 48 px ; la grille ne déborde pas à 390 px.
- Le libellé du champ reste visible à 200 % de zoom.

## Preuve attendue

Un lecteur d'écran doit entendre le nombre de résultats après la frappe, et un utilisateur voyant doit voir le livre attendu pour chaque abréviation.
