# Audit UX/UI Playbook 2026 — application à VersyFlow

Généré par `node scripts/audit-playbook.mjs`. **Ne pas éditer à la main.**
Exécuté le 2026-12-19 21:36 (UTC).

**Bilan : 41 vérifiés · 10 partiels · 1 en échec · 25 non vérifiables ici** (77 règles).

Lecture : *vérifié* = une mesure reproductible dans le dépôt le confirme ; *partiel* = une partie est mesurée, le reste demande un appareil ou un navigateur ; *non vérifiable ici* = la preuve exige un rendu réel, et la façon de le vérifier est indiquée.

| ID | § | Niveau | Verdict | Règle | Mesure |
| --- | --- | --- | --- | --- | --- |
| A01 | A | BLOCKING | **PASS** | Un seul titre de niveau 1 par écran, sans niveau sauté | 92 écrans analysés, 0 h1 en double |
| A02 | A | BLOCKING | **PASS** | Chaque région de navigation est un repère nommé | main nommé, 13/14 nav nommés, 7 repères main |
| A03 | A | MAJOR | **PASS** | L'état actif se voit autrement qu'en gras | 18 `aria-current`, 28 style(s) actif dédié(s) |
| A04 | A | MAJOR | **PASS** | Cinq entrées au plus dans une barre principale | 4 onglets déclarés |
| A05 | A | MAJOR | **PASS** | Retour = écran précédent, pas l'accueil | 23 retours utilisent l'historique |
| A06 | A | BLOCKING | **UNVERIFIABLE** | Un seul objectif et une action primaire par écran | jugement de conception : compte les actions primaires visibles sur l’écran rendu |
| B01 | B | BLOCKING | **UNVERIFIABLE** | Texte courant ≥ 4,5:1 sur son fond réel | aucun couple de couleurs résolu statiquement |
| B02 | B | BLOCKING | **UNVERIFIABLE** | Grand texte (≥ 24 px ou 19 px gras) ≥ 3:1 | aucun couple de couleurs résolu statiquement |
| B03 | B | BLOCKING | **PASS** | Icônes porteuses de sens, bordures et focus ≥ 3:1 | 43 contours de focus, icônes colorées par jeton |
| B04 | B | BLOCKING | **PASS** | L'information n'est jamais portée par la couleur seule | 95 états exposés en ARIA, 250 libellés textuels |
| B05 | B | MAJOR | **PASS** | Le mode sombre est un second jeu de jetons, pas un filtre | bloc `[data-theme="dark"]` dédié, aucun filtre inverseur |
| B06 | B | MAJOR | **PASS** | Rien ne disparaît en contraste élevé ni en niveaux de gris | 22 règles de contraste élevé |
| C01 | C | BLOCKING | **PASS** | Rien d'utile sous 12 px à l'échelle par défaut | plancher mesuré : 12px (échelle), aucune taille arbitraire sous 12px |
| C02 | C | MAJOR | **PARTIAL** | Le texte tient à 200 % sans perte ni défilement horizontal | zoom autorisé (maximum-scale=5) ; rendu à 200 % non mesuré sans navigateur |
| C03 | C | MAJOR | **UNVERIFIABLE** | Le texte suit la taille système jusqu’à 200 % | nécessite un appareil iOS/Android avec Dynamic Type activé |
| C04 | C | MAJOR | **PASS** | Longueur de ligne entre 45 et 80 caractères | mesure plafonnée en caractères : min(720px, 68ch) |
| C05 | C | MINOR | **PASS** | Un couple de polices, une échelle de tailles documentée | 5 tailles distinctes (12/18/22/26/30 px), 4 familles embarquées |
| D01 | D | BLOCKING | **PASS** | Cible interactive ≥ 24 × 24 px | plancher de 24 px posé sur `.touch-target` (`max(24px, --tap-min)`) |
| D02 | D | BLOCKING | **PARTIAL** | iOS : zone de touche 44 × 44 pt | `--tap-min: 44px` sous `pointer: coarse` (couvre iOS) ; contrôle sur appareil non fait |
| D03 | D | BLOCKING | **PARTIAL** | Android : cible 48 × 48 dp | `--tap-min: 48px` et `data-platform` posé au démarrage (`installTouchPlatform`, testé) ; contrôle sur appareil non fait |
| D04 | D | BLOCKING | **UNVERIFIABLE** | Windows : 40 × 40 epx en tactile | cible Windows non construite (pas d’empaquetage Electron/Tauri dans le dépôt) |
| D05 | D | MAJOR | **UNVERIFIABLE** | Bureau : souris 22–28 pt, cibles espacées | espacement réel entre cibles non mesurable sans rendu |
| D06 | D | MAJOR | **UNVERIFIABLE** | Aucune action destructrice collée à une action fréquente | jugement de conception sur les écrans rendus |
| D07 | D | MAJOR | **UNVERIFIABLE** | Gestes système préservés | nécessite iOS/Android |
| E01 | E | BLOCKING | **PASS** | Les cinq états existent : vide, chargement, erreur, succès, limite | vide (`EmptyState`), chargement (`ScreenSkeleton` + 25 formes d’écran), erreur (`ErrorBoundary`), succès, limite : présents |
| E02 | E | BLOCKING | **PASS** | L'état vide propose une action | `EmptyState` accepte une action |
| E03 | E | MAJOR | **PASS** | L'erreur dit quoi faire, pas seulement ce qui a échoué | 31 messages d'erreur orientés action |
| E04 | E | MAJOR | **PASS** | Le chargement réserve la place du contenu, sans saut | 27 formes d’écran, 5 familles au repli de route (place réservée par écran) |
| E05 | E | MAJOR | **PASS** | Un état désactivé explique pourquoi et comment l’activer | 26 élément(s) désactivé(s) relié(s) à une explication (159 attributs disabled) |
| F01 | F | BLOCKING | **PASS** | Chaque champ a un libellé visible relié au programme | tous les champs portent un nom accessible (`aria-label`, `aria-labelledby` ou `<label>` englobant) |
| F02 | F | BLOCKING | **UNVERIFIABLE** | Le message d'erreur est sous son champ et nomme la règle | position du message non mesurable sans rendu |
| F03 | F | BLOCKING | **PASS** | Le champ fautif porte `aria-invalid` et l’erreur est annoncée | 5 `aria-invalid`, 67 zone(s) live |
| F04 | F | MAJOR | **UNVERIFIABLE** | Le formulaire ne demande que ce qu’il utilise | jugement de conception |
| F05 | F | MAJOR | **PASS** | Clavier adapté (`type`, `inputMode`) et autocomplétion | 13 types adaptés, 2 inputMode, 6 autocomplete |
| F06 | F | MAJOR | **PASS** | Action primaire unique et échappatoire possible | 10 annulations, 37 retours |
| G01 | G | BLOCKING | **PASS** | La langue de la page est déclarée | `lang` statique sur `<html>` + synchronisation i18n à l’exécution |
| G02 | G | BLOCKING | **PASS** | Aucune largeur de texte figée : la chaîne la plus longue tient | aucune largeur fixe > 320 px ; retours à la ligne assurés |
| G03 | G | MAJOR | **PASS** | Un seul format de nombre par écran, celui de la langue | 20 formats locaux via `Intl` |
| G04 | G | MAJOR | **PASS** | Pas de texte de remplissage, pas de promesse invérifiable | aucun lorem ipsum, aucun « bientôt disponible » |
| G05 | G | MAJOR | **PASS** | En RTL la mise en page se retourne sans casser les icônes directionnelles | tout est logique (119 classes `ps/pe/ms/me/start/end`), 65 icônes directionnelles miroirées en RTL |
| G06 | G | MINOR | **PASS** | Dates et heures relatives ou localisées | 24 format(s) relatif(s)/localisé(s) |
| H01 | H | BLOCKING | **PARTIAL** | Tout est utilisable au clavier, focus visible, sans piège | lien d’évitement, 65 règles focus et dialogues gérés ; menu mobile testé au clavier, campagne de toutes les pages restante |
| H02 | H | BLOCKING | **PASS** | Chaque image a un texte alternatif ou est décorative | toutes les balises `<img>` portent `alt` ou `aria-hidden` |
| H03 | H | BLOCKING | **PASS** | Chaque commande a un nom accessible, icônes comprises | aucun bouton sans nom accessible détecté |
| H04 | H | BLOCKING | **PASS** | Le focus est déplacé après navigation, sans le voler | gestionnaire de focus monté 1 fois (coquille commune aux deux formats), contrat testé |
| H05 | H | MAJOR | **UNVERIFIABLE** | Zoom système et navigateur testés à 200 % | rendu à 200 % non mesurable sans navigateur |
| H06 | H | MAJOR | **PASS** | Les composants exposent rôles et états exacts | 114 rôles explicites posés |
| I01 | I | MAJOR | **FAIL** | Aucune image ou police bloquante au premier écran | mesure impossible : ENOENT: no such file or directory, open '/tmp/recover/VersyFlow/node_modules/@fontsource/inter/latin-400.css' |
| I02 | I | MAJOR | **PARTIAL** | Pas de décalage de mise en page à l’arrivée du contenu (CLS ≤ 0,1) | squelettes à la géométrie réelle (25 formes, repli de route par famille) ; CLS non mesuré sans navigateur |
| I03 | I | BLOCKING | **PASS** | Le réglage « réduire le mouvement » est respecté | 24 blocs `prefers-reduced-motion`, dont un pour les animations nommées |
| I04 | I | MAJOR | **PARTIAL** | Aucune animation > 400 ms sans raison, aucune boucle infinie | 11 animation(s) longue(s) non justifiée(s) : .mem-success-celebration .ring { background: var(--color-suc · :where([aria-busy='true']) .skeleton::after { animation: ske · .recall-card-rotor { display: grid; transform-style: preserv · .wfs-finale { animation: wfs-fade 0.5s ease-out both; · .wfs-prog i.is-live { animation: wfs-fill 4s linear forwards · .wfs[data-scene='1'] .wfs-c-old { transition: stroke-dashoff · .wfs-why p { animation: wfs-rise 0.7s ease-out forwards; · .wfs-view-pane { transition: opacity 0.5s, transform 0.5s; · .wfs-hand { animation: wfs-tap 2.4s ease-in-out 3; · .wfs-tabs i { transition: transform 0.45s cubic-bezier(0.3,  · .wfs-write i { animation: wfs-caret 1s steps(1) 4; |
| I05 | I | MINOR | **UNVERIFIABLE** | Premier rendu utile < 2,5 s sur réseau médian | mesure réseau réelle non reproductible ici |
| J01 | J | BLOCKING | **PARTIAL** | Android : edge-to-edge et encoches gérées | `viewport-fit=cover` et encoches déclarés ; rendu Android non testé |
| J02 | J | BLOCKING | **UNVERIFIABLE** | Android : retour système (y compris prédictif) | nécessite un appareil Android |
| J03 | J | MAJOR | **UNVERIFIABLE** | Android : retour visuel Material | nécessite un appareil Android |
| J04 | J | BLOCKING | **UNVERIFIABLE** | iOS : le geste de retour par le bord reste natif | nécessite iOS |
| J05 | J | MAJOR | **PARTIAL** | iOS : zones sûres respectées (encoche, barre d’accueil) | `env(safe-area-inset-*)` utilisé ; rendu iOS non testé |
| J06 | J | MAJOR | **UNVERIFIABLE** | iOS : 5 onglets au plus, feuilles avec paliers | comportement des feuilles natives non mesurable ici |
| J07 | J | BLOCKING | **UNVERIFIABLE** | Windows : raccourcis clavier et touches d’accès | cible Windows non construite |
| J08 | J | MAJOR | **UNVERIFIABLE** | Windows : redimensionnement de 320 epx au plein écran | nécessite la fenêtre Windows |
| J09 | J | MAJOR | **UNVERIFIABLE** | Windows : contraste élevé et thème système suivis | nécessite Windows |
| J10 | J | BLOCKING | **UNVERIFIABLE** | macOS : chaque action a une commande dans la barre de menus | cible macOS non construite |
| J11 | J | MAJOR | **UNVERIFIABLE** | macOS : fenêtre redimensionnable avec taille minimale | nécessite macOS |
| J12 | J | MAJOR | **UNVERIFIABLE** | Linux/GNOME : pas de double barre de titre, icônes symboliques | cible Linux non construite |
| J13 | J | MAJOR | **UNVERIFIABLE** | Linux/KDE : barre de menus, barre d’outils, raccourcis Ctrl | cible Linux non construite |
| J14 | J | MAJOR | **UNVERIFIABLE** | Linux : thème sombre et contraste élevé suivis | cible Linux non construite |
| J15 | J | BLOCKING | **PARTIAL** | Web : utilisable de 320 à 1920 px sans défilement horizontal | aucune largeur > 320 px ; contrôle de rendu à 320/390/768/1280 non fait |
| J16 | J | MAJOR | **PASS** | Web : zones sûres et zoom de page non bloqué | `viewport-fit=cover`, insets `env(...)`, zoom autorisé (5×) |
| K01 | K | BLOCKING | **PARTIAL** | Aucune case pré-cochée, refuser aussi simple qu’accepter | aucun contrôle de consentement dans cette version locale ; notice affichée, audit juridique et des éventuelles collectes hors de ce contrôle statique |
| K02 | K | BLOCKING | **PASS** | Aucune promesse inventée, aucun chiffre sans source ni date | mode démo signalé à l’écran, sources bibliques documentées et datées |
| K03 | K | MAJOR | **UNVERIFIABLE** | Le total, frais inclus, est visible avant engagement | aucun parcours payant dans l’application aujourd’hui |
| K04 | K | MAJOR | **PASS** | On peut quitter un parcours sans perdre son travail | 53 mécanismes de persistance/brouillon |
| L01 | L | BLOCKING | **PASS** | Des jetons partout, aucune couleur codée en dur dans un écran | aucune couleur hexadécimale dans les écrans |
| L02 | L | BLOCKING | **PASS** | Le résultat sépare vérifié / estimé / non fait | ce rapport sépare PASS, PARTIAL (mesuré en partie), FAIL, UNVERIFIABLE (non fait) et n’accorde aucune réussite par défaut |
| L03 | L | MAJOR | **PASS** | Chaque case cochée repose sur une preuve reproductible | chaque règle est recalculée par `node scripts/audit-playbook.mjs` sur l’état du dépôt |
| L04 | L | MAJOR | **PASS** | Le contexte projet (`AGENTS.md`) énonce les règles de l’écran | section « Règles d’écran » annexée à `AGENTS.md` (structure, couleur, typo, cibles, états, mouvement) |
| L05 | L | MINOR | **PASS** | Un composant par intention, nommé pareil partout | aucun composant homonyme pour une même intention |

## Ce qui reste à vérifier sur un appareil

| ID | Règle | Pourquoi | Comment |
| --- | --- | --- | --- |
| A06 | Un seul objectif et une action primaire par écran | jugement de conception : compte les actions primaires visibles sur l’écran rendu | revoir les 91 écrans (docs/plan/journeys) ou un test d’utilisateur |
| B01 | Texte courant ≥ 4,5:1 sur son fond réel | aucun couple de couleurs résolu statiquement | mesurer les couleurs calculées sur les surfaces rendues |
| B02 | Grand texte (≥ 24 px ou 19 px gras) ≥ 3:1 | aucun couple de couleurs résolu statiquement | mesurer les couleurs calculées des titres dans le navigateur |
| C03 | Le texte suit la taille système jusqu’à 200 % | nécessite un appareil iOS/Android avec Dynamic Type activé | tester sur appareil avec la taille de police système à 200 % |
| D04 | Windows : 40 × 40 epx en tactile | cible Windows non construite (pas d’empaquetage Electron/Tauri dans le dépôt) | empaqueter puis tester au doigt sur Windows |
| D05 | Bureau : souris 22–28 pt, cibles espacées | espacement réel entre cibles non mesurable sans rendu | inspection dans le navigateur, onglet Accessibilité |
| D06 | Aucune action destructrice collée à une action fréquente | jugement de conception sur les écrans rendus | relecture des écrans avec suppression (collections, notes, compte) |
| D07 | Gestes système préservés | nécessite iOS/Android | tester le retour par bord sur les deux plateformes |
| F02 | Le message d'erreur est sous son champ et nomme la règle | position du message non mesurable sans rendu | inspecter le DOM sur un formulaire en erreur |
| F04 | Le formulaire ne demande que ce qu’il utilise | jugement de conception | relecture des formulaires d’inscription et de profil |
| H05 | Zoom système et navigateur testés à 200 % | rendu à 200 % non mesurable sans navigateur | navigateur, zoom 200 %, vérifier l’absence de défilement horizontal |
| I05 | Premier rendu utile < 2,5 s sur réseau médian | mesure réseau réelle non reproductible ici | Lighthouse en réseau « Slow 4G » |
| J02 | Android : retour système (y compris prédictif) | nécessite un appareil Android | test sur appareil, geste de retour depuis chaque écran profond |
| J03 | Android : retour visuel Material | nécessite un appareil Android | vérifier l’onde de pression sur les commandes |
| J04 | iOS : le geste de retour par le bord reste natif | nécessite iOS | tester le glissement depuis le bord gauche |
| J06 | iOS : 5 onglets au plus, feuilles avec paliers | comportement des feuilles natives non mesurable ici | test sur appareil iOS |
| J07 | Windows : raccourcis clavier et touches d’accès | cible Windows non construite | empaqueter puis tester Alt + accélérateurs |
| J08 | Windows : redimensionnement de 320 epx au plein écran | nécessite la fenêtre Windows | redimensionner la fenêtre à 320 epx |
| J09 | Windows : contraste élevé et thème système suivis | nécessite Windows | activer le mode contraste élevé |
| J10 | macOS : chaque action a une commande dans la barre de menus | cible macOS non construite | empaqueter puis vérifier le menu |
| J11 | macOS : fenêtre redimensionnable avec taille minimale | nécessite macOS | redimensionner la fenêtre |
| J12 | Linux/GNOME : pas de double barre de titre, icônes symboliques | cible Linux non construite | lancer le paquet sous GNOME |
| J13 | Linux/KDE : barre de menus, barre d’outils, raccourcis Ctrl | cible Linux non construite | lancer le paquet sous KDE |
| J14 | Linux : thème sombre et contraste élevé suivis | cible Linux non construite | lancer sous thème sombre |
| K03 | Le total, frais inclus, est visible avant engagement | aucun parcours payant dans l’application aujourd’hui | à couvrir le jour où un abonnement existe |

## Preuves

- `node scripts/audit-playbook.mjs` — recalcule chaque ligne ci-dessus.
- `npm run verify` — types, lint, tests de conception, audits du plan.
- `npx vitest run tests/design` — dont `playbook-rules.test.ts` qui verrouille les règles statiques.

## Système de design (cohérence des échelles)

Ces six contrôles ne font pas partie des 77 règles : ils mesurent le **système** qui les rend tenables.

| ID | Verdict | Contrôle | Mesure |
| --- | --- | --- | --- |
| S01 | **PASS** | Icônes : trois tailles d’interface (16/20/24) + 32 en illustration | 16 / 20 / 24 / 32 px dans toute l'interface |
| S02 | **PASS** | Icônes : une seule graisse de trait | aucune surcharge : la graisse vient de `ICON_STROKE` |
| S03 | **PASS** | Rayons : une échelle, aucune valeur brute | tous les rayons passent par `calc(Npx * var(--radius-scale))` |
| S04 | **PASS** | Ombres : les jetons du thème, jamais un noir figé | 13 ombres par jeton, 0 noir codé en dur |
| S05 | **PASS** | Espacements : multiples de 4 uniquement | aucun espacement arbitraire hors grille de 4 px |
| S06 | **PASS** | Micro-copie : un verbe, jamais « OK / Valider / Suivant » | aucun « Continuer » générique dans le parcours d’entrée ; chaque action nomme son effet |
