# Prompt pour Claude Code — Interfaces HTML desktop et mobile VersyFlow

> Prompt à copier tel quel dans Claude Code, à la racine du dépôt `VersyFlow`.
> Objectif : produire des maquettes HTML statiques (desktop et mobile) fidèles au design system,
> sans toucher au code de l'application. La fonctionnalité Verse Moments viendra ensuite.

---

## Prompt

Tu travailles dans le dépôt VersyFlow (React 18, Vite, Ionic/Capacitor, Tailwind). Ta tâche : **créer des maquettes HTML statiques, desktop et mobile, de l'interface VersyFlow**, en appliquant son design system. Ne modifie ni `src/`, ni `app/`, ni les tests. Travaille uniquement dans `docs/ui-prototypes/`.

### 1. Lis d'abord la source de vérité

- `AGENTS.md` : règles du dépôt (100 % frontend, pas de backend, règles d'écran et playbook UX).
- `src/theme/resolve-theme.ts` et `src/theme/` : le thème par défaut est **`lara-red`** (Inter pour le texte, Noto Serif Georgian, JetBrains Mono ; rayon 0.5rem ; primaire rouge oklch(0.6370 0.2370 25.3310)). Utilise ces valeurs, pas celles de `docs/07-design-tokens.md`, qui sont plus anciennes (palette rose).
- `docs/31-ui-rulebook.md` : règles UI.
- `docs/37-finition-premium.md` : règles de finition, en particulier **aucun emoji dans l'interface**, aucun rayon littéral (utilise les variables), anneau de focus visible sur tout élément interactif, cibles tactiles d'au moins 40 px, `prefers-reduced-motion` respecté, état désactivé unique.
- `docs/36-theme-adaptive-screens.md` : comportement des écrans selon le thème.
- Breakpoints : rail intermédiaire dès 768 px, coquille bureau dès 1100 px, navigation mobile en dessous.
- Données de démonstration : `data/bible/lsg.json` (Louis Segond 1910). Utilise uniquement des textes de ce fichier. Ne recopie pas le corpus.

Si la commande `npx -y modern-web-guidance@latest search "<2-5 mots>"` est disponible, consulte-la avant de coder les dialogues, formulaires et dates, comme demandé dans `AGENTS.md`.

### 2. Écrans à produire

Chaque écran existe en deux versions : **desktop** (≥ 1100 px) et **mobile** (≤ 390 px, avec navigation basse).

1. **Accueil** : verset du jour, série en cours, rappel de révision du jour, accès rapide à la mémorisation.
2. **Lecture** : texte d'un chapitre (LSG 1910), typographie de lecture confortable, titres de chapitre, actions discrètes (noter, mémoriser un verset).
3. **Session de mémorisation** : un verset à réciter, zone de saisie du rappel, bouton de vérification, retour de comparaison (mots justes, mots manquants), notation de difficulté (à revoir, difficile, bon, facile).
4. **Progrès** : courbe de rétention simple, calendrier d'assiduité, versets fragiles, jalons.
5. **Réglages** : thème (clair/sombre, échantillons de thèmes), langue, rappels, sauvegarde.

Pour chaque écran, prévois les états : vide, chargement (bloc `aria-hidden` avec texte annoncé), erreur, désactivé.

### 3. Contraintes techniques des fichiers

- Un fichier HTML autonome par écran et par format, par exemple `docs/ui-prototypes/desktop/accueil.html` et `docs/ui-prototypes/mobile/accueil.html`.
- Un seul fichier CSS partagé : `docs/ui-prototypes/shared/tokens.css`, avec les variables de couleur, typographie, rayons, espacements et ombres du thème `lara-red`. Les écrans n'utilisent que ces variables.
- Pas de framework, pas de CDN, pas de dépendance externe. Les polices sont référencées par leur nom système avec des replis. Pas d'images distantes.
- HTML sémantique : `header`, `nav`, `main`, `section` avec titre, boutons en `<button>`, liens en `<a>`. Une seule `h1` par page.
- Accessibilité : contrastes d'au moins 4,5:1 (vérifie les paires texte/surface), focus visible, libellés sur les icônes, navigation au clavier.
- Couleur non seule à porter le sens (WCAG 1.4.1) : « à revoir / difficile / bon / facile » et le retour de comparaison (mots justes / manquants) ont un libellé textuel, et une icône SVG si utile, en plus de la couleur.
- Valeurs littérales : dans les écrans, aucune valeur en dur pour couleurs, rayons, espacements (px, rem) et tailles de police. Tout passe par `tokens.css`. Seule exception : les points de rupture des media queries.
- Icônes : SVG inline uniquement. Pas d'emoji, ni de caractère pictographique, ni de symbole en texte (✓, ✗, ⇄, ✎).
- `oklch()` dans `tokens.css` : chaque couleur oklch est suivie d'un repli hexadécimal calculé à partir de la même couleur, pour les navigateurs anciens.
- Mode sombre : un bouton ou une classe sur `<html>` qui bascule les variables. Aucun script ne doit dépendre d'un réseau.
- Fichier `docs/ui-prototypes/README.md` qui liste les écrans, les breakpoints et la manière d'ouvrir les pages (double-clic ou serveur statique).

### 4. Vérifications avant de rendre la main

- Ouvre chaque page dans un navigateur headless si possible, ou valide au moins la structure HTML.
- Aucun emoji ni symbole : `grep -P '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}\x{2190}-\x{21FF}\x{FE0F}]' -r docs/ui-prototypes` ne doit rien retourner.
- Calcule le ratio WCAG de chaque paire texte/fond principale et liste-les dans le README des prototypes (paire, ratio, verdict). Une affirmation de conformité sans chiffres ne suffit pas.
- Si `npx -y modern-web-guidance@latest` est indisponible, indique « skill non consulté » dans ta réponse et continue : la validation HTML et ces vérifications suffisent. Ne bloque pas.
- Vérifie qu'aucun fichier hors de `docs/ui-prototypes/` n'a été modifié (`git status`).

### 5. Livrable

Commit sur la branche courante, message `docs(ui): maquettes HTML desktop et mobile du design system`, puis pousse sur `origin` **sur la même branche uniquement**. Dans ta réponse, donne : la liste des fichiers créés, les écrans couverts, les écarts constatés entre `docs/07-design-tokens.md` et `src/theme/`, et tout point que tu n'as pas pu vérifier.

Ne crée aucune fonctionnalité, aucune logique métier et aucun composant React dans cette étape.
