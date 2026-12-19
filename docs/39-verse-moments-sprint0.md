# 39 — Verse Moments · Sprint 0 : audit, architecture et conformité

> Rapport de Sprint 0 pour la spécification `docs/38-verse-moments.md`.
> Périmètre : tâches VM-001 à VM-007 (section 14 de la spec).
> Statut : **préparation terminée côté agent ; validation humaine requise** (VM-007, gate G0).
> Aucun code fonctionnel n'est ajouté par ce sprint. Les tâches `TODO` restent non exécutées tant que la validation n'est pas faite.

---

## 0. Synthèse

| Tâche  | Objet                                                | Statut                                                          | Preuve                               |
| ------ | ---------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------ |
| VM-001 | Audit réel du dépôt (stack, chemins, scripts, tests) | **Fait** (section 1)                                            | Commandes exécutées, voir §1.4       |
| VM-002 | Divergence README / `package.json`                   | **Résolue proposée** (section 2) — à acter en ADR               | Sources concordantes, voir §2        |
| VM-003 | Matrice de conformité YouTube                        | **Fait en brouillon** (section 3) — relecture juridique requise | Sources officielles citées           |
| VM-004 | Contrats du domaine                                  | **Brouillon** (section 4)                                       | Interfaces conceptuelles à revoir    |
| VM-005 | Modèle canonique                                     | **Brouillon** (section 5)                                       | Types à figer après revue            |
| VM-006 | Gates de publication                                 | **Brouillon** (section 6)                                       | Tests de règles à écrire en Sprint 1 |
| VM-007 | Validation par les responsables                      | **Non fait — bloquant**                                         | ADR à approuver par un humain        |

**Blocages à lever avant Sprint 1 :**

1. Approbation des ADR-VM-001 à 010 (section 7) par le responsable produit et le responsable technique.
2. Revue juridique ou de conformité YouTube (la matrice de la section 3 n'est pas un avis juridique ; la spec §15.3 interdit de déléguer cette validation à un agent).
3. Décision sur la source des données éditoriales (voir §5.3, « contenu manuel » vs autre source).

---

## 1. VM-001 — Audit du dépôt

### 1.1 Stack confirmée

| Élément      | Constat                                                                                                                    | Source                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| UI           | React 18.3.1, TypeScript                                                                                                   | `package.json`                                              |
| Build        | Vite 6, `vite.config.ts`                                                                                                   | `package.json`, README                                      |
| Shell mobile | Capacitor 8 (`@capacitor/core` ^8.5.1, android, ios)                                                                       | `package.json`, `capacitor.config.ts`                       |
| UI kit       | `@ionic/react` ^7 + Tailwind 3.4 + Radix                                                                                   | `package.json`                                              |
| Routage      | `react-router-dom` ^7 ; les écrans vivent dans `app/` mais sont importés depuis `src/main.tsx` (ex. `../app/(tabs)/index`) | `src/main.tsx`                                              |
| État         | zustand ^5                                                                                                                 | `package.json`                                              |
| FSRS         | `ts-fsrs` ^5.4.2 ; moteur `src/domains/fsrs/` (`ts-fsrs-engine`, `wasm-engine`, `fallback-engine`)                         | `package.json`, `src/domains/fsrs/`                         |
| i18n         | i18next ^27, react-i18next                                                                                                 | `package.json`, `src/i18n/`                                 |
| Stockage     | Local uniquement (`@capacitor-community/sqlite` côté mobile, repositories locaux)                                          | `docs/09-architecture.md`, `src/infrastructure/repository/` |
| Backend      | **Aucun** (« 100 % frontend »)                                                                                             | `AGENTS.md` (bloc BACKEND)                                  |
| Expo         | **Absent** : aucune dépendance `expo*`, aucun import `expo-router`                                                         | `package.json`, `grep` sur `app/` et `src/`                 |

Le dossier `app/` suit une convention de nommage proche d'Expo Router (`(tabs)`, `+not-found.tsx`), mais ce n'est **pas** un projet Expo : il est consommé par Vite comme des modules React ordinaires.

### 1.2 Chemins existants à réutiliser (et non réimplémenter)

Conformément au principe 6 de la spec (réutilisation des capacités) :

| Besoin Verse Moments               | Module existant                                                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Résolution de références bibliques | `src/domains/bible/` (`parser.ts`, `entities.ts`, `registry.ts`, `canon-maps.ts`), exporté par `src/domains/bible/index.ts`  |
| Texte biblique par traduction      | `src/domains/bible/repository.ts`, `src/services/bible-text-service.ts`, `src/services/bible-service.ts`                     |
| Planification FSRS                 | `src/domains/fsrs/` (`index.ts`, `engine.ts`, `rating.ts`), `src/services/fsrs-factory.ts`                                   |
| Comparaison de rappel              | `src/domains/memorization/comparison-engine.ts`, `src/capabilities/comparison/`, `src/services/recall-comparison-service.ts` |
| Passage / session de mémorisation  | `src/domains/memorization/` (`practice-passage.ts`, `session-engine.ts`, `service.ts`)                                       |
| Événements de domaine              | `src/domains/events.ts` (`DomainEventTypes`, `eventBus`)                                                                     |
| Télémétrie                         | `src/domains/telemetry/`, `src/services/telemetry-service.ts`                                                                |
| Ports de repository                | `src/infrastructure/repository/ports.ts`, `mode-repositories.ts`                                                             |

**Absent aujourd'hui (aucune occurrence de `youtube`, `video` ou `sermon` dans `src/` ou `app/`) :** tout le périmètre Verse Moments est à créer. Le seul mot « youtube » du dépôt est dans `docs/38-verse-moments.md`.

### 1.3 Conventions de tests et scripts

- Framework : **Vitest** (`vitest.config.ts`, environnement `jsdom`, setup `tests/setup.ts`), **297 fichiers de tests** sous `tests/` (`unit/`, `domains/`, `integration/`, `design/`, `api/`, `e2e/`, `semantic/`).
- Scripts utiles : `typecheck` (`tsc -p tsconfig.app.json --noEmit`), `lint` (ESLint), `test` (`vitest run`), `verify` (chaîne complète : typecheck, lint, tests design, audits playbook/plan/i18n).
- Pipeline CI : `.github/workflows/ci-cd.yml` (quality-gate : typecheck, lint, tests, data en parallèle, puis build web et mobile).
- Dossier de domaine à suivre pour les nouveaux modules : `docs/09-architecture.md` (« Nouveau domaine : créer `src/domains/<nom>/` (entités + port), implémenter le port dans `src/dev/mock/repositories.ts`, l'exposer dans `mode-repositories.ts`, orchestrer depuis `src/services/` »).

### 1.4 Preuves d'exécution (baseline avant tout changement)

| Commande                                | Résultat                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                | Échec sur `better-sqlite3` (compilation native `node-gyp`) ; **contournement : `npm ci --ignore-scripts`**, succès (891 paquets) |
| `npx tsc -p tsconfig.app.json --noEmit` | **OK** (exit 0)                                                                                                                  |
| `npx vitest run`                        | **OK** : 297 fichiers de tests passent                                                                                           |

> Point d'attention pour l'environnement : l'installation normale échoue sur `better-sqlite3` dans le sandbox. Ce n'est pas bloquant pour Sprint 0, mais à documenter pour les développeurs (ou à résoudre avec une version de Node supportée).

---

## 2. VM-002 — Divergence README / `package.json`

**Constat.** La spec §3 signalait un README mentionnant React Native/Expo. Vérification :

- Le **README actuel** annonce React 18, TypeScript, Vite 6, Capacitor 8, Tailwind, FSRS : **pas d'Expo**.
- `docs/09-architecture.md` (l. 12) : « ni Expo, ni backend ».
- `AGENTS.md` : « 100 % frontend ».
- Les **seules** mentions résiduelles de React Native/Expo sont dans `docs/02-principes-produit.md` (l. 11, 164, 166) et `docs/06-design-system.md` (§3 « Composants UI (React Native) ») : ce sont des conventions héritées d'une phase antérieure.

**Décision proposée (ADR-VM-000, à acter) :**

> La stack de référence est **React 18 + TypeScript + Vite + Ionic/Capacitor + Tailwind + ts-fsrs**, en architecture frontend-only sans backend runtime. Les mentions React Native / Expo sont historiques. Verse Moments ne migre pas de framework.

**Action de nettoyage recommandée** (hors Sprint 0, à planifier) : ajouter un bandeau « historique » à `docs/02-principes-produit.md` et `docs/06-design-system.md`, comme cela a été fait pour `docs/37-finition-premium.md`.

---

## 3. VM-003 — Matrice de conformité YouTube

> **Avertissement.** Cette matrice résume les conditions publiques consultées pendant le Sprint 0. Elle n'est pas un avis juridique et ne remplace pas la revue de conformité prévue (spec §15.3). Les conditions YouTube évoluent : à revalider avant tout Gate G1.

### 3.1 Sources consultées

- Conditions d'utilisation YouTube (`youtube.com/static?template=terms`, version du 15 décembre 2023) : §« Permissions and Restrictions » (accès, reproduction, téléchargement interdits sauf autorisation expresse du Service ou écrite de YouTube ; accès automatisé interdit ; contournement interdit).
- YouTube API Services — Developer Policies (`developers.google.com/youtube/terms/developer-policies`) : contenu audiovisuel (interdiction de télécharger, mettre en cache, stocker des copies, rendre disponible hors ligne, séparer ou modifier les composantes audio/vidéo) ; interdiction de facturer le visionnage ou de conditionner l'accès à une action ; attribution YouTube à préserver.
- YouTube API Services — Required Minimum Functionality (`developers.google.com/youtube/terms/required-minimum-functionality`) : le lecteur intégré doit être affiché avec une taille minimale de 200 × 200 px ; le client doit transmettre un **HTTP Referer** identifiant l'application ; aucune superposition ne doit masquer ou obscurcir le lecteur ; lecture automatique encadrée.

### 3.2 Matrice

| #   | Exigence                                                                     | Source                                                                            | Impact sur Verse Moments                                                                                         | Conforme par conception ?             | Gate   |
| --- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------ |
| C1  | Pas de téléchargement, cache ou copie de la vidéo/audio                      | Developer Policies (contenu audiovisuel) ; ToS                                    | Aucun fichier média ; aucune extraction ; pas de cache du flux                                                   | Oui si ADR-VM-003 respectée           | G1     |
| C2  | Pas de lecture hors ligne du contenu YouTube                                 | Developer Policies                                                                | Une vidéo n'est jamais jouée hors ligne ; la mémorisation reste hors ligne (texte/FSRS)                          | Oui                                   | G1, G3 |
| C3  | Pas de séparation ni modification audio/vidéo                                | Developer Policies                                                                | Pas de découpe MP4, pas de piste audio isolée                                                                    | Oui                                   | G1     |
| C4  | Lecture via le lecteur officiel uniquement                                   | ToS (« Embeddable Player ») ; RMF                                                 | `VideoPlayerPort` adossé au lecteur IFrame officiel (ADR-VM-004)                                                 | Oui si adaptateur officiel            | G3     |
| C5  | Taille minimale du lecteur 200 × 200 px (recommandé 480 × 270)               | RMF                                                                               | Contrainte d'UI du feed et du lecteur                                                                            | À vérifier sur appareils              | G3     |
| C6  | Référer HTTP transmis par le client                                          | RMF (WebView mobile : Referer à définir explicitement)                            | **Risque élevé** dans Capacitor : l'app mobile doit transmettre un Referer valide ; à valider sur Android et iOS | **Non vérifié**                       | G3     |
| C7  | Aucune superposition sur le lecteur                                          | RMF                                                                               | Pas de bouton ou badge au-dessus du lecteur ; la transcription ou l'explication sont hors zone du lecteur        | À vérifier en UI                      | G3     |
| C8  | Pas de lecture automatique non conforme ; un seul lecteur autoplay par écran | RMF                                                                               | Autoplay désactivé par défaut ; un seul lecteur actif                                                            | Oui si configuré                      | G3     |
| C9  | Pas de contournement des restrictions (géographie, âge, confidentialité)     | ToS ; spec §2.2                                                                   | Le lecteur officiel affiche les erreurs ; pas de contournement                                                   | Oui                                   | G1     |
| C10 | Pas d'accès automatisé (scraping)                                            | ToS (§3 des restrictions)                                                         | Aucun scraping de pages YouTube ni de sous-titres                                                                | Oui si ADR respectée                  | G1     |
| C11 | Sous-titres : récupération uniquement par voie autorisée                     | Developer Policies / Data API (captions.download nécessite OAuth du propriétaire) | Pas de connecteur de sous-titres YouTube ; transcriptions uniquement fournies par le détenteur des droits (M03)  | Oui                                   | G1     |
| C12 | Pas de frais pour regarder ; pas de conditionnement de l'accès à une action  | Developer Policies                                                                | Verse Moments gratuit ; aucune action YouTube requise pour lire                                                  | Oui                                   | G1     |
| C13 | Attribution YouTube préservée                                                | Developer Policies                                                                | Ne pas masquer le branding ni le nom de la chaîne du lecteur                                                     | À vérifier en UI                      | G3     |
| C14 | Données API soumises à expiration et actualisation                           | Developer Policies (règles de conservation, III.E.4 selon sources secondaires)    | Pas de métadonnées API conservées au-delà de la politique ; actualisation ou suppression                         | **À confirmer** sur le texte officiel | G1     |
| C15 | Pas de métriques YouTube transformées en score propriétaire de qualité       | Developer Policies (dérivation de métriques) ; spec §2.2                          | Aucun score de prédicateur fondé sur les vues ou likes                                                           | Oui par conception                    | G1     |
| C16 | Aucune donnée personnelle YouTube collectée au-delà du nécessaire            | ToS ; spec principe 9                                                             | Pas de tracking du lecteur ; télémétrie minimale                                                                 | Oui si télémétrie minimisée           | G1     |

### 3.3 Points à trancher avant Gate G1

1. **Clé API YouTube Data.** Le lecteur IFrame n'exige pas de clé. Pour le MVP, **proposition : ne pas utiliser la Data API**, ce qui supprime le besoin de secret, de quotas et de proxy (cohérent avec le frontend-only). Les métadonnées (titre, chaîne) peuvent être saisies par l'éditeur dans le catalogue, avec la source documentée.
2. **Referer en WebView mobile (C6).** Preuve à produire : test sur Android et iOS d'un `https://www.youtube.com/embed/{id}` chargé depuis la WebView Capacitor, avec Referer valide. Sans cela, le lecteur peut fonctionner dégradé (`Failure to comply … might result in reduced functionality`).
3. **Texte officiel de conservation (C14).** Confirmer la durée et les règles avant de coder un cache de métadonnées.

---

## 4. VM-004 — Contrats du domaine (brouillon)

Périmètre : interfaces **conceptuelles**, à traduire dans `src/domains/verse-moments/` en Sprint 1. Elles reprennent la spec §5 et §7, sans les rendre contraignantes avant revue.

| Contrat                        | Rôle                                               | Dépendances autorisées                                                                    |
| ------------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `VideoSource` (M01)            | Référence de source, sans lien au seul YouTube     | Aucune                                                                                    |
| `SermonSegment`                | Plage temporelle + verset + explication            | `VideoSource`, `BibleReference` (domaine Bible existant)                                  |
| `VideoProviderPort`            | Résolution et disponibilité                        | Adaptateur (hors domaine)                                                                 |
| `VideoPlayerPort`              | Ouverture à un instant, pause, reprise, libération | Adaptateur lecteur officiel (hors domaine)                                                |
| `SegmentRepository`            | Lecture du catalogue publié                        | `infrastructure/repository/ports.ts`                                                      |
| `AuthorizedTranscriptProvider` | Ingestion d'une transcription autorisée            | Activé seulement si `processingPermission === "approved"`                                 |
| `ContextAnalysisPort`          | Analyse contextuelle                               | Gate G7 ; jamais en runtime utilisateur                                                   |
| `CatalogValidator`             | Validation avant export                            | Schéma et règles de la section 6                                                          |
| `LearningConnector` (M09)      | Passage vers mémorisation                          | `src/domains/memorization/`, `src/domains/fsrs/` (réutilisation, pas de réimplémentation) |

**Règles de frontière (à tester en Sprint 1) :**

- `src/domains/verse-moments/` n'importe **ni** SDK YouTube, **ni** SDK IA, **ni** React/Ionic/Capacitor.
- Les adaptateurs vivent dans `src/infrastructure/` ; les services d'orchestration dans `src/services/`.
- Le moteur de mémorisation ne dépend jamais du lecteur vidéo.

**Point ouvert.** La spec §7.1 expose `endSeconds` dans `openAt`. Le lecteur officiel ne garantit pas l'arrêt exact à `endSeconds` dans toutes les configurations : le contrat doit traiter la fin de plage comme **indicative** et prévoir un test sur appareil (G3).

---

## 5. VM-005 — Modèle canonique (brouillon)

### 5.1 Entités

Selon la spec §6. Champs à figer après revue :

- `VideoSource` : `id`, `provider`, `externalId`, `canonicalUrl`, `availability`, `rightsStatus`, `provenanceRecordId`, `createdAt`, `updatedAt`.
- `SermonSegment` : identifiant unique, `sourceId`, `startSeconds`, `endSeconds`, références bibliques résolues, explication (les deux plans : discours du prédicateur / texte biblique), `status`, `reviewRequired`, `catalogVersion`.
- `CatalogVersion` : version, date, hash du contenu, validation.

### 5.2 Invariants (à tester)

- `startSeconds >= 0`, `endSeconds > startSeconds`, bornes cohérentes avec la durée connue.
- Identifiant unique par `(provider, externalId, startSeconds)` ; deux sources identiques ne créent pas de doublon (spec M01).
- `rightsStatus ∈ {cleared}` requis pour `published`.
- Aucun segment `published` sans `provenanceRecordId` ni revue approuvée.

### 5.3 Source des données éditoriales

La spec laisse ouvert le mode de saisie. Proposition de Sprint 0 : **saisie manuelle par l'éditeur** (timecodes, références, explication) dans un fichier JSON versionné, validé par `CatalogValidator`. Cela évite tout traitement automatique du contenu YouTube dans le MVP (ADR-VM-003, ADR-VM-008).

---

## 6. VM-006 — Gates de publication (brouillon)

Un segment ne peut être exporté que si **toutes** les conditions suivantes sont vraies (spec §9.3, complétées) :

| #   | Condition                                                                      | Type de vérification     |
| --- | ------------------------------------------------------------------------------ | ------------------------ |
| P1  | Schéma JSON valide                                                             | Test de contrat          |
| P2  | Identifiant unique                                                             | Test de contrat          |
| P3  | `VideoSource` connue du registre                                               | Test de contrat          |
| P4  | `rightsStatus === "cleared"` et `provenanceRecordId` renseigné                 | Test de règle            |
| P5  | Timecodes valides (`0 ≤ start < end`, monotones dans une même source)          | Test unitaire            |
| P6  | Références bibliques résolues par le domaine Bible (aucune référence inventée) | Test unitaire            |
| P7  | Explication présente, deux plans distincts                                     | Test de contrat          |
| P8  | Revue humaine approuvée si `confidence` faible ou `reviewRequired`             | Test de règle + workflow |
| P9  | Aucune donnée interdite (pas de transcription non autorisée, pas de média)     | Test de conformité       |
| P10 | Version de catalogue définie                                                   | Test de contrat          |
| P11 | **Ajout** : attribution YouTube et lien canonique présents dans l'export       | Test de contrat          |

Les tests P1 à P11 seront écrits **avant** l'adaptateur (spec §21, étape 5).

---

## 7. VM-007 — ADR à valider (non approuvées)

Statut actuel : **Proposé** pour toutes les entrées. Aucune n'est acceptée par cet agent.

| ADR                   | Décision                                                | Remarque Sprint 0                       |
| --------------------- | ------------------------------------------------------- | --------------------------------------- |
| ADR-VM-000 (nouvelle) | Stack de référence React/Ionic/Capacitor, frontend-only | Résout VM-002 ; à acter en premier      |
| ADR-VM-001            | YouTube source audiovisuelle du MVP                     | Confirmée par la matrice §3             |
| ADR-VM-002            | Vidéos hébergées par YouTube                            | Confirmée                               |
| ADR-VM-003            | Aucun fichier audiovisuel téléchargé                    | Confirmée (C1–C3)                       |
| ADR-VM-004            | Lecteur officiel obligatoire                            | Confirmée ; Referer (C6) à prouver      |
| ADR-VM-005            | Segments = plages temporelles                           | Confirmée ; `endSeconds` indicatif (§4) |
| ADR-VM-006            | Catalogue versionné et exportable                       | Confirmée (§5, P10)                     |
| ADR-VM-007            | Mémorisation réutilise les domaines existants           | Confirmée (§1.2)                        |
| ADR-VM-008            | Automatisation soumise à un gate                        | Confirmée ; reste bloquée jusqu'à G7    |
| ADR-VM-009            | Publication avec revue                                  | Confirmée (P8)                          |
| ADR-VM-010            | Pas de backend runtime sans ADR séparée                 | Confirmée (AGENTS.md)                   |

**Décisions nouvelles à acter (proposées par ce rapport) :**

- **ADR-VM-011 :** pas de Data API YouTube dans le MVP (lecteur IFrame sans clé ; métadonnées saisies par l'éditeur). Alternative : Data API via clé exposée — **rejetée** car elle contredit le frontend-only et impose un secret côté client.
- **ADR-VM-012 :** aucun connecteur de sous-titres YouTube.

---

## 8. Gate G0 — état

| Critère                           | État                                       |
| --------------------------------- | ------------------------------------------ |
| Audit réel du dépôt               | ✅ Fait (§1)                               |
| ADR et contrats approuvés         | ❌ En attente de validation humaine (§7)   |
| Frontières de conformité définies | ⚠️ Définies ; revue juridique requise (§3) |

**G0 n'est pas franchi.** Sprint 1 ne doit pas démarrer avant approbation des ADR et de la matrice de conformité.

---

## 9. Prochaines actions

1. Responsable produit : relire la matrice §3 et trancher §3.3 (clé API, source éditoriale).
2. Responsable technique : approuver ADR-VM-000 et ADR-VM-011/012 ; valider les contrats §4.
3. Responsable conformité : revue de la matrice §3 avant tout Gate G1.
4. Équipe : prévoir un test sur appareil Android et iOS pour C6 (Referer) et C7 (superpositions).
5. Une fois G0 validé : ouvrir Sprint 1 (fondation du domaine, tests avant adaptateur).
