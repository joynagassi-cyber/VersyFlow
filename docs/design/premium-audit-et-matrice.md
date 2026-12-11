# VersyFlow — Audit Phase 0, Matrice des États & ADR « Premium » (v0.8)

Ce document consigne l’audit de Phase 0 (§10 du _Dossier « Premium »_ v0.8), la matrice complète des états par écran (§6.1) et les décisions d’architecture appliquées sur la couche de présentation.

---

## 1. Inventaire Phase 0 (polices, bibliothèques, écrans et promesse d’icône)

### 1.1 Polices et couverture multilingue

- **Voix de lecture par défaut** : `Source Serif 4` chargée au démarrage (`src/main.tsx`), rejointe par **`Literata Variable` (`opsz`)**, `Spectral`, `Lora` et `Merriweather` en chargement paresseux hors-ligne (`@fontsource` / `@fontsource-variable`), toutes épaulées par **`Noto Serif`** avant `Georgia, serif` pour couvrir le latin étendu ouest-africain (`ɖ ɛ ɔ ŋ ƒ ʋ ɣ` et tons combinants du fon, éwé, yoruba, twi).
- **Retrait des corps de lecture** : `Playfair Display` (sérif d’affichage à fort contraste) est retirée des choix de lecture continue tout en restant résolue si une préférence ancienne la référence.
- **Unification de la voix sérif (D2)** : suppression du sélecteur séparé _« Police de l’interface »_ ; l’interface reste en police système native et `--font-serif` suit automatiquement `--reading-font-family`.

### 1.2 Bibliothèques de mouvement et feuilles modales

- **Mouvement (D7, D8, D10)** : 4 jetons CSS `linear(...)` générés selon l’Annexe A (`--dur-tap: 221ms`, `--dur-standard: 331ms`, `--dur-panel: 346ms`, `--dur-reveal: 480ms`) avec repli `cubic-bezier(0.2, 0, 0, 1)` pour WebViews anciennes ; transitions inter-modes via `document.startViewTransition` (`src/lib/view-transition.ts`) ; niveaux `Système / Complet / Réduit / Aucun` + garde-fou FPS à hystérésis (`src/hooks/useMotionGuard.ts`).
- **Tiroirs bas (D9)** : `vaul` épinglé exactement en `"1.1.2"` dans `package.json` et isolé derrière `src/components/ui/Sheet.tsx`.
- **Haptique sémantique (D12)** : `src/lib/haptics.ts` (`tap`, `selection`, `success`, `warning`) branché sur `@capacitor/haptics` sur mobile natif, `navigator.vibrate` sur navigateur compatible, et désactivable dans _Apparence → Affichage_.

### 1.3 Vérification de bout en bout de l’affirmation sur l’icône d’application

Affirmation auditée :

> _« Sur mobile, modifie l’icône de l’écran d’accueil. Sur navigateur et bureau, met à jour l’icône d’onglet et la marque de l’application. »_

| Surface                 | Implémentation vérifiée                                                                                                                                                                                                                                               | Preuve automatisée                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Mobile Android**      | 33 `<activity-alias>` déclarés dans `android/app/src/main/AndroidManifest.xml` + 33 PNG `256×256` dans `drawable-nodpi` + plugin Capacitor `AppIconPlugin.kt` enregistré dans `MainActivity.kt`                                                                       | `npm run icons:check` + `tests/design/app-icons.test.ts`  |
| **Mobile iOS**          | 33 entrées `CFBundleAlternateIcons` (`@2x` `120×120` & `@3x` `180×180`) dans `ios/App/App/Info.plist` + `UIApplication.shared.setAlternateIconName` dans `AppIconPlugin.swift` via `AppBridgeViewController.swift`                                                    | `npm run icons:check` + `tests/design/app-icons.test.ts`  |
| **Mobile PWA / Web**    | Mise à jour immédiate de `link[rel="apple-touch-icon"]` et génération dynamique d’un `manifest.webmanifest` (`blob:`) pointant `192×192` et `512×512` sur l’icône choisie                                                                                             | `npm run icons:verify` (Chromium)                         |
| **Navigateur & Bureau** | Mise à jour pré-peinture (`index.html`) et à chaud (`applyAppIcon`) de `link[rel="icon"]` + `link[rel="shortcut icon"]`, et mise à jour réactive de `<AppIcon />` dans `DesktopRail`, `MobileShell`, `HamburgerMenu`, `OnboardingShell`, `welcome.tsx` et `about.tsx` | `npm run icons:verify` + `tests/design/app-icons.test.ts` |

---

## 2. Matrice des états par écran (§6.1 — D11)

Règle globale appliquée (`PAGE_MOTION.revealDelayMs = 200`, `minimumVisibleMs = 400`, balayage `.skeleton::after` différé de `700 ms` à `8 %` d’opacité et `1,6 s` de période) : **aucun squelette sous `200 ms`** — les lectures locales SQLite / JSON bundlés rendent `0` nœud `.skeleton`.

| Écran                                                | Chargement (`> 200 ms`)                                                                                 | Vide                                                                 | Prêt                                                                                                                            | Hors-ligne                                                                  | Erreur                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Accueil (`/tabs/home`)**                           | `HomeScreenSkeleton` (carte verset du jour + progression calme)                                         | Invitation sobre à ouvrir Jean 1 ou choisir un premier verset        | Verset du jour, reprise calme sans reproche (§8.3 / §9.4), accès séance                                                         | 100 % fonctionnel sur données locales ; bandeau discret si synchro différée | `LocalReadError` sobre avec bouton _Réessayer_                                   |
| **Lecteur Bible (`/bible/explorer`)**                | `BibleReaderSkeleton` uniquement si traduction distante `> 200 ms` (`0` squelette pour LSG/KJV locales) | Message de chapitre absent de la traduction courante                 | _Chapitre par chapitre_ par défaut (D4), _Automatique_ poésie/prose (D3), numéros en exposant + insécable                       | Lecture intégrale hors-ligne des traductions incluses                       | `reader.chapterReadError` + conservation des passages déjà ouverts + _Réessayer_ |
| **Atelier Mémorisation (`/memorization/workspace`)** | `WorkspaceSkeleton` géométriquement calé sur l’ancre du verset                                          | Redirection douce _« Ouvrir la Bible »_ si coordonnée absente        | Ancre `[data-workspace-verse]` fixe (`±0 px`) sur les 4 modes (`1–4`), pic sobre à la validation (§9.2)                         | Calcul FSRS et sauvegarde locale immédiats hors-ligne                       | `LocalReadError` sans perte de saisie                                            |
| **Séance FSRS (`/memorization/review`)**             | `ReviewSkeleton`                                                                                        | État calme _« Rien à revoir pour le moment »_ + lien vers la lecture | Carte de rappel, 4 choix FSRS tabulaires (`tabular-nums`), clôture calme _« X versets gardés »_ (§9.3)                          | Révision complète hors-ligne                                                | Message calme de réessai sans réinitialiser la file                              |
| **Bibliothèque (`/tabs/memorization`)**              | `LibrarySkeleton`                                                                                       | État d’accueil invitant à garder un premier verset depuis la Bible   | Liste filtrable des versets gardés, intervalles FSRS `tabular-nums`                                                             | Lecture et filtrage locaux                                                  | `LocalReadError` avec action _Réessayer_                                         |
| **Famille (`/tabs/family`)**                         | `FamilySkeleton`                                                                                        | Proposition sobre de créer ou rejoindre un cercle familial           | Objectif collectif hebdomadaire en tête (§9.5), alias rendus avec pile `Noto Serif` (D2 / §4.7)                                 | Affichage du dernier état synchronisé + mention calme de mise en attente    | Message explicite en une phrase + _Réessayer_                                    |
| **Apparence (`/settings/appearance`)**               | Rendu synchrone immédiat (`0` squelette) ; état `Chargement des polices…` sans saut                     | —                                                                    | Aperçu vivant Psaume 23:1, 5 personnalités (D1), 5 crans `rem` (D5), 33 icônes synchronisées, mouvement (D10) et haptique (D12) | 100 % hors-ligne (polices `@fontsource` embarquées)                         | Repli gracieux `fontLoadError` sur la pile sérif locale                          |
