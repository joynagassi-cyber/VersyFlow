<div align="center">
  <img src="docs/assets/versyflow-banner.png" alt="VersyFlow — Mémorisation biblique par répétition espacée" width="100%" />

  <br />

**Lire, méditer et retenir durablement la Parole — avec douceur, rigueur cognitive et confidentialité totale.**

  <br />

[![React 18](https://img.shields.io/badge/React-18.3-1f2937?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=ffffff)](https://www.typescriptlang.org/)
[![Vite 6](https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=ffffff)](https://vite.dev/)
[![Capacitor 8](https://img.shields.io/badge/Capacitor-8.5-119EFF?style=flat-square&logo=capacitor&logoColor=ffffff)](https://capacitorjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![FSRS](https://img.shields.io/badge/Algorithme-FSRS-9D4E6D?style=flat-square)](#mémorisation--répétition-espacée-fsrs)
[![Licence MIT](https://img.shields.io/badge/Licence-MIT-6B7280?style=flat-square)](LICENSE)
</div>

---

## À propos

**VersyFlow** est une application multiplateforme (**Web, Android et iOS**) de lecture et de mémorisation biblique par **répétition espacée FSRS**, pensée comme un carnet d'étude paisible et éditorial.

Conçue selon une architecture **100 % locale et hors-ligne**, VersyFlow conserve l'intégralité de vos versets, journaux de révision, notes, collections et préférences directement sur votre appareil — sans compte imposé, sans latence réseau et sans télémétrie intrusive.

---

## Fonctionnalités principales

### Mémorisation & répétition espacée FSRS

- **Verset unique et passages multi-versets** : mémorisation d'un verset isolé ou d'un passage complet avec continuité de progression et suivi fin de la performance mot par mot.
- **Ateliers variés et progressifs** : découverte guidée, texte à trous (_cloze_), cartes mémoire (_flashcards_), écriture de rappel (_recall writing_), comparaison et révision sémantique.
- **Planification FSRS bienveillante** : calcul déterministe des intervalles optimaux par `ts-fsrs` 5, maintien à échéance des passages maîtrisés, et mode **Reprise douce** pour résorber un arriéré sans surcharge.
- **Suivi clair et honnête** : courbe de rétention, calendrier d'assiduité, historique détaillé des révisions, portions fragiles et jalons de maîtrise.

### Lecture biblique éditoriale

- **Louis Segond 1910 intégrale embarquée** (domaine public) : **66 livres, 1 189 chapitres et 31 170 versets** vérifiés par sommes de contrôle à chaque build.
- **Chargement instantané par chapitre** : index structurel léger (~37 Ko) et chapitres chargés à la demande (~4 Ko par chapitre), complétés par la recherche plein texte, les notes personnelles et les collections thématiques.

### Accompagnement & rappels respectueux

- **Planification hebdomadaire et adaptative** : créneaux de révision et de mémorisation configurables par jour et par heure via `@capacitor/local-notifications`.
- **Silence post-pratique & heures calmes** : suspension automatique du rappel du jour dès qu'une séance a été accomplie, garde-fou horaire (`07:30 – 21:00`) et gestion stricte du plafond natif de 64 notifications sur iOS et Android.

### Esthétique éditoriale, thèmes & accessibilité

- **Personnalisation riche et sobre** : **39 thèmes chromatiques** (clair et sombre, thème signature `lara-red`), **24 dégradés** et **46 thèmes photographiques** avec extraction automatique d'accent lisible.
- **Accessibilité WCAG AA vérifiée** : contraste minimal `4,5:1` contrôlé automatiquement sur chaque paire texte/surface, modes _transparence réduite_ et _contraste élevé_, respect de `prefers-reduced-motion`.
- **Coquilles adaptatives** : navigation mobile dédiée, rail intermédiaire dès `768 px` et coquille bureau dès `1100 px`.

### Internationalisation mondiale & espace Famille

- **45 langues d'interface** : français, anglais, espagnol, allemand, portugais, arabe (RTL), hébreu (RTL), chinois simplifié/traditionnel, japonais, coréen, hindi, amharique, swahili, twi, yoruba, etc., avec polices dédiées par système d'écriture et formatage CLDR.
- **Profils & mode Famille locaux** : gestion de plusieurs profils d'apprenants sur l'appareil, défis partagés et sauvegarde/restauration JSON portable validée par schéma (`Zod`).

---

## Pile technique

| Couche                      | Technologies                                                                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Interface & Coquilles**   | React 18, TypeScript 5.6, Vite 6, Ionic React Shell, React Router 6                                                                                                               |
| **Design System**           | Tailwind CSS, Radix UI, Vaul, Motion, icônes unifiées Solar (`@solar-icons/react`), polices `@fontsource/*`                                                                       |
| **Domaine & État**          | Clean Architecture (`domains` · `services` · `infrastructure`), Zustand 5, Zod                                                                                                    |
| **Moteur cognitif**         | FSRS-5 via `ts-fsrs` 5 (moteur unique instancié). Un crate Rust est présent dans `rust/` et compilé sous `src/infrastructure/wasm/`, mais il n'est pas branché dans l'application |
| **Mobile natif & Stockage** | Capacitor 8 (Android & iOS), `@capacitor-community/sqlite`, `@capacitor/local-notifications`, stockage local isolable                                                             |
| **Internationalisation**    | `i18next`, `react-i18next`, `cldr-dates-full`, `cldr-numbers-full` (45 locales)                                                                                                   |
| **Qualité & Tests**         | Vitest 3, Testing Library, Playwright, Cypress, ESLint, scripts d'audit statique et visuel                                                                                        |

---

## Architecture du projet

```text
VersyFlow/
├── app/                        # Écrans et parcours applicatifs (99 routes actives)
│   ├── (tabs)/                 # Accueil, Bible, Mémorisation, Progression, Réglages
│   ├── bible/                  # Explorateur et lecteur biblique par chapitre
│   ├── memorization/           # Séances guidées et atelier multi-versets
│   ├── memory/                 # Exercices ciblés (flashcards, écriture de rappel)
│   ├── review/                 # File d'attente FSRS, séance, calendrier, historique
│   ├── semantic/               # Exploration et révision sémantique
│   ├── family/ & profile/      # Profils d'apprenants et espace famille local
│   └── settings/               # Hub de réglages, apparence, notifications, sauvegarde
├── src/
│   ├── domains/                # Modèles métier purs (bible, memorization, fsrs, notifications…)
│   ├── services/               # Orchestration applicative (FSRS, file de révision, rappels, backup…)
│   ├── infrastructure/         # Ports de dépôt, adaptateurs SQLite/local et chargement biblique
│   ├── components/ & shells/   # Composants réutilisables et coquilles responsives
│   ├── theme/ & styles/        # Jetons dynamiques, presets, thèmes photo et surfaces glass
│   ├── i18n/                   # 45 catalogues de langues, règles plurielles et polices par écriture
│   └── dev/                    # Mode démonstration isolé et jeux de données fictifs (/dev)
├── data/bible/                 # Source canonique LSG 1910 (lsg.json)
├── public/data/bible/lsg/      # Projection versionnée par chapitre (index.json + 1 189 fichiers)
├── android/ & ios/             # Projets natifs Capacitor 8
├── rust/                       # Crate FSRS en Rust (compilé, non branché dans l'app)
├── scripts/                    # Audits (plan, playbook, i18n, thèmes, projection biblique)
├── tests/                      # Suites unitaires, d'intégration, API, sémantiques, design et e2e
└── docs/                       # Documentation d'architecture, décisions et audits
```

---

## Prérequis

| Outil                       | Version recommandée        | Usage                                                |
| --------------------------- | -------------------------- | ---------------------------------------------------- |
| **Node.js**                 | `>= 20.x`                  | Développement, build Web et suites de tests          |
| **npm**                     | `>= 10.x`                  | Gestion des dépendances                              |
| **Android Studio / JDK 21** | Optionnel                  | Compilation et exécution Android (`cap:run:android`) |
| **Xcode**                   | `>= 15` (macOS, optionnel) | Compilation et exécution iOS (`cap:run:ios`)         |

---

## Démarrage rapide

### 1. Installation et lancement Web

```bash
# Cloner le dépôt
git clone https://github.com/joynagassi-cyber/VersyFlow.git
cd VersyFlow

# Installer les dépendances
npm install

# Lancer le serveur de développement Vite
npm run dev
```

### 2. Mode démonstration isolé (avec données pré-remplies)

Le mode démo charge un jeu complet de versets, d'historiques de révision et de profils familiaux dans un espace de stockage strictement isolé de vos données personnelles :

```bash
npm run dev:demo
```

- Application : `http://localhost:3000`
- Panneau d'inspection et de bascule Démo / Réel : `http://localhost:3000/dev`

### 3. Build de production & applications natives (Android / iOS)

```bash
# Vérifier le corpus biblique et compiler l'application Web dans www/
npm run build

# Synchroniser le build Web avec les projets natifs Capacitor
npm run cap:build

# Lancer sur un appareil ou un émulateur
npm run cap:run:android
npm run cap:run:ios
```

---

## Qualité, tests et contrats exécutables

VersyFlow s'appuie sur des garde-fous automatisés couvrant le domaine FSRS, l'intégrité du corpus biblique, le contraste des 39 thèmes, l'absence d'emojis dans l'interface et la parité des 45 langues :

```bash
# Suite complète Vitest (unitaires, intégration, API, sémantique et design)
npm test

# Vérification stricte des types TypeScript
npm run typecheck

# Analyse statique ESLint
npm run lint

# Audits du contrat Design System (C01–C18) et du Playbook UX/UI
npm run plan:audit
npm run playbook:audit

# Vérification complète avant publication (types, lint UI, corpus LSG, tests design, audits)
npm run verify
```

---

## Documentation

| Document                                                             | Contenu                                                                       |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [docs/AUDIT.md](docs/AUDIT.md)                                       | État réel et mesuré du dépôt (routes, corpus biblique, contrats exécutables)  |
| [docs/DECISIONS.md](docs/DECISIONS.md)                               | Journal des décisions d'architecture et de produit (ADR)                      |
| [docs/SOURCES.md](docs/SOURCES.md)                                   | Provenance et licences des textes bibliques, polices et visuels               |
| [BUILD-GUIDE.md](BUILD-GUIDE.md)                                     | Guide détaillé de compilation Web, Android et iOS                             |
| [docs/37-finition-premium.md](docs/37-finition-premium.md)           | Spécification de finition éditoriale, typographique et visuelle               |
| [docs/38-verse-moments.md](docs/38-verse-moments.md)                 | Spécification Verse Moments : moments de prédication YouTube liés aux versets |
| [docs/39-verse-moments-sprint0.md](docs/39-verse-moments-sprint0.md) | Rapport Sprint 0 Verse Moments : audit, conformité YouTube, ADR à valider     |
| [docs/09-architecture.md](docs/09-architecture.md)                   | Principes Clean Architecture et séparation des couches                        |
| [docs/12-internationalization.md](docs/12-internationalization.md)   | Architecture i18n, écritures non latines et prise en charge RTL               |
| [docs/13-fsrs-domain.md](docs/13-fsrs-domain.md)                     | Modélisation du domaine de répétition espacée FSRS                            |

---

## Contribuer

1. Créer une branche de travail à partir de `main` (`feat/...`, `fix/...`, `docs/...`).
2. Vérifier la conformité locale avec `npm run typecheck`, `npm run lint` et `npm test`.
3. Suivre la convention **Conventional Commits** pour les messages de commit.
4. Ouvrir une Pull Request décrivant clairement le changement et les vérifications effectuées.

---

## Licence

Distribué sous licence **MIT**. Consultez le fichier [LICENSE](LICENSE) pour le texte complet, ainsi que [docs/SOURCES.md](docs/SOURCES.md) pour les licences des ressources embarquées (Louis Segond 1910 dans le domaine public, polices SIL OFL et données CLDR).

---

<div align="center">
  <sub><strong>VersyFlow</strong> — La science de la mémoire au service d'une méditation fidèle et apaisée.</sub>
</div>
