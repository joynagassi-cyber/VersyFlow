# Verse Moments — Expérience utilisateur

**Statut** : proposition de cadrage. **Bloquée par le gate `VM-007`.**
**Aucune interface n'est implémentée par ce document.**
**Date** : 2026-12-19. **Commit de référence** : `3eeb6cc`.

---

## 1. Principe d'expérience

Un Moment part d'un verset déjà lu, pas d'un catalogue à parcourir. L'utilisateur doit voir **le texte exact**, **sa référence**, **sa traduction** et **son attribution** avant de décider quoi que ce soit. L'aperçu est le contrat : ce qui est montré est ce qui sera exporté. Aucun écran ne promet un envoi, une publication ou un résultat qui n'a pas eu lieu.

Ce principe découle de trois règles du dépôt :

- un seul objectif et une seule action primaire par écran (`AGENTS.md:46-47`) ;
- cinq états obligatoires avant de dire un écran fini (`AGENTS.md:49-55`) ;
- aucune promesse que l'application ne tient pas (`AGENTS.md:86-88`).

---

## 2. Entrées et sorties

### 2.1 Entrée existante

L'entrée naturelle est la **barre d'actions du lecteur biblique**, après sélection d'un ou plusieurs versets. Cette barre expose déjà les actions `highlight`, `copy`, `note`, `tag`, `compare`, `favorite`, `image`, `share` (`src/components/bible/VerseActionBar.tsx:901-987`). L'action `image` ouvre un dialogue d'aperçu (`src/components/bible/VerseActionBar.tsx:1241-1253`).

Deux possibilités sont à trancher par `VM-007-D1` :

- **H1** : enrichir le dialogue d'image existant avec un format `story` et une action d'enregistrement.
- **H2** : ouvrir un écran dédié de composition de Moment, puis éventuellement un écran de publication.

Dans les deux cas, **aucune sixième entrée de navigation principale** n'est créée : les cinq onglets sont déjà occupés par Accueil, Mémorisation, Bible, Stats et Réglages (`src/store/ui-store.ts:84-113`), et le playbook plafonne la barre principale à cinq entrées (`AGENTS.md:46-47`).

### 2.2 Sortie

| Hypothèse | Sortie | Statut |
| --- | --- | --- |
| H1 — image | Un fichier image vertical téléchargé sur l'appareil, avec texte, référence, traduction et attribution | À valider |
| H2 — vidéo locale | Un fichier vidéo vertical téléchargé sur l'appareil, avec sous-titres ou transcription | À valider |
| H2 — publication YouTube | Rien n'est promis tant que `VM-007-D3/D4/D5` ne sont pas tranchés | **Interdit avant gate** |

**Aucune sortie n'est appelée « Moment publié » tant qu'aucune publication n'a eu lieu.** L'écran de succès dit ce qui s'est réellement passé : « Image enregistrée » ou « Fichier enregistré », jamais « Publié sur YouTube ».

---

## 3. Parcours principal — tronc commun

Le parcours ci-dessous est valable pour H1 et H2. Les étapes marquées **[H1]** ou **[H2]** ne s'appliquent qu'à l'hypothèse correspondante.

### Étape 1 — Sélectionner un verset

- L'utilisateur sélectionne un verset dans le lecteur.
- La barre d'actions existante apparaît (`src/components/bible/VerseActionBar.tsx:901-987`).
- L'action d'entrée est nommée explicitement. Si H1 : « Image » existe déjà (`src/components/bible/VerseActionBar.tsx:968-980`). Si H2 : une action distincte est nécessaire, avec un libellé qui ne promet pas une publication.

**État vide impossible ici** : sans sélection, la barre n'est pas montée. Si l'écran est ouvert directement par URL sans contexte, voir §5.1.

### Étape 2 — Ouvrir l'aperçu

- Si c'est un écran dédié, la coquille porte **un seul `h1`** : « Créer un Moment ». Si c'est un dialogue, le titre du dialogue est un `h2` et l'écran conserve son `h1` ; un dialogue ne crée jamais un second `h1`.
- Le texte du verset est affiché **en entier**, dans la traduction active. Il n'est pas tronqué dans l'aperçu.
- La référence et le code de traduction sont affichés.
- L'attribution de licence est affichée si la traduction n'est pas `VERIFIED_FREE` (`src/components/bible/VerseActionBar.tsx:111-117`). Aujourd'hui, seule la LSG est livrée et elle est `VERIFIED_FREE` (`src/domains/bible/registry.ts:218-228`).

### Étape 3 — Choisir le fond (si H1 image)

Le dialogue existant propose trois sources : « Sobre », une photo du catalogue local, ou un import personnel (`src/components/bible/VerseActionBar.tsx:1298-1338`). Le choix du fond ne doit jamais masquer le texte ni l'attribution.

**Contrainte de provenance** : le crédit affiché est aujourd'hui codé « Unsplash » (`src/components/bible/verse-image-backgrounds.ts:59`), alors que la documentation du lot photo dit que les images ont été régénérées par génération d'images (`docs/design/photo-themes.md:7-17`) et que la provenance générée dit « Unsplash License » (`docs/design/theme-provenance.json:4-7`). **Cette contradiction doit être résolue avant tout export publiable** (`VM-007-D7`). L'UX ne doit pas afficher un crédit qui n'est pas vérifié.

**Exception réseau existante** : le dialogue accepte aussi une URL directe `images.unsplash.com` ou `plus.unsplash.com` (`src/components/bible/verse-image-backgrounds.ts:79-116`, bouton `src/components/bible/VerseActionBar.tsx:1362-1374`). Cette option charge une image depuis un serveur distant en mode live ; elle est bloquée par le garde-fou en mode mock (`src/dev/network-guard.ts:114-128`). Le Moment ne doit pas hériter silencieusement de cette exception : soit l'URL directe est exclue, soit elle est explicitement consentie et documentée (`VM-007-D7`).

### Étape 4 — Prévisualiser au format cible

- **[H1]** L'aperçu est vertical, au ratio 9:16, largeur de référence 1080, hauteur 1920. Le moteur existant déclare ce format extensible sans réécriture (`src/components/bible/VerseActionBar.tsx:75-76`).
- **[H2]** L'aperçu vidéo montre la première image, la durée réelle et un contrôle de lecture. Aucune lecture automatique avec son.

### Étape 5 — Enregistrer

- L'action primaire est « Enregistrer » (libellé existant : `t('common.save', 'Enregistrer')`, `src/components/bible/VerseActionBar.tsx:1418`).
- Pendant l'export, l'action est désactivée et l'attente est annoncée. Le code existant verrouille déjà la double soumission avec `imageExporting` (`src/components/bible/VerseActionBar.tsx:560-562`).
- Le succès n'est annoncé qu'après le téléchargement effectif (`src/components/bible/VerseActionBar.tsx:707-713`).
- **[H2]** Si un upload est un jour autorisé, il doit être une action **distincte**, avec un consentement explicite et un état de progression réel. Il ne peut pas être le comportement par défaut de « Enregistrer ».

### Étape 6 — Après l'enregistrement

- L'utilisateur peut fermer l'aperçu et revenir au lecteur.
- Le verset et la sélection restent disponibles ; l'export ne modifie pas les données de mémorisation.
- Aucun compteur, aucune série, aucun classement n'est incrémenté par un export. Le dépôt ne contient aucune règle de ce type, et en inventer une serait une promesse produit non fondée.

---

## 4. Branches conditionnelles

### 4.1 Si H1 — image story

Le tronc commun suffit. La seule différence avec l'export carré existant est le format et la mise en page :

- 1080 × 1920, marges sûres, texte lisible, attribution en pied.
- Le résolveur d'image sait déjà choisir un portrait quand le format vaut `story` (`src/components/bible/verse-image-backgrounds.ts:118-126`).
- Le téléchargement produit un PNG ou un WebP. Le format exact est une décision technique (`VM-007-D2`), pas une promesse UX.

### 4.2 Si H2 — vidéo locale

Ajouter au tronc commun :

- une durée courte et **réelle**, affichée avant l'export ;
- un contrôle lecture/pause, pas d'autoplay ;
- des sous-titres ou une transcription téléchargeable ;
- un état « rendu en cours » avec progression réelle, pas un spinner indéterminé ;
- une limite de durée et de taille annoncée avant l'export.

Aucune musique, aucune voix, aucun effet sonore n'est ajouté sans décision de droits (`VM-007-D8`). Le dépôt ne contient aucun actif audio (0 fichier ; voir `00-cycle-brief.md` §1.2).

### 4.3 Si H2 — publication YouTube

Cette branche **n'est pas décrite comme un parcours utilisateur** dans ce cycle. Elle dépend de décisions qui n'existent pas :

- quel compte, quel canal, quel propriétaire ;
- quel niveau d'accès OAuth et où vit le secret (`AGENTS.md:32` interdit un secret côté client) ;
- quelles règles de contenu, de modération et de quota s'appliquent ;
- quel consentement et quelle conservation des données.

Le seul comportement autorisé avant ces décisions est **l'enregistrement local**. Un bouton « Publier sur YouTube » ne doit pas être maquetté comme s'il fonctionnait.

---

## 5. États

Chaque écran doit définir les cinq états avant d'être considéré fini (`AGENTS.md:49-55`). Le tableau ci-dessous décrit l'écran d'aperçu/composition. Les libellés sont des **propositions**, pas des chaînes validées.

### 5.1 Vide

| Élément | Proposition |
| --- | --- |
| Déclencheur | Ouverture directe de la route sans `bookId`, `chapter` ou `verse`, ou sélection vide |
| Message | « Aucun verset sélectionné. » |
| Explication | « Choisissez un verset dans la Bible pour créer un Moment. » |
| Action unique | « Choisir un verset » → retour au lecteur |
| Composant | `EmptyState` (`src/components/ui/EmptyState.tsx:47-91`) |
| Interdit | Afficher un aperçu vide, un faux verset ou un exemple inventé |

### 5.2 Chargement

| Élément | Proposition |
| --- | --- |
| Déclencheur | Lecture du chapitre, décodage de l'image de fond, attente des polices |
| Forme | Squelette **à la forme de l'aperçu** : cadre 9:16, lignes de texte, pied d'attribution, boutons |
| Annonce | Zone `role="status"` : « Préparation de l'aperçu… » |
| Composant | `SkeletonPage` / `ScreenSkeletons` (`src/components/ui/ScreenSkeletons.tsx:1-80`) |
| Interdit | Spinner plein écran, saut de mise en page à l'arrivée du contenu |

Le code existant attend déjà `document.fonts.ready` avant de peindre (`src/components/bible/VerseActionBar.tsx:564-570`). L'état de chargement doit donc couvrir cette attente, pas la masquer.

### 5.3 Erreur

| Cas | Message | Ce qui n'est pas perdu | Action |
| --- | --- | --- | --- |
| Canvas indisponible | « L'aperçu n'a pas pu être créé sur cet appareil. » | Le verset et la sélection restent affichés | « Réessayer » |
| Police indisponible | « La police d'aperçu n'a pas pu être chargée. » | Le texte reste lisible dans la police de secours | « Réessayer » |
| Image de fond illisible | « L'image de fond n'a pas pu être chargée. » | Le fond sobre reste disponible | « Choisir un autre fond » |
| Téléchargement refusé | « Le fichier n'a pas été enregistré. » | L'aperçu reste ouvert | « Réessayer » |
| Stockage plein | « L'espace de stockage est insuffisant. » | L'aperçu reste ouvert | « Fermer » / « Choisir un fond plus léger » |

Règles :

- L'erreur dit **ce qui s'est passé**, **ce qui n'a pas été perdu**, et propose **une reprise** (`AGENTS.md:53-54`).
- Aucun message de succès ne suit une erreur. Le code existant ne montre le toast qu'après le clic de téléchargement (`src/components/bible/VerseActionBar.tsx:707-713`).
- Un `disabled` explique comment l'activer (`AGENTS.md:54-55`, règle E05).

### 5.4 Succès

| Élément | Proposition |
| --- | --- |
| Déclencheur | Le fichier a réellement été téléchargé |
| Message | « Image enregistrée » (libellé existant, `src/components/bible/VerseActionBar.tsx:713`) ou « Fichier enregistré » |
| Portée | L'écran ne dit pas où le fichier est publié, ni qu'il est sauvegardé ailleurs |
| Interdit | « Publié », « Partagé », « Envoyé » si ce n'est pas le cas |

### 5.5 Limite

| Limite | Comportement attendu |
| --- | --- |
| Verset très long | Le texte est réduit jusqu'à un plancher lisible, puis l'export est refusé avec une explication. Le code existant réduit la police de 44 à 30 px et coupe à 12 lignes (`src/components/bible/VerseActionBar.tsx:640-664`) : le Moment ne doit pas hériter d'une troncature silencieuse. |
| Référence très longue | Elle revient à la ligne ou est abrégée dans l'aperçu, mais reste complète dans l'attribution. |
| Aucun fond disponible | Le fond sobre reste toujours proposé (`src/components/bible/verse-image-backgrounds.ts:34-40`). |
| Navigateur sans téléchargement | L'écran explique la limite et propose le partage natif si disponible (`src/components/bible/VerseActionBar.tsx:497-519`). |
| Vidéo (H2) | Durée et taille maximales annoncées avant le rendu ; refus explicite au-delà. |
| Publication (H2) | Quota, taille, format et règles de la plateforme affichés avant toute action. |

Une limite n'est pas une erreur : elle est annoncée **avant** que l'utilisateur lance l'action, quand elle est prévisible.

---

## 6. Interactions

### 6.1 Pointeur et tactile

- Chaque commande a une cible d'au moins 24 × 24 px, 44 px sous `pointer: coarse`, 48 px sur Android (`AGENTS.md:66-68`).
- L'action primaire « Enregistrer » est isolée. Aucune action destructrice n'est collée à une action fréquente (`AGENTS.md:68`).
- Le choix du fond utilise des boutons avec `aria-pressed` (motif existant, `src/components/bible/VerseActionBar.tsx:1305-1335`).

### 6.2 Clavier

- La barre d'actions existante utilise un `toolbar` avec navigation par flèches et `roving tabindex` (vérifié par `tests/design/verse-action-bar-capsule.test.tsx:69-102`).
- Le dialogue d'aperçu utilise le dialogue Radix existant : focus captif, fermeture par Échap, restitution du focus au déclencheur (`src/components/bible/VerseActionBar.tsx:1241-1245`, `src/components/ui/dialog.tsx:19-60`).
- L'ordre de tabulation suit : titre → aperçu (si focusable) → choix du fond → fermer → enregistrer.
- Aucun piège de focus en dehors du dialogue. Aucun `tabindex` positif.

### 6.3 Sélection et données

- L'export ne modifie ni le statut de mémorisation, ni la file de révision, ni les statistiques.
- L'export ne crée pas de note, de tag ou de favori.
- Si l'utilisateur ferme l'aperçu, la sélection du verset reste celle du lecteur.
- Aucun identifiant de compte n'est nécessaire pour un export local.

### 6.4 Partage

- Le partage natif existant reste un partage de **texte et de lien** (`src/components/bible/VerseActionBar.tsx:497-519`). Il ne devient pas un partage de fichier sans décision explicite.
- Si un partage de fichier est ajouté, il doit utiliser l'API de partage de fichiers du navigateur et gérer l'absence de support avec un repli explicite.
- Aucun partage automatique, aucun envoi en arrière-plan.

---

## 7. Accessibilité

Le contrat ci-dessous est un **minimum**. Il ne vaut pas certification WCAG globale.

| Sujet | Exigence | Source |
| --- | --- | --- |
| Titre | Un seul `h1` par écran, porté par la coquille | `AGENTS.md:44-45`, `src/components/layout/FullScreenPage.tsx:33-99` |
| Régions | `<main>` nommé par la coquille, `<nav>` nommé par la navigation | `AGENTS.md:45-46` |
| Texte du verset | Vrai texte sélectionnable, pas une image de texte dans l'interface | Principe de lecture, `src/components/bible/VerseActionBar.tsx:1268-1283` |
| Aperçu | L'image d'aperçu porte un texte alternatif qui nomme le verset et le format ; le fond décoratif est `alt=""` | Motif existant `src/components/bible/VerseActionBar.tsx:1256-1260` |
| Commandes | Nom accessible, état pressé exposé, pas d'information par la couleur seule | `AGENTS.md:61-64` |
| Contraste | 4,5:1 pour le corps, 3:1 pour le grand texte, les icônes et l'anneau de focus | `AGENTS.md:62-64`, `docs/design/design-tokens.md:57-69` |
| Cibles | 24 px minimum, 44 px `pointer: coarse`, 48 px Android | `AGENTS.md:66-68` |
| Focus | Focus visible partout, focus déplacé après navigation sans vol | `AGENTS.md:74-76` |
| Échap | Ferme toute surface superposée | `AGENTS.md:76` |
| Mouvement | `prefers-reduced-motion` respecté ; aucune boucle infinie hors squelette | `AGENTS.md:78-81`, `src/design/motion-tokens.ts:9-18` |
| Zoom | 200 % sans perte ni défilement horizontal | `AGENTS.md:83-84` |
| RTL | Mise en page logique, pas de `left`/`right` codés en dur | `scripts/audit-playbook.mjs` (règles de direction logique), `AGENTS.md:83-84` |
| Vidéo (H2) | Sous-titres, transcription, pas d'autoplay sonore, contrôle du son | Aucune règle existante : à décider (`VM-007-D10`) |
| Publication (H2) | Le consentement n'est jamais pré-coché | `AGENTS.md:86-88` |

**Alternative textuelle d'un Moment exporté.** Une image ou une vidéo exportée n'est pas accessible par elle-même. L'écran doit fournir, à côté de l'aperçu, le texte du verset, la référence, la traduction et l'attribution, afin qu'un lecteur d'écran puisse restituer l'essentiel. Pour H2, une transcription téléchargeable est exigée avant toute publication.

---

## 8. Preuve navigateur future

**Aucune preuve navigateur n'est produite dans ce cycle.** Le plan ci-dessous définit ce qui devra être exécuté après implémentation, et ce que la preuve ne couvrira pas.

### 8.1 Environnement

- Build : `npm run build:mock`.
- Service : `npm start` (port 3000) ou `npm run preview:mock`.
- Navigateur : Chromium via Playwright, déjà utilisé par `scripts/design/audit-playbook-browser.cjs:1-9`.
- Données : mode mock, profil de démonstration, aucune donnée réelle.

### 8.2 Matrice minimale

| Axe | Valeurs |
| --- | --- |
| Largeur | 320, 390, 768, 1440, 1920 px |
| Hauteur | 844 px (mobile), 900 px (bureau) |
| Thème | clair, sombre |
| Mouvement | normal, `reducedMotion: 'reduce'` |
| Zoom | 100 %, 200 % (`html { font-size: 200% }`) |
| Langue | français (LTR), arabe (RTL) |
| Route | route d'aperçu avec un verset réel, par exemple `Jean 3:16` en LSG |

### 8.3 Assertions exigées

1. Un seul `h1` visible.
2. Aucun débordement horizontal du document à toutes les largeurs.
3. Aucune erreur JavaScript (`pageerror`) et aucune erreur console non justifiée.
4. Aucune requête d'origine différente : le garde-fou réseau doit rester silencieux (`src/dev/network-guard.ts:114-128`).
5. Le texte du verset affiché est **strictement identique** au texte source LSG du dépôt, caractère à caractère, hors guillemets typographiques ajoutés.
6. La référence et le code de traduction sont visibles.
7. L'attribution de licence est visible si la traduction l'exige.
8. L'aperçu respecte le ratio 9:16 et n'est pas étiré.
9. Le bouton « Enregistrer » est désactivé pendant l'export et redevient actif après.
10. Le téléchargement produit un fichier dont les dimensions sont 1080 × 1920 (H1) ou la durée annoncée (H2).
11. Échap ferme le dialogue et rend le focus au déclencheur.
12. La navigation au clavier atteint toutes les commandes dans un ordre logique.
13. En mouvement réduit, aucune animation d'entrée supérieure à 400 ms n'est observée.
14. À 200 %, aucun texte n'est coupé et aucun défilement horizontal n'apparaît.
15. En arabe, la mise en page ne se casse pas et les commandes restent alignées.

### 8.4 Preuves à archiver

- Captures : mobile et bureau, clair et sombre, mouvement normal et réduit.
- JSON de résultats : un fichier par campagne, avec largeur, thème, route, assertions passées/échouées.
- Fichier exporté : PNG 1080 × 1920 (H1) ou vidéo (H2), avec nom de fichier et dimensions.
- Journal réseau : aucune requête externe.
- Note explicite des limites : navigateur Chromium uniquement, pas de test VoiceOver/TalkBack, pas de test sur appareil physique, pas de certification WCAG globale.

### 8.5 Ce que la preuve ne couvrira pas

- Le rendu sur iOS/Android natif.
- Les lecteurs d'écran réels.
- Toutes les traductions et tous les thèmes.
- La conformité YouTube (aucune publication dans ce cycle).
- La qualité artistique ou « premium » du rendu : le playbook juge la lisibilité, pas le goût (`AGENTS.md:40-42`).

---

## 9. Ce qui n'est pas promis

- Aucun chiffre d'usage, de rétention, de croissance ou de revenu.
- Aucune prise en charge de YouTube avant décision et revue.
- Aucune publication automatique.
- Aucune musique, voix ou effet sonore.
- Aucune synchronisation cloud.
- Aucune garantie que le fichier exporté sera accepté par une plateforme externe.
- Aucune certification d'accessibilité globale.

---

## 10. Questions UX ouvertes

1. Le Moment est-il une **image**, une **vidéo**, ou les deux ? (`VM-007-D1`)
2. L'entrée est-elle le dialogue d'image existant ou un écran dédié ? (`VM-007-D1`)
3. Le format cible est-il uniquement 9:16, ou aussi 1:1 et 16:9 ? (`VM-007-D2`)
4. Le texte doit-il être intégral ou peut-il être tronqué pour les versets longs ? Si tronqué, comment le dire sans trahir le texte ?
5. Le fond peut-il être une image personnelle ? Si oui, quel consentement et quel stockage ?
6. L'attribution doit-elle être visible dans l'image exportée, dans l'interface, ou les deux ? (`VM-007-D7`)
7. Que doit dire l'écran si l'utilisateur n'a pas de réseau ? Le dépôt est offline-first (`docs/28-constitution.md:50-53`), mais un upload YouTube ne l'est pas.
8. Un Moment peut-il être créé sans compte ? Le dépôt est local, mais une publication exigerait une identité.
9. Quel est le comportement en RTL pour le texte biblique et pour l'interface ?
10. Quelle alternative textuelle est fournie pour une vidéo publiée ? (`VM-007-D10`)
