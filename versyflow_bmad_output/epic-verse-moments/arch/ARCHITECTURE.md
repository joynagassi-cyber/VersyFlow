# Verse Moments — Architecture

**Statut** : proposition de cadrage. **Bloquée par le gate `VM-007`.**
**Aucun code, aucune migration, aucun secret, aucun appel réseau n'est produit par ce document.**
**Date** : 2026-12-19. **Commit de référence** : `3eeb6cc`.

---

## 1. Contraintes non négociables

Ces contraintes ne sont pas des préférences. Elles viennent du dépôt et s'appliquent à toute option.

| # | Contrainte | Source |
| --- | --- | --- |
| C1 | Application 100 % frontend, sans backend | `AGENTS.md:23-32` |
| C2 | Aucun secret requis pour lancer, tester ou builder | `AGENTS.md:32` |
| C3 | Les écrans ne construisent pas de dépôt ; ils passent par des ports | `src/infrastructure/repository/ports.ts:1-11`, `docs/29-architecture-rulebook.md:72-104` |
| C4 | Les domaines sont purs : pas de filesystem, pas de réseau, pas de stockage, pas d'UI | `docs/30-domain-rulebook.md:9-16`, `:32-44` |
| C5 | Le mode mock refuse les requêtes hors origine | `src/dev/network-guard.ts:12-23`, `:114-128` |
| C6 | Le mode de données est `mock` par défaut | `src/dev/mode.ts:1-22` |
| C7 | Offline-first : aucune dépendance réseau pour le cœur | `docs/28-constitution.md:50-53` |
| C8 | Aucune couleur en dur, jetons de thème obligatoires | `AGENTS.md:61-64` |
| C9 | Aucune migration ni modification de données sans décision humaine | Mission `VM-007`, §3.2 du cycle brief |
| C10 | Aucun push, aucune PR, aucune modification de `main` dans ce cycle | Mission |

**Conséquence directe** : une publication YouTube n'est pas une fonctionnalité frontend. Elle exige une authentification, un secret, un stockage distant et une conformité qui ne peuvent pas vivre dans ce dépôt tel qu'il est.

---

## 2. Options

### Option A — Étendre le moteur Canvas existant au format `story`

**Description.** Le moteur d'export existant peint un canvas 2D, produit un data URL et déclenche un téléchargement (`src/components/bible/VerseActionBar.tsx:560-715`). On ajoute un format 1080 × 1920 au registre, une mise en page verticale, une règle CSS d'aperçu 9:16 et les tests correspondants. Aucun réseau, aucun backend, aucun secret.

**Ce qui existe déjà :**

- le moteur Canvas 2D et le téléchargement (`src/components/bible/VerseActionBar.tsx:560-715`) ;
- le commentaire qui déclare `story` extensible sans réécriture (`src/components/bible/VerseActionBar.tsx:75-76`) ;
- le résolveur de fond qui connaît déjà `story` et les portraits (`src/components/bible/verse-image-backgrounds.ts:118-126`) ;
- les jetons de thème lus au moment du rendu (`src/components/bible/VerseActionBar.tsx:573-595`) ;
- l'attribution de traduction (`src/components/bible/VerseActionBar.tsx:89-118`, `:672-684`).

**Ce qui manque :**

- un format `story` dans le registre, qui ne contient aujourd'hui que `square` (`src/components/bible/VerseActionBar.tsx:78-85`) ;
- une règle CSS d'aperçu 9:16, car `.verse-image-card` est `aspect-ratio: 1 / 1` (`src/styles/globals.css:4009-4010`) et aucune règle ne lit `data-format` ;
- une mise en page verticale du texte et de l'attribution ;
- des tests de dimensions, de texte exact et de contraste sur photo.

**Avantages.** Réutilise un moteur éprouvé ; reste local ; respecte C1, C2, C4, C5, C7 ; ne crée aucune dette de backend ; peut être prouvé au navigateur avec l'outillage existant (`scripts/design/audit-playbook-browser.cjs:1-9`).

**Inconvénients.** Ne produit pas de vidéo ; ne publie rien ; ne répond pas à H2. Le rendu reste dépendant du Canvas et des polices disponibles.

**Verdict.** **Option recommandée pour un premier incrément, si et seulement si `VM-007-D1` choisit H1 (image).**

---

### Option B — Rendu vidéo local dans le navigateur

**Description.** Produire une courte vidéo verticale côté client, par exemple en peignant des images dans un canvas et en encodant avec `MediaRecorder` ou `WebCodecs`, puis télécharger le fichier. Aucune publication.

**Ce qui manque :** aucune dépendance vidéo n'est présente (`package.json`, filtre `ffmpeg|youtube|googleapis|video|media|canvas|html2canvas|jspdf|webcodecs` → aucune) ; aucun actif audio (0 fichier ; voir `00-cycle-brief.md` §1.2) ; aucune règle d'accessibilité vidéo ; aucune mesure de performance.

**Avantages.** Reste local ; pas de backend ; pas de secret ; peut réutiliser les images du moteur Canvas.

**Inconvénients.** Support navigateur inégal ; poids et temps de rendu non mesurés ; sous-titres et transcription à concevoir ; risque de dégrader l'expérience sur mobile ; complexité de test nettement supérieure à A.

**Verdict.** **Non recommandée avant un POC mesuré et un ADR dédié.** Ne pas ouvrir tant que A n'est pas validé et que `VM-007-D2/D10` ne sont pas tranchés.

---

### Option C — Publication YouTube depuis le client

**Description.** L'utilisateur connecte un compte YouTube et publie un Moment via l'API YouTube.

**Pourquoi cette option est incompatible avec l'état du dépôt :**

- elle exige un secret OAuth et un stockage de jetons ; C2 établit qu'aucun secret côté client n'est requis (`AGENTS.md:32`) ;
- elle exige un backend ou un service intermédiaire, alors que C1 dit « aucun backend » (`AGENTS.md:25`) ;
- le mode mock bloque toute requête hors origine (`src/dev/network-guard.ts:114-128`) ;
- aucune note de conformité YouTube n'existe (§1.2 du cycle brief) ;
- aucun modèle de consentement, de modération, de quota ou de conservation n'existe.

**Avantages.** Répond à H2 si le produit l'exige.

**Inconvénients.** Change la nature du produit et de son architecture ; introduit des obligations légales et opérationnelles ; ne peut pas être testé en mode mock sans une dérogation explicite ; risque de sécurité élevé.

**Verdict.** **Hors périmètre tant que `VM-007-D3/D4/D5` ne sont pas tranchés et qu'un ADR de backend n'est pas accepté.** Un bouton « Publier » ne doit pas être implémenté avant.

---

### Option D — Rendu serveur ou service tiers

**Description.** Un service externe rend l'image/vidéo et la publie.

**Avantages.** Décharge le client ; formats homogènes.

**Inconvénients.** Introduit un backend, des secrets, des coûts, une disponibilité, une conformité et une transmission de données. Contraire à C1, C2, C7. Aucune base dans le dépôt.

**Verdict.** **Rejetée pour ce cycle.** À réévaluer seulement si un backend est décidé pour d'autres raisons.

---

## 3. Décision recommandée

**Recommandation conditionnelle :**

1. **Si `VM-007-D1` choisit H1 (image)** : Option A. Étendre le moteur existant au format `story`, sans réseau, sans backend, sans migration. C'est le plus petit incrément qui produit un objet partageable et qui peut être prouvé au navigateur.
2. **Si `VM-007-D1` choisit H2 (vidéo locale)** : Option B, mais seulement après un POC mesuré (support navigateur, durée, poids, sous-titres) et un ADR dédié. Ne pas coder l'interface avant le POC.
3. **Si `VM-007-D1` choisit H2 avec publication YouTube** : ne rien coder. Ouvrir d'abord un ADR de backend, une revue de conformité et une décision sur les secrets. L'Option C n'est pas une évolution de l'existant ; c'est un changement de produit.

**Cette recommandation n'est pas une décision produit.** Elle décrit le chemin le moins risqué pour chaque hypothèse.

---

## 4. ADR proposés

Les ADR ci-dessous sont **proposés**, pas acceptés. Ils doivent être ajoutés au registre `docs/ARCHITECTURE_DECISION_RECORDS.md` seulement après validation humaine. Le registre existant porte un avertissement de documentation historique (`docs/ARCHITECTURE_DECISION_RECORDS.md:1-4`) ; il ne contient aucun ADR Verse Moments.

| ID | Décision proposée | Dépend de | Statut |
| --- | --- | --- | --- |
| `VM-ADR-001` | Définir ce qu'est un Moment et ce qu'il n'est pas (image, vidéo, publication) | `VM-007-D1` | Proposé |
| `VM-ADR-002` | Choisir le pipeline de rendu : Canvas 2D étendu, vidéo locale, ou serveur | `VM-007-D2` | Proposé |
| `VM-ADR-003` | Définir le modèle de données local d'un Moment et l'absence de migration avant décision | `VM-007-D11` | Proposé |
| `VM-ADR-004` | Définir la frontière YouTube : aucun, lien de partage, upload, chaîne | `VM-007-D3/D4/D5` | Proposé |
| `VM-ADR-005` | Définir la licence et l'attribution des textes et des images exportés | `VM-007-D6/D7` | Proposé |
| `VM-ADR-006` | Définir le consentement, la conservation et la suppression des données | `VM-007-D9` | Proposé |
| `VM-ADR-007` | Définir le contrat d'accessibilité (alternative textuelle, sous-titres, transcription) | `VM-007-D10` | Proposé |
| `VM-ADR-008` | Définir la télémétrie et l'observabilité, ou leur absence | `VM-007-D12` | Proposé |

### 4.1 Contenu attendu de `VM-ADR-001`

- Définition positive : ce qu'un Moment contient (texte, référence, traduction, fond, attribution).
- Définition négative : ce qu'il ne contient pas (compteur, série, classement, musique non licenciée, promesse de publication).
- Formats couverts.
- Ce qui est local et ce qui est distant.
- Critères d'arrêt : quand un Moment n'est pas exportable.

### 4.2 Contenu attendu de `VM-ADR-002`

- Pipeline retenu et alternatives rejetées.
- Support navigateur minimal.
- Gestion des polices et du chargement.
- Gestion de l'échec Canvas.
- Mesures de performance et de poids.
- Ce qui est testé au navigateur et ce qui ne l'est pas.

### 4.3 Contenu attendu de `VM-ADR-003`

- Interface `VerseMoment` (proposition §6).
- Port de stockage, si un stockage est décidé.
- Clé de stockage, si une clé est décidée.
- Migration : **aucune** avant `VM-007-D11`.
- Rétention et suppression.

### 4.4 Contenu attendu de `VM-ADR-004`

- Périmètre exact : aucun / partage de lien / upload / chaîne.
- Propriétaire du compte et du canal.
- Modèle d'authentification et emplacement du secret.
- Quotas, limites, modération, contenu interdit.
- Responsable de la revue de conformité.
- Procédure de révocation et de suppression.

### 4.5 Contenu attendu de `VM-ADR-005`

- Traductions autorisées à l'export (au minimum `VERIFIED_FREE`).
- Traductions à revue ou interdites (`CC-BY-SA`, `LICENSE_REQUIRED`, `LEGAL_REVIEW_REQUIRED`, `UNVERIFIED`).
- Provenance des images et crédit exact.
- Musique et audio : aucun tant que les droits ne sont pas vérifiés.
- Format de l'attribution dans l'artefact exporté.

### 4.6 Contenu attendu de `VM-ADR-006`

- Quelles données quittent l'appareil, si une publication est autorisée.
- Base légale et consentement explicite, jamais pré-coché (`AGENTS.md:86-88`).
- Durée de conservation, suppression, export.
- Données des profils familiaux et des mineurs.
- Journalisation et minimisation.

### 4.7 Contenu attendu de `VM-ADR-007`

- Alternative textuelle de l'image.
- Sous-titres et transcription de la vidéo.
- Contraste et lisibilité sur photo.
- Mouvement réduit.
- Zoom 200 % et RTL.
- Ce qui n'est pas certifié.

### 4.8 Contenu attendu de `VM-ADR-008`

- Quels événements sont mesurés, s'il y en a.
- Aucun chiffre sans source ni date (`AGENTS.md:86-88`, K02).
- Aucune télémétrie distante sans consentement et sans backend décidé.
- Ce qui reste local.

---

## 5. Flux de données

### 5.1 Flux existant (preuve)

```
Sélection d'un verset
  → VerseActionBar (src/components/bible)
  → exportVerseImage()
  → getComputedStyle(document.documentElement)  // jetons du thème
  → canvas 2D 1080×1080
  → canvas.toDataURL('image/png')
  → <a download> → fichier local
```

Sources : `src/components/bible/VerseActionBar.tsx:560-715`, `:573-595`, `:689-711`.

**Caractéristiques :** aucun réseau, aucun stockage, aucun service de domaine. Tout se passe dans le composant. C'est simple mais ce n'est pas la séparation recommandée par le rulebook (`docs/29-architecture-rulebook.md:72-104`).

### 5.2 Flux proposé pour un Moment

```
Sélection d'un verset
  → service de lecture Bible (existant, local)
  → construction d'un MomentSpec (fonction pure, domaine)
  → IMomentRenderer (port)
      → CanvasMomentRenderer (infrastructure)
  → Blob / data URL
  → IMomentExporter (port)
      → DownloadMomentExporter (infrastructure navigateur)
  → fichier local
```

**Règles :**

- `MomentSpec` est une structure de données pure, immuable, sans méthode de mutation (`docs/30-domain-rulebook.md:9-16`).
- Le domaine ne connaît ni Canvas, ni `document`, ni `navigator`, ni `fetch`.
- Le renderer et l'exporteur sont des ports ; l'implémentation navigateur vit dans l'infrastructure.
- Aucun dépôt n'est construit dans un écran (`docs/29-architecture-rulebook.md:72-104`).
- Aucun appel réseau dans le flux H1.
- Si H2 est décidé, le renderer vidéo est un second adaptateur du même port, pas une bifurcation du domaine.

### 5.3 Flux interdit avant le gate

```
Sélection → OAuth → API YouTube → upload → statut distant
```

Ce flux n'est pas décrit plus avant. Il exige un backend, un secret, une conformité et un consentement qui n'existent pas.

---

## 6. Modèle de données proposé

**Ce modèle n'est pas implémenté. Aucune migration n'est créée.**

```ts
// Proposition — ne pas créer avant VM-007-D11.
export type MomentFormat = 'story' | 'square' | 'landscape'; // à trancher

export interface MomentAttribution {
  translationId: string;
  translationName: string;
  licenseStatus: LicenseStatus; // type existant, src/domains/bible/registry.ts:23-27
  licenseNotice: string | null;
  imageCredit: string | null;
  imageSource: string | null;
}

export interface MomentBackground {
  kind: 'sober' | 'local-photo' | 'upload';
  id: string | null;
  credit: string | null;
}

export interface VerseMoment {
  id: string;
  bookId: string;
  chapterNumber: number;
  verseNumber: number;
  endVerse?: number;
  translationId: string;
  verseText: string;        // texte exact, jamais reformulé
  reference: string;        // ex. « Jean 3:16 »
  format: MomentFormat;
  background: MomentBackground;
  attribution: MomentAttribution;
  createdAt: string;        // ISO 8601, date réelle de création
}
```

**Points de vigilance :**

- `verseText` doit être le texte source, pas une reformulation. Le dépôt insiste sur la fidélité au texte (`docs/design/VERSE-DU-JOUR.md:20-22`).
- `attribution.licenseStatus` reprend le type existant `LicenseStatus` (`src/domains/bible/registry.ts:23-27`), pas une nouvelle énumération.
- `imageCredit` ne doit pas être rempli avec « Unsplash » tant que la provenance n'est pas vérifiée (`docs/design/photo-themes.md:7-17`).
- Aucun champ `youtubeVideoId`, `publishedAt`, `channelId` avant `VM-ADR-004`.
- Aucun champ de compteur, de série ou de classement.

### 6.1 Port de stockage proposé

```ts
// Proposition — ne pas créer avant VM-007-D11.
export interface IMomentRepository {
  listByUser(userId: string): Promise<VerseMoment[]>;
  getById(userId: string, momentId: string): Promise<VerseMoment | null>;
  upsert(userId: string, moment: VerseMoment): Promise<void>;
  remove(userId: string, momentId: string): Promise<void>;
}
```

Le port suit le motif existant (`src/infrastructure/repository/ports.ts:29-72`) : identifiant de propriétaire explicite, opérations asynchrones, aucune fuite d'implémentation. **Aucune implémentation mock n'est créée dans ce cycle.**

### 6.2 Clé de stockage proposée

```
versyflow:{userId}:moment:{momentId}
```

**Non implémentée.** Elle ne doit pas être créée avant que `VM-007-D11` ait statué sur la nécessité d'un stockage local. Un Moment peut très bien être un objet éphémère, jamais persisté.

---

## 7. Ports et frontières

| Port proposé | Responsabilité | Emplacement | Implémentation future |
| --- | --- | --- | --- |
| `IMomentRenderer` | Transformer un `VerseMoment` en image ou vidéo | Domaine ou `ports.ts` | `CanvasMomentRenderer` dans l'infrastructure |
| `IMomentExporter` | Remettre le fichier à l'utilisateur | Domaine ou `ports.ts` | `DownloadMomentExporter` / `ShareMomentExporter` |
| `IMomentRepository` | Persister les Moments, si décidé | Domaine ou `ports.ts` | `MockMomentRepository` en mode mock |
| `IMomentPublisher` | Publier sur une plateforme, si décidé | **Ne pas créer** | Aucun avant `VM-ADR-004` |

**Règle de dépendance :** les ports vivent dans le domaine ou dans `src/infrastructure/repository/ports.ts` selon le précédent existant. Les implémentations ne remontent jamais vers l'UI. Les écrans ne construisent pas de dépôt (`docs/29-architecture-rulebook.md:72-104`).

**Ce qui ne doit pas être fait :**

- Mettre `document.createElement('canvas')` dans un domaine.
- Mettre `fetch` dans un domaine (`docs/30-domain-rulebook.md:32-44`).
- Mettre un secret ou un jeton dans un composant.
- Faire d'un écran le propriétaire d'un dépôt.

---

## 8. Sécurité et conformité

### 8.1 Secrets et authentification

| Risque | Contrôle | Source |
| --- | --- | --- |
| Secret OAuth dans le bundle | Aucun secret côté client | `AGENTS.md:32` |
| Jeton dans le stockage local | À éviter ; un jeton distant exige un backend et un chiffrement | `VM-007-D5` |
| Requête réseau oubliée en mock | Garde-fou réseau | `src/dev/network-guard.ts:114-128` |
| Compte YouTube personnel utilisé sans consentement | Consentement explicite, compte propriétaire identifié | `VM-007-D3/D9` |

### 8.2 Conformité YouTube

**Constat : aucune note de conformité YouTube n'existe dans le dépôt** (§1.2 du cycle brief). Les points suivants sont des **questions à traiter**, pas des conclusions juridiques :

- Conditions d'utilisation de YouTube et Developer Policies applicables au cas d'usage.
- Quota d'API, limites d'upload, formats et métadonnées obligatoires.
- Règles de contenu, modération, contenu religieux, contenu pour enfants.
- Propriété du canal, transfert, révocation.
- Conservation des copies locales et distantes.
- Suppression et droit à l'oubli.
- Monétisation : aucune promesse, aucune fonctionnalité.

**Aucun de ces points ne peut être validé par un agent.** La revue est humaine (`VM-007-D4`).

### 8.3 Licences des textes

| Traduction | Licence | Export autorisé ? | Source |
| --- | --- | --- | --- |
| LSG 1910 | `VERIFIED_FREE` | Oui, avec attribution | `src/domains/bible/registry.ts:220-231` |
| KJV Cambridge | `VERIFIED_FREE` | Non aujourd'hui (dataset non livré, `available: false`) | `src/domains/bible/registry.ts:232-244` |
| Ostervald 1930 | `VERIFIED_FREE` | Non aujourd'hui (dataset non livré, `available: false`) | `src/domains/bible/registry.ts:245-260` |
| Darby 1865 | `LICENSE_REQUIRED` | **Non** | `src/domains/bible/registry.ts:261-270` |
| Autres | `CC-BY-SA`, `LEGAL_REVIEW_REQUIRED`, `UNVERIFIED` | **Non sans revue** | `src/domains/bible/registry.ts:23-27` |

Le catalogue de traductions compte 39 entrées, 38 `VERIFIED_FREE`, Darby en `LICENSE_REQUIRED` (`docs/bible/SOURCES-TRADUCTIONS.md:55`). **Un export ne doit jamais inclure une traduction `LICENSE_REQUIRED`, `LEGAL_REVIEW_REQUIRED` ou `UNVERIFIED`. Une traduction `CC-BY-SA` exige une attribution et une revue.**

### 8.4 Provenance des images

Le dépôt contient **deux affirmations contradictoires** :

- `docs/design/photo-themes.md:7-17` : le lot a été « régénéré intégralement par génération d'images » après un premier lot emprunté à Unsplash.
- `docs/design/theme-provenance.json:4-7` : « authentic optical photography », licence « Unsplash License ».
- `src/components/bible/verse-image-backgrounds.ts:59` : le crédit affiché est `${entry.name} · Unsplash`.

**Conséquence :** un export qui affiche « Unsplash » peut être faux. Avant toute publication, la provenance et le crédit doivent être vérifiés actif par actif (`VM-007-D7`). En attendant, l'export local peut rester disponible, mais aucun crédit ne doit être présenté comme vérifié.

**Exception réseau.** Le dialogue existant accepte une URL directe `images.unsplash.com` / `plus.unsplash.com` (`src/components/bible/verse-image-backgrounds.ts:79-116`) et charge alors l'image depuis un serveur distant en mode live (`src/components/bible/VerseActionBar.tsx:1362-1374`). Le mode mock la bloque (`src/dev/network-guard.ts:114-128`). Le flux H1 ne peut donc promettre « aucun réseau » que si cette option est exclue du Moment ou si elle est explicitement consentie et documentée. C'est une décision `VM-007-D7`, pas un détail d'implémentation.

### 8.5 Audio et musique

Aucun actif audio n'est présent (0 fichier). Aucune musique, voix ou effet sonore ne doit être ajouté sans licence vérifiée (`VM-007-D8`). Une musique « libre de droits » n'est pas automatiquement libre pour un usage commercial ou pour YouTube ; la vérification est humaine.

### 8.6 Données personnelles et consentement

- Un export local ne transmet rien. C'est le comportement par défaut.
- Un upload transmet du contenu, éventuellement lié à un profil ou à un enfant. Le consentement doit être explicite, jamais pré-coché (`AGENTS.md:86-88`, K01).
- Les profils familiaux existent (`src/domains/learner-profile`, `src/domains/family`) ; publier un Moment créé sous le profil d'un enfant exige une décision spécifique (`VM-007-D9`).
- Aucune télémétrie distante ne doit être ajoutée sans backend, consentement et ADR (`VM-ADR-008`).

### 8.7 Attribution et transparence

- L'attribution de traduction est déjà calculée (`src/components/bible/VerseActionBar.tsx:89-118`) et peinte dans l'export (`:672-684`).
- Le crédit d'image est déjà peint quand il existe (`:679-684`).
- L'écran doit distinguer **vérifié / estimé / non fait** (`AGENTS.md:86-88`). Un crédit non vérifié est « non fait », pas « vérifié ».
- Aucune mention « YouTube » ne doit apparaître dans l'interface avant que la fonctionnalité existe et soit conforme.

---

## 9. Stratégie de test future

**Aucun test n'est écrit dans ce cycle.** Après implémentation :

| Niveau | Objet | Exigence |
| --- | --- | --- |
| Unitaire | `MomentSpec`, mise en page, calcul de l'attribution | Fonctions pures, aucun DOM |
| Composant | Aperçu, états, focus, Échap | Testing Library, comportements réels |
| Navigateur | Dimensions, contraste, zoom, RTL, réseau | Playwright, matrice §8 de `ux/EXPERIENCE.md` |
| Non-régression | Export carré existant | Les tests existants de `VerseActionBar` doivent rester verts (`tests/design/verse-action-bar-capsule.test.tsx`) |

Les gates de qualité du dépôt s'appliquent : documentation, architecture, compilation, lint, types, tests, performance, accessibilité, i18n, validation produit (`docs/33-quality-gates.md:12-95`). Le gate 8 exige notamment des cibles de 44 × 44 pt et des libellés VoiceOver/TalkBack (`docs/33-quality-gates.md:70-77`).

---

## 10. Ce qui reste à valider humainement

1. La définition d'un Moment (`VM-007-D1`).
2. Le format cible (`VM-007-D2`).
3. Le périmètre YouTube (`VM-007-D3`).
4. La conformité YouTube et son responsable (`VM-007-D4`).
5. Le modèle d'authentification et l'absence de secret côté client (`VM-007-D5`).
6. Les traductions autorisées à l'export (`VM-007-D6`).
7. La provenance et le crédit des images (`VM-007-D7`).
8. Les droits audio (`VM-007-D8`).
9. Le consentement et la conservation (`VM-007-D9`).
10. Le contrat d'accessibilité (`VM-007-D10`).
11. Le modèle de données et toute migration (`VM-007-D11`).
12. Les critères de succès et d'arrêt (`VM-007-D12`).
13. L'identité de marque et de canal (`VM-007-D13`).

**Tant que ces décisions ne sont pas prises, l'architecture reste une proposition.** Aucun ADR n'est accepté, aucun port n'est créé, aucune migration n'est écrite.

---

## 11. Sources

- `AGENTS.md:23-32`, `:36-89`
- `docs/28-constitution.md:50-53`
- `docs/29-architecture-rulebook.md:7-24`, `:26-70`, `:72-104`, `:106-120`
- `docs/30-domain-rulebook.md:9-16`, `:32-44`
- `docs/33-quality-gates.md:12-95`
- `docs/design/design-tokens.md:17-33`, `:57-69`, `:118-128`
- `docs/design/photo-themes.md:7-17`, `:112`
- `docs/design/theme-provenance.json:4-7`
- `docs/design/VERSE-DU-JOUR.md:20-22`
- `docs/bible/SOURCES-TRADUCTIONS.md:55`
- `src/infrastructure/repository/ports.ts:1-11`, `:29-72`
- `src/infrastructure/repository/mode-repositories.ts:1-13`
- `src/dev/mode.ts:1-22`
- `src/dev/network-guard.ts:12-23`, `:114-128`
- `src/domains/bible/registry.ts:23-27`, `:218-270`
- `src/components/bible/VerseActionBar.tsx:75-87`, `:89-118`, `:497-519`, `:560-715`, `:901-987`, `:1241-1253`
- `src/components/bible/verse-image-backgrounds.ts:42-61`, `:118-126`
- `src/styles/globals.css:1010-1028`, `:4009-4010`
- `app/settings/backup.tsx:45-55`
- `scripts/design/audit-playbook-browser.cjs:1-9`
