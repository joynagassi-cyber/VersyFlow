# Verse Moments — Contrat visuel

**Statut** : proposition de cadrage. **Bloquée par le gate `VM-007`.**
**Aucun composant, jeton, style ou actif n'est créé par ce document.**
**Date** : 2026-12-19. **Commit de référence** : `3eeb6cc`.

---

## 1. Intention visuelle

Le Moment est un objet **éditorial**, pas une publicité. Le verset est le sujet ; le fond, le cadre et la marque sont au service du texte. L'écran doit ressembler au lecteur biblique existant, pas à un studio de création vidéo.

Trois conséquences :

1. **Le texte vient avant le décor.** L'aperçu montre le verset en premier, le fond ensuite.
2. **Aucune couleur nouvelle.** Tout passe par les jetons du thème actif (`AGENTS.md:61-64`, `docs/design/design-tokens.md:17-33`).
3. **Aucun composant inventé quand l'existant suffit.** Le dépôt fournit déjà coquille, dialogue, boutons, états vides, squelettes et listes.

---

## 2. Contrat de composition

### 2.1 Écran ou dialogue

Deux formes sont possibles, à trancher par `VM-007-D1` :

| Forme | Usage | Avantage | Risque |
| --- | --- | --- | --- |
| Dialogue existant | H1, export rapide depuis le lecteur | Réutilise `VerseActionBar` et le dialogue Radix (`src/components/bible/VerseActionBar.tsx:1241-1253`) | Peu de place pour un aperçu 9:16 et des réglages |
| Écran dédié | H1 ou H2, composition plus riche | Aperçu large, explications, états complets | Nouvelle route, nouveau squelette, plus de surface à revoir |

Le choix n'est pas fait. Les deux formes doivent respecter la même hiérarchie.

### 2.2 Hiérarchie des zones

```
┌──────────────────────────────────────────────┐
│ En-tête de coquille : retour + h1 unique     │  FullScreenPage (h1) / DialogTitle (h2)
├──────────────────────────────────────────────┤
│ Aperçu du Moment                             │  zone dominante
│  - texte du verset (serif)                   │
│  - référence + code de traduction            │
│  - attribution de licence / crédit           │
├──────────────────────────────────────────────┤
│ Réglages secondaires                         │  fond, format (si décidé)
│  - choix du fond                             │
│  - explication de la limite éventuelle       │
├──────────────────────────────────────────────┤
│ Actions                                      │
│  - secondaire : Fermer                       │
│  - primaire : Enregistrer                    │  une seule action primaire
└──────────────────────────────────────────────┘
```

Règles :

- **Un seul objectif** : produire un aperçu fidèle et l'enregistrer (`AGENTS.md:46-47`).
- **Une seule action primaire** : « Enregistrer ». « Partager » et « Publier » ne sont pas des actions primaires.
- **Aucune action destructrice collée à l'action fréquente** (`AGENTS.md:68`).
- **L'attribution n'est jamais dans un menu caché.** Elle est visible dans l'aperçu ou juste dessous.

### 2.3 Ce que l'aperçu doit montrer

| Élément | Obligatoire | Source |
| --- | --- | --- |
| Texte intégral du verset | Oui | Principe éditorial ; texte local `src/services/bible-text-service.ts:1-23` |
| Référence (livre, chapitre, verset) | Oui | Export existant `src/components/bible/VerseActionBar.tsx:677` |
| Code de traduction | Oui | Export existant `src/components/bible/VerseActionBar.tsx:677` |
| Mention de licence si requise | Oui | `src/components/bible/VerseActionBar.tsx:111-117`, `:679-684` |
| Crédit du fond si photo | Oui, si le crédit est vérifié | `src/components/bible/verse-image-backgrounds.ts:59` — **à corriger avant publication** |
| Nom de l'application | Oui, discret | Export existant `src/components/bible/VerseActionBar.tsx:636` |
| Compteur, date, série, classement | Non | Aucune source ; ne pas inventer |

---

## 3. Composants existants à réutiliser

| Composant | Chemin | Rôle dans le Moment | Contrainte |
| --- | --- | --- | --- |
| `FullScreenPage` | `src/components/layout/FullScreenPage.tsx:33-99` | Coquille d'écran profond, `h1` unique, colonne de lecture | Ne pas recréer un en-tête |
| `EmptyState` | `src/components/ui/EmptyState.tsx:47-91` | État vide avec une seule action | Le titre est un `h3` ; dans un écran sans `h2`, prévoir un `h2` de section ou une variante, pour ne pas sauter un niveau |
| `SkeletonPage` / `ScreenSkeletons` | `src/components/ui/ScreenSkeletons.tsx:1-80` | Attente à la forme de l'aperçu | Pas de spinner plein écran |
| `RouteFallback` | `src/components/ui/RouteSkeletons.tsx:119-137` | Repli de route paresseuse | La route d'aperçu doit être classée dans une famille (`form` par défaut) |
| `Dialog` / `DialogContent` | `src/components/ui/dialog.tsx:19-60` | Focus captif, Échap, restitution du focus | Réutiliser, ne pas réimplémenter |
| `Button` | `src/components/ui/button.tsx` | Action primaire et secondaire | Libellé explicite, état `disabled` expliqué |
| `DuoIcon` / icônes Solar | `src/components/ui/DuoIcon.tsx`, `src/components/ui/solar-icons.ts` | Iconographie | Une seule famille d'icônes |
| `InsetGroup` | `src/components/ui/InsetGroup.tsx:7` | Grouper des réglages | Sections nommées, pas de cartes empilées |
| `ListItem` | `src/components/ui/ListItem.tsx:22` | Choix de fond ou de format | Cible tactile suffisante |
| `Chip` | `src/components/ui/Chip.tsx:14` | Formats ou filtres secondaires | Ne pas l'utiliser pour l'action primaire |
| `Switch` | `src/components/ui/Switch.tsx:35` | Option binaire (si une seule) | Nom accessible et état annoncé |

**Interdit** : créer un second système de boutons, un second dialogue, un second état vide, ou un second squelette. Le dépôt a déjà consolidé ces primitives (`src/components/ui/EmptyState.tsx:31-46`).

---

## 4. Jetons

### 4.1 Jetons de thème

| Jeton | Usage | Source |
| --- | --- | --- |
| `--background`, `--foreground`, `--card`, `--primary`, `--ring`, `--accent`, `--tint` | Contrat de base du preset | `docs/design/design-tokens.md:21-23` |
| `--color-*` | Pont de compatibilité pour les classes Tailwind existantes | `docs/design/design-tokens.md:23-29` |
| `--surface`, `--bg` | Fond de l'aperçu et du rendu Canvas | Lus par l'export `src/components/bible/VerseActionBar.tsx:574-580` |
| `--tx` | Encre du texte | `src/components/bible/VerseActionBar.tsx:581-583` |
| `--mut` | Texte secondaire | `src/components/bible/VerseActionBar.tsx:584-587` |
| `--bd` | Filets et bordures | `src/components/bible/VerseActionBar.tsx:588-591` |
| `--verse-photo-ink`, `--verse-photo-muted` | Encre sur photo | `src/components/bible/VerseActionBar.tsx:592-593` |
| `--verse-photo-scrim-top`, `--verse-photo-scrim-bottom` | Voile de lisibilité sur photo | `src/components/bible/VerseActionBar.tsx:594-595` |
| `--reading-width`, `--reading-wide` | Mesure de colonne | `src/styles/globals.css:1010-1028` |

### 4.2 Règles

- **Aucune couleur littérale** dans un écran ou un composant (`AGENTS.md:61-64`, règle L01). Le seul endroit où une couleur littérale est tolérée est un script de génération ou un test de contraste, pas un écran.
- **Aucun `text-[Npx]`** dans un écran (`AGENTS.md:59`).
- **Le contraste est mesuré, pas supposé.** Le dépôt publie ses corrections de contraste et son pire ratio (`docs/design/design-tokens.md:57-69`). Un nouveau fond photo doit être vérifié avec le voile prévu.
- **L'information n'est jamais portée par la couleur seule** (`AGENTS.md:63-64`, règle B04). Un état « prêt », « en cours », « échec » a un texte ou une icône.

---

## 5. Typographie

| Usage | Choix | Source |
| --- | --- | --- |
| Texte biblique | Serif de lecture ; l'export utilise `Lora, Georgia, serif` | `src/components/bible/VerseActionBar.tsx:666` |
| Interface | Sans-serif du thème | `src/main.tsx:53-56` (Inter, polices auto-hébergées) |
| Titre d'écran | Serif de la coquille, `clamp(20px, 2.2vw, 24px)` | `src/styles/globals.css:2392` |
| Texte courant | Taille du thème, pas de valeur littérale | `AGENTS.md:57-59` |
| Mesure de lecture | 45 à 80 caractères par ligne | `AGENTS.md:57-59` |
| Micro-libellé | Pas sous 12 px à l'échelle par défaut | `AGENTS.md:57-58` |

**Ne pas inventer** : une nouvelle police, une taille littérale, un effet de lettrage décoratif, un dégradé de texte. Le catalogue de polices existe déjà (`src/theme/theme-fonts.ts`, cité dans `docs/design/design-tokens.md:112-114`) ; un Moment suit le thème actif, il n'impose pas sa police.

---

## 6. Couleur et contraste

- Le fond « Sobre » est un dégradé de surfaces du thème, pas une couleur fixe (`src/styles/globals.css:4009-4023`).
- Le fond photo est couvert d'un voile (`--verse-photo-scrim-*`) pour garantir la lisibilité (`src/components/bible/VerseActionBar.tsx:606-615`).
- L'encre sur photo utilise `--verse-photo-ink` et `--verse-photo-muted`, avec repli sur l'encre du thème (`src/components/bible/VerseActionBar.tsx:592-593`).
- Le contraste minimum est 4,5:1 pour le corps, 3:1 pour le grand texte, les icônes et l'anneau de focus (`AGENTS.md:62-64`).
- **Un fond photo ne doit pas être accepté sur la seule foi de l'aperçu.** Il faut mesurer le contraste du texte sur la zone réellement couverte par le voile. Le dépôt sait le faire pour les presets (`docs/design/design-tokens.md:57-69`) ; le faire pour chaque photo est un travail séparé.

---

## 7. Responsive

| Largeur | Comportement attendu | Source |
| --- | --- | --- |
| 320 px | Aperçu 9:16 contenu dans la largeur, commandes empilées, aucun débordement | `AGENTS.md:83-84` (zoom, largeur) |
| 390 px | Format mobile de référence, aperçu confortable, actions de 48 px | `scripts/design/audit-playbook-browser.cjs:31` (largeurs de balayage) |
| 768 px | Tablette : aperçu et réglages côte à côte si la place le permet, sinon empilés | `docs/design/design-tokens.md:120-122` (tablette non tranchée) |
| 1024 px | Colonne de lecture bornée | `src/styles/globals.css:1021-1027` |
| 1440 px | Aperçu à taille utile, pas étiré ; réglages dans une colonne secondaire | `src/styles/globals.css:1021-1027` |
| 1920 px | Même colonne bornée, pas de contenu pleine largeur | `src/styles/globals.css:1021-1027` |

Règles :

- **Aucun défilement horizontal** à aucune largeur, y compris à 200 % de zoom (`AGENTS.md:83-84`).
- **L'aperçu garde son ratio.** Un cadre 9:16 ne doit pas être étiré pour remplir une colonne.
- **Les commandes restent accessibles** quand l'aperçu est haut : l'action primaire ne doit pas être repoussée hors de l'écran sans défilement.
- **La tablette 768–1023 px n'est pas tranchée** dans le dépôt (`docs/design/design-tokens.md:120-122`). Ne pas inventer un comportement définitif ; le documenter comme ouvert.

---

## 8. Mouvement

| Sujet | Règle | Source |
| --- | --- | --- |
| Horloge de page | 400 ms, courbe commune | `src/design/motion-tokens.ts:9-18` |
| Apparition du squelette | Pas avant 200 ms ; présence minimale 400 ms | `src/design/motion-tokens.ts:13-17` |
| Cascade des sections | 0/40/80 ms, fin dans la même fenêtre | `docs/design/CHARGEMENTS-MOTION.md:5-9` |
| Révélation | Courbe dédiée, 480 ms | `src/design/motion-tokens.ts:48-53` |
| Mouvement réduit | Toutes les animations sont coupées | `AGENTS.md:78-81`, `docs/design/design-tokens.md:45-49` |
| Boucle infinie | Seul le balayage du squelette est admis | `AGENTS.md:78-81` |

**Ne pas inventer** : une animation de « particules », un zoom lent, un effet de brillance, une boucle de fond, un confetti. Le Moment est un objet calme ; l'animation sert l'attente et la transition, pas la démonstration.

---

## 9. Ce qui ne doit pas être inventé

| Interdit | Raison | Source |
| --- | --- | --- |
| Une sixième entrée de navigation principale | Le plafond est cinq, déjà atteint | `AGENTS.md:46-47`, `src/store/ui-store.ts:84-113` |
| Une nouvelle couleur, un nouveau dégradé, une nouvelle police | Le thème est un contrat | `AGENTS.md:61-64`, `docs/design/design-tokens.md:17-33` |
| Un compteur de « Moments créés », une série, un classement | Aucune source, aucune règle métier | `AGENTS.md:86-88` (K02) |
| Un bouton « Publier sur YouTube » fonctionnel avant décision | Aucune conformité, aucun backend, aucun secret autorisé | `AGENTS.md:25-32`, §1.2 du cycle brief |
| Une musique, une voix, un effet sonore | Aucun actif audio, aucun droit vérifié | §1.2 du cycle brief |
| Un crédit « Unsplash » non vérifié | La provenance est contradictoire | `docs/design/photo-themes.md:7-17`, `docs/design/theme-provenance.json:4-7` |
| Une URL Unsplash directe présentée comme « sans réseau » | Elle charge une image distante en mode live | `src/components/bible/verse-image-backgrounds.ts:79-116`, `src/components/bible/VerseActionBar.tsx:1362-1374` |
| Une promesse de portée, de rétention ou de revenu | Interdit par le playbook | `AGENTS.md:86-88` (G04) |
| Un état de succès avant le téléchargement réel | Le dépôt ne montre le toast qu'après le clic | `src/components/bible/VerseActionBar.tsx:707-713` |
| Un aperçu carré présenté comme « story » | Le registre ne contient que `square` | `src/components/bible/VerseActionBar.tsx:78-85` |
| Un aperçu 9:16 sans règle CSS dédiée | `.verse-image-card` est `aspect-ratio: 1 / 1` | `src/styles/globals.css:4009-4010` |

---

## 10. Écarts visuels connus à traiter après le gate

Ces écarts sont documentés pour éviter de croire que le format `story` est déjà prêt.

| Écart | Preuve | Impact |
| --- | --- | --- |
| Le registre ne contient que `square` | `src/components/bible/VerseActionBar.tsx:78-85` | Aucun format `story` sélectionnable aujourd'hui |
| Le commentaire dit `story` extensible, mais aucun code de format ne l'ajoute | `src/components/bible/VerseActionBar.tsx:75-76` | Le commentaire est une intention, pas une preuve |
| La carte d'aperçu est carrée | `src/styles/globals.css:4009-4010` | Un aperçu 9:16 nécessitera une règle dédiée |
| Aucune règle CSS ne lit `data-format` | `grep -n "data-format" src/styles/globals.css` → aucun résultat | L'attribut est posé mais pas exploité |
| Le résolveur d'image connaît `story` | `src/components/bible/verse-image-backgrounds.ts:118-126` | Seul le choix du portrait est prêt |
| Le crédit est codé « Unsplash » | `src/components/bible/verse-image-backgrounds.ts:59`, `:111` | Risque de crédit faux |
| Le format d'image exporté est PNG | `src/components/bible/VerseActionBar.tsx:693` | Le WebP/JPEG n'est pas proposé |
| La doc dit `public/themes` non versionné, alors qu'il l'est | `docs/design/design-tokens.md:127-128` contre `.gitignore:160-161` et `git ls-files public/themes \| wc -l` → `138` | La preuve navigateur peut compter sur les visuels dans un clone neuf ; la doc est à corriger |

---

## 11. Maquette textuelle (proposition, non contractuelle)

```
┌─────────────────────────────────────┐
│ ‹  Créer un Moment                  │  h1 unique
├─────────────────────────────────────┤
│                                     │
│   ┌───────────────────────────┐     │
│   │  VERSYFLOW                │     │
│   │                           │     │
│   │  « Car Dieu a tant aimé   │     │  9:16
│   │  le monde qu'il a donné   │     │
│   │  son Fils unique… »       │     │
│   │                           │     │
│   │  Jean 3:16 · LSG          │     │
│   │  Crédit du fond           │     │
│   └───────────────────────────┘     │
│                                     │
��   Fond :  [Sobre] [Photos] [Importer] │
│                                     │
│   [ Fermer ]        [ Enregistrer ] │  une seule primaire
└─────────────────────────────────────┘
```

Cette maquette ne fixe ni la route, ni le format exact, ni le libellé. Elle fixe l'ordre : **titre, aperçu, attribution, réglages, action primaire**.

---

## 12. Checklist de revue visuelle

À utiliser après implémentation, pas avant.

- [ ] Un seul `h1`, aucun niveau sauté.
- [ ] Le texte du verset est intégral et identique à la source.
- [ ] La référence et le code de traduction sont visibles.
- [ ] L'attribution est visible et exacte.
- [ ] Aucune couleur littérale, aucun `text-[Npx]`.
- [ ] Les cibles font au moins 24 px, 44 px `pointer: coarse`, 48 px Android.
- [ ] Le focus est visible sur chaque commande.
- [ ] Échap ferme la surface superposée et rend le focus.
- [ ] Aucun débordement horizontal à 320, 390, 768, 1440 et 1920 px.
- [ ] Aucun débordement à 200 % de zoom.
- [ ] En RTL, la mise en page reste logique.
- [ ] En mouvement réduit, aucune animation de plus de 400 ms.
- [ ] Le succès n'est annoncé qu'après le téléchargement.
- [ ] Aucun chiffre ou promesse sans source.
- [ ] Aucune requête externe en mode mock.
