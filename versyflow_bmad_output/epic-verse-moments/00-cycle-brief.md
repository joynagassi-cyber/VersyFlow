# Cycle Brief — Verse Moments

**Statut du cycle** : cadrage UX + architecture uniquement. Aucune implémentation produit.
**Gate humain** : `VM-007` — **NON FRANCHI** (voir `evidence/gate-vm-007.md`).
**Date de rédaction** : 2026-12-19.
**Commit de référence** : `3eeb6cccddfb6991e47a40644ba514b406f8ca9c` (`main`, 2026-12-15).
**Branche de travail** : `feat/verse-moments-ux`.
**Périmètre modifié par ce cycle** : documentation seulement, sous `versyflow_bmad_output/epic-verse-moments/`.

---

## 0. Résumé pour décideur

1. Le dépôt ne contient **aucune spécification « Verse Moments »**, **aucune note ADR Verse Moments** et **aucune note de conformité YouTube**. Les recherches sont consignées en §1.2 et dans `evidence/gate-vm-007.md`.
2. Le dépôt contient en revanche un **moteur d'export d'image de verset déjà livré** : Canvas 2D, format carré 1080 × 1080, partage natif, attribution de traduction (`src/components/bible/VerseActionBar.tsx:75-87`, `:89-118`, `:497-519`, `:560-715`).
3. Le format `story` 1080 × 1920 est **explicitement prévu mais non livré** par le moteur existant (`src/components/bible/VerseActionBar.tsx:75-76`), et le résolveur d'image connaît déjà une branche `story` (`src/components/bible/verse-image-backgrounds.ts:118-126`).
4. Aucun pipeline vidéo, aucune dépendance YouTube, aucun actif audio ou vidéo n'existe dans le dépôt. Toute publication YouTube exigerait une décision d'architecture et de conformité qui n'est pas prise.
5. La recommandation de ce cycle est de **ne pas coder** avant que `VM-007` ait tranché : définition d'un Moment, format, périmètre YouTube, licences, provenance des images, consentement et accessibilité. Les documents `ux/`, `arch/` et `stories/` sont des propositions conditionnelles, pas des engagements produit.

---

## 1. Problème

### 1.1 Ce que le dépôt établit

- VersyFlow est une application **100 % frontend**, sans backend, dont les données vivent en local derrière des ports (`AGENTS.md:23-32`, `src/infrastructure/repository/ports.ts:1-11`). Le mode de données se choisit par `VITE_DATA_MODE`, `mock` par défaut (`AGENTS.md:28`, `src/dev/mode.ts:1-22`).
- Le lecteur biblique permet de sélectionner un verset et d'ouvrir une barre d'actions comprenant **Surligner, Copier, Note, Tag, Comparer, Favori, Image, Partager** (`src/components/bible/VerseActionBar.tsx:901-987`).
- L'action **Image** ouvre un dialogue d'aperçu et exporte un PNG carré 1080 × 1080 (`src/components/bible/VerseActionBar.tsx:1241-1253`, `:560-715`). L'image porte la référence, le code de traduction et, si nécessaire, la mention de licence (`src/components/bible/VerseActionBar.tsx:672-684`).
- L'action **Partager** utilise `navigator.share` quand il existe, sinon copie le texte et le lien (`src/components/bible/VerseActionBar.tsx:497-519`).
- Les visuels de fond sont des fichiers locaux du catalogue de thèmes ; l'export lit les jetons CSS du thème actif, pas des couleurs littérales (`src/components/bible/verse-image-backgrounds.ts:42-61`, `src/components/bible/VerseActionBar.tsx:573-583`).
- La traduction livrée est la LSG, `VERIFIED_FREE` (`src/domains/bible/registry.ts:218-228`). Le catalogue de traductions distingue explicitement `VERIFIED_FREE`, `CC-BY-SA`, `LICENSE_REQUIRED`, `LEGAL_REVIEW_REQUIRED`, `UNVERIFIED` (`src/domains/bible/registry.ts:23-27`).
- Le mode mock installe un **garde-fou réseau** qui refuse toute requête d'origine différente avant qu'elle ne parte (`src/dev/network-guard.ts:12-23`, `:114-128`). Une fonctionnalité qui dépend d'un service distant ne peut donc pas être « oubliée » en démonstration.

### 1.2 Ce que le dépôt ne contient pas

Les vérifications suivantes ont été exécutées à la racine du dépôt, le 2026-12-19, sur le commit `3eeb6cc` :

| Vérification | Commande | Résultat |
| --- | --- | --- |
| Occurrences de « Verse Moments » / « VerseMoment » (hors `node_modules`) | `grep -ril "verse[ -]*moments\|versemoment" --include='*.md' --include='*.ts' --include='*.tsx' --include='*.json' --include='*.yml' --include='*.yaml' . \| grep -v node_modules \| wc -l` | `0` |
| Fichiers nommés `verse-moment*` | `find . -path ./node_modules -prune -o -iname '*verse*moment*' -print \| wc -l` | `0` |
| Occurrences de « YouTube » | `grep -ril "youtube" --include='*.md' --include='*.ts' --include='*.tsx' --include='*.json' . \| grep -v node_modules` | `1` fichier, `.agents/skills/modern-web-guidance/guides/privacy/privacy.md` (guide générique, hors produit) |
| Fichiers ADR nommés | `find . -path ./node_modules -prune -o -type f -iname '*adr*' -print` | `./docs/artwork/themes-avant-apres-cadrage.jpg` (image, pas un ADR) |
| Dossier `epic-memorization/` | `ls -d versyflow_bmad_output/epic-memorization` | `No such file or directory` |
| Dépendances vidéo / YouTube | `node -e` sur `package.json` avec filtre `ffmpeg\|youtube\|googleapis\|video\|media\|canvas\|html2canvas\|jspdf\|webcodecs` | `(aucune)` |
| Actifs audio | `find public assets -type f \( -iname '*.mp3' -o -iname '*.wav' -o -iname '*.m4a' -o -iname '*.ogg' -o -iname '*.aac' \) \| wc -l` | `0` |
| Actifs vidéo | `find public assets -type f \( -iname '*.mp4' -o -iname '*.webm' -o -iname '*.mov' \) \| wc -l` | `0` |

Conséquences directes :

- **La spec Verse Moments n'existe pas dans le dépôt.** Si elle existe hors du dépôt (document, ticket, échange), elle doit être fournie avant la revue ; ce dossier ne la remplace pas.
- **Les notes ADR Verse Moments n'existent pas dans le dépôt.** Le seul registre ADR présent est `docs/ARCHITECTURE_DECISION_RECORDS.md`, qui porte sur des décisions antérieures (React Native/Expo, FSRS, MMKV, etc.) et porte un avertissement de documentation historique (`docs/ARCHITECTURE_DECISION_RECORDS.md:1-4`).
- **Les notes de conformité YouTube n'existent pas dans le dépôt.** Aucun document ne cite les Conditions d'utilisation de YouTube, les Developer Policies, les quotas, l'OAuth, la modération ou les droits musicaux.
- **Le dossier `epic-memorization/` n'existe pas.** Le format de référence réellement disponible est `versyflow_bmad_output/implementation-artifacts/epic-family-context.md`. Ce cycle s'en inspire pour la structure, sans prétendre reprendre un format « mémorisation » absent.

### 1.3 Définition de travail — hypothèse, pas décision

Le mot « Moment » n'est défini nulle part dans le dépôt. Pour rendre ce cycle utilisable, deux hypothèses de travail sont posées. Elles sont **explicitement non validées** et doivent être tranchées par `VM-007`.

**H1 — Moment visuel partageable (image).**
Un Moment est une image verticale dérivée d'un verset : texte exact, référence, code de traduction, fond choisi, attribution de licence. Il est prévisualisé dans l'application puis enregistré sur l'appareil. Il ne quitte pas l'appareil par l'application.

**H2 — Moment vidéo publié (YouTube).**
Un Moment est une courte vidéo verticale dérivée d'un verset, éventuellement publiée sur YouTube via l'API. Cette hypothèse introduit : rendu vidéo, audio éventuel, authentification OAuth, stockage distant, quotas, conformité aux règles YouTube, modération, consentement et éventuel backend.

**Ce que le dépôt permet d'affirmer sans hypothèse :** le moteur d'image existant peut être étendu au format `story` sans réécriture du moteur Canvas 2D, selon le commentaire du code lui-même (`src/components/bible/VerseActionBar.tsx:75-76`). **Ce que le dépôt ne permet pas d'affirmer :** qu'un Moment doit être une vidéo, qu'il doit être publié sur YouTube, ni qu'une telle publication est conforme.

---

## 2. Preuves qui fondent le cadrage

| # | Affirmation | Source dans le dépôt |
| --- | --- | --- |
| P1 | L'application est frontend-only, sans backend, sans secret requis | `AGENTS.md:23-32` |
| P2 | Les données passent par des ports, pas par des écrans | `src/infrastructure/repository/ports.ts:1-11` |
| P3 | Le mode mock refuse les requêtes hors origine | `src/dev/network-guard.ts:12-23`, `:114-128` |
| P4 | La Bible est locale et chargée paresseusement | `src/services/bible-text-service.ts:1-23` |
| P5 | Un export d'image de verset existe, format carré 1080 × 1080 | `src/components/bible/VerseActionBar.tsx:75-87`, `:560-715` |
| P6 | Le format `story` 1080 × 1920 est prévu mais non livré | `src/components/bible/VerseActionBar.tsx:75-76` |
| P7 | Le résolveur d'image connaît déjà `story` et les portraits | `src/components/bible/verse-image-backgrounds.ts:118-126` |
| P8 | L'export porte référence, code de traduction et mention de licence | `src/components/bible/VerseActionBar.tsx:672-684`, `:89-118` |
| P9 | Le partage natif et le repli copie existent | `src/components/bible/VerseActionBar.tsx:497-519` |
| P10 | La LSG est `VERIFIED_FREE` ; Darby est `LICENSE_REQUIRED` | `src/domains/bible/registry.ts:218-270` |
| P11 | Le catalogue de traductions compte 39 entrées, 38 `VERIFIED_FREE`, Darby en `LICENSE_REQUIRED` | `docs/bible/SOURCES-TRADUCTIONS.md:55` |
| P12 | Les visuels du catalogue sont locaux, avec un crédit codé « Unsplash » (hors URL directe) | `src/components/bible/verse-image-backgrounds.ts:42-61` |
| P13 | La provenance des images est contradictoire dans le dépôt | `docs/design/photo-themes.md:7-17`, `docs/design/photo-themes.md:112`, `docs/design/theme-provenance.json:4-7`, `src/components/bible/verse-image-backgrounds.ts:59` |
| P14 | Cinq onglets maximum, déjà occupés | `src/store/ui-store.ts:84-113`, `AGENTS.md:46-47` |
| P15 | Les routes paresseuses ont un repli par famille d'écran | `src/components/ui/RouteSkeletons.tsx:9`, `:119-137` |
| P16 | Les cinq états d'écran sont une règle du playbook | `AGENTS.md:49-55` |
| P17 | Aucune couleur en dur, jetons de thème obligatoires | `AGENTS.md:61-64`, `docs/design/design-tokens.md:17-33` |
| P18 | Le mouvement est borné à 400 ms et coupé en mouvement réduit | `AGENTS.md:78-81`, `src/design/motion-tokens.ts:9-18` |
| P19 | Les tailles de fichier et la pureté des domaines sont des règles de revue, pas des gates automatiques | `docs/29-architecture-rulebook.md:106-120`, `docs/30-domain-rulebook.md:9-16` |
| P20 | Un export JSON local existe déjà (sauvegarde), mais pas d'export vidéo | `app/settings/backup.tsx:45-55` |

---

## 3. Périmètre de ce cycle

### 3.1 Inclus

- Cadrage du problème et des preuves disponibles.
- Parcours, états, interactions, accessibilité et preuve navigateur **attendue**.
- Contrat visuel fondé sur les composants et jetons existants.
- Options d'architecture, décision recommandée et ADR **proposés**.
- Une première story découpée, **bloquée** tant que `VM-007` n'est pas validé.
- Checklist des décisions humaines, sources et questions ouvertes.

### 3.2 Hors périmètre — interdit dans ce cycle

- Toute modification de `app/`, `src/`, `public/`, des migrations, des secrets ou de la configuration de build.
- Tout ajout de dépendance, tout appel réseau, tout compte ou clé YouTube.
- Toute publication, tout upload, tout stockage distant.
- Toute promesse de résultat (portée, rétention, croissance, monétisation).
- Toute création de table, de clé de stockage ou de schéma avant décision humaine.
- Toute modification de `main`, tout push, toute pull request.

### 3.3 Périmètre produit futur — conditionnel

Le périmètre produit ne peut être écrit qu'après `VM-007`. Les documents `ux/EXPERIENCE.md` et `arch/ARCHITECTURE.md` décrivent donc :

- un **tronc commun** valable pour H1 et H2 (sélection, aperçu, attribution, états, accessibilité) ;
- des **branches conditionnelles** clairement marquées « si H1 » / « si H2 » ;
- ce qui ne doit **pas** être inventé tant que la décision n'est pas prise.

---

## 4. Risques

| ID | Risque | Gravité | Preuve / raison | Réduction proposée |
| --- | --- | --- | --- | --- |
| R1 | La définition d'un Moment est absente ; chaque partie peut construire une fonctionnalité différente | **Bloquant** | §1.2, aucune occurrence | Décision `VM-007-D1` avant toute story |
| R2 | La conformité YouTube n'est documentée nulle part | **Bloquant** | §1.2, aucune note | Décision `VM-007-D3/D4`, revue humaine |
| R3 | Un export publié peut violer la licence d'une traduction | Élevé | `src/domains/bible/registry.ts:23-27`, `docs/bible/SOURCES-TRADUCTIONS.md:55` | N'exporter que les traductions `VERIFIED_FREE` ; bloquer les autres |
| R4 | La provenance des images est contradictoire | Élevé | `docs/design/photo-themes.md:7-17` dit « régénéré par génération d'images » ; `docs/design/theme-provenance.json:4-7` dit « Unsplash License » ; le crédit affiché est « Unsplash » (`src/components/bible/verse-image-backgrounds.ts:59`) | Décision `VM-007-D7`, vérification humaine des actifs |
| R5 | Un upload YouTube exigerait OAuth et un secret, incompatibles avec le contrat « aucun secret côté client » | Élevé | `AGENTS.md:32`, `src/dev/network-guard.ts:12-23` | Décision `VM-007-D5` ; backend séparé ou renoncement |
| R6 | Le rendu vidéo peut dégrader les performances et le bundle | Moyen | Aucune dépendance vidéo ; moteur Canvas existant seulement | POC mesuré après `VM-007-D2`, pas avant |
| R7 | Une vidéo sans sous-titres ou transcription exclut des utilisateurs | Élevé | `AGENTS.md:74-84` (accessibilité, zoom) ; aucune règle vidéo existante | Contrat d'accessibilité `VM-007-D10` |
| R8 | Une musique ou une voix ajoutée sans droits crée un risque juridique | Élevé | Aucun actif audio dans le dépôt (0 fichier) | Décision `VM-007-D8`, ne rien ajouter sans licence |
| R9 | Un upload transmet du contenu personnel sans consentement explicite | Élevé | `AGENTS.md:86-88` (K01, pas de case pré-cochée) | Décision `VM-007-D9`, consentement explicite |
| R10 | Le cycle dérive vers l'implémentation avant le gate | **Bloquant processus** | Mission et gate `VM-007` | Revue de branche : seuls des `.md` doivent apparaître |
| R11 | Les chiffres ou promesses produit sont inventés | Élevé | `AGENTS.md:86-88` (K02, G04) | Aucun chiffre dans ce dossier sans source datée |

---

## 5. Dépendances

| Dépendance | État | Preuve |
| --- | --- | --- |
| Décisions humaines `VM-007` | **Ouvertes** | `evidence/gate-vm-007.md` |
| Moteur Canvas 2D existant | Livré | `src/components/bible/VerseActionBar.tsx:560-715` |
| Format `story` prévu | Non livré | `src/components/bible/VerseActionBar.tsx:75-76` |
| Résolveur portrait `story` | Présent | `src/components/bible/verse-image-backgrounds.ts:118-126` |
| Visuels de thèmes locaux | Présents dans ce clone (138 fichiers) | `find public/themes -type f \| wc -l` → `138` |
| Licence de traduction | LSG `VERIFIED_FREE` ; Darby `LICENSE_REQUIRED` | `src/domains/bible/registry.ts:218-270` |
| Conformité YouTube | **Absente** | §1.2 |
| Actifs audio/vidéo | **Absents** | §1.2 |
| Outillage de preuve navigateur | Présent | `scripts/design/audit-playbook-browser.cjs:1-9`, `package.json` scripts `playbook:browser` |
| Tests de rendu | Présents (296 fichiers de test) | `find tests -name '*.test.ts*' \| wc -l` → `296` |

---

## 6. Statut du gate VM-007

**Statut : NON FRANCHI.**

Le gate n'est pas une formalité de documentation. Il bloque les décisions suivantes, qui ne peuvent pas être prises par un agent :

1. Ce qu'est un Moment (image, vidéo, publication).
2. Le ou les formats cibles.
3. Le périmètre YouTube (aucun, lien de partage, upload, chaîne).
4. La conformité YouTube et son responsable.
5. Le modèle d'authentification et l'absence de secret côté client.
6. La licence des traductions exportées.
7. La provenance et le crédit des images.
8. Les droits audio si vidéo.
9. Le consentement et la conservation des données.
10. Le contrat d'accessibilité (sous-titres, transcription, alternative textuelle).
11. Le modèle de données et toute migration.
12. Les critères de succès et les critères d'arrêt.
13. L'identité de marque, le canal et la modération.

La checklist complète, avec sources et questions ouvertes, est dans `evidence/gate-vm-007.md`.

**Ce que ce cycle ne fait pas :** il ne valide pas la conformité YouTube, il ne valide pas la licence des images, il ne valide pas la définition produit, et il n'implémente rien.

---

## 7. Prochaines étapes

1. **Humain** : lire `evidence/gate-vm-007.md`, remplir les décisions `VM-007-D1` à `VM-007-D13`, dater et signer.
2. **Humain** : fournir la spec Verse Moments et les notes YouTube si elles existent hors dépôt. Sans elles, la décision `D1` reste une décision de définition, pas une validation de spec.
3. **Humain** : statuer sur H1 (image story) ou H2 (vidéo/YouTube). Si H2, ouvrir un ADR de backend séparé avant toute story.
4. **Agent, après gate seulement** : reprendre `stories/STORY-01.md`, vérifier sa Definition of Ready, puis implémenter.
5. **Agent, après implémentation seulement** : produire la preuve navigateur décrite dans `ux/EXPERIENCE.md` §8 et `stories/STORY-01.md` §6.

---

## 8. Registre des documents de ce cycle

| Document | Rôle | Statut |
| --- | --- | --- |
| `00-cycle-brief.md` | Problème, preuves, périmètre, risques, gate | Ce document |
| `ux/EXPERIENCE.md` | Parcours, états, interactions, accessibilité, preuve future | Proposition bloquée |
| `ux/DESIGN.md` | Contrat visuel, composants, jetons, responsive, mouvement | Proposition bloquée |
| `arch/ARCHITECTURE.md` | Options, recommandation, ADR proposés, flux, sécurité | Proposition bloquée |
| `stories/STORY-01.md` | Première story et critères d'acceptation | **Bloquée par VM-007** |
| `evidence/gate-vm-007.md` | Checklist des décisions humaines, sources, questions | **Ouvert** |
