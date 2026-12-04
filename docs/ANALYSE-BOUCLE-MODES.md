# Analyse — les modes actuels vs la roadmap, et ce qu'il faut pour valider la « boucle mode complémentaire »

> Date : 2026-11-30 · Branche : `arena/201053c9-versyflow` · Référence de code : après merge de la PR #27 (`f756718`)
> Statut documentaire : **analyse et décisions de périmètre — aucun mode n'est codé.**
> Sources primaires : code actuel (`app/`, `src/`), `docs/ROADMAP-VERSYFLOW.md`, `docs/24-recall-patterns-library.md`, `docs/23-memory-engine-spec.md`, `docs/25-retrieval-analytics-spec.md`, `src/domains/memorization/attempt-contract.ts`.

---

## 1. Objet et méthode

Cette analyse répond à une question précise :

> Parmi les modes de mémorisation existants et ceux encore proposés par la roadmap, lesquels doivent être codés — un, deux ou trois — pour **valider une « boucle mode complémentaire »** ?

Méthode : lecture du code livré (composants d'atelier, couche pédagogique FSRS, contrats de tentative, recommandations de stratégie), puis confrontation au catalogue de modes proposé par la roadmap. Chaque fait cité renvoie à un fichier ; rien n'est inféré des documents de spécification sans vérification dans le code.

**Principe non négociable rappelé** (aligné sur `docs/ROADMAP-VERSYFLOW.md`) : aucun verset n'est inutile, car toute Écriture est inspirée de Dieu. Les priorités P1/P2/P3 de cette analyse désignent un **ordre d'apprentissage et une priorité pédagogique**, jamais une valeur relative des textes.

---

## 2. Ce qui est livré aujourd'hui (vérifié dans le code)

### 2.1 Les quatre modes de l'atelier (`app/memorization/workspace.tsx`)

| Mode (UI) | Modality FSRS (`pedagogy.ts`) | Famille (`attempt-contract.ts`) | Mesure | Rôle pédagogique |
|---|---|---|---|---|
| **G · Révéler** (`ModeReveal.tsx`) | `discover` | `anchor` | Aucune mesure de performance (`accuracy = 1` par construction) ; `reconcileModalityReview` plafonne une carte neuve à 1 j et applique un cooldown de session pour les modes légers | Créer la première trace en sécurité (élaboration, double codage). Ne prouve jamais une mémoire |
| **E · Masquer** (`ModeMask.tsx`) | `cloze` | `reconstruct` | Score objectif `cloze-accuracy`, `maskRatio`, observations par mot (`wordObservations`) ; les indices masqués privilégient les mots les plus oubliés (`forgottenFirst` ← `wordPerformance`) | Récupération **cued** : la zone entre reconnaître et produire ; seul mode qui cible les erreurs réelles de l'apprenant |
| **F · Cartes** (`RecallFlipCard` / `ModeCards.tsx`) | `flashcard` | `recall` | `durationMs`, `flipCount`, `firstRecallMs` → recommandation EASY/GOOD/HARD ; **aucun score objectif** ; `onRecommendNext` ne transmet qu'un booléen (note ≥ GOOD ? 1 : 0) | Récupération à effort, auto‑évaluation honnête (métacognition), distincte de toute mesure |
| **D · Écrire** (`ModeWrite.tsx`) | `write` | `verify` | Score objectif `written-lcs` (LCS), occurrences de mots répétés ratées, `referenceCorrect` (référence rappelée **de mémoire**), `priorFeedbackViews` | Preuve de maîtrise sans complaisance : production totale, motrice + sémantique |

### 2.2 Le mécanisme de révision — pas un cinquième mode

`review` (`app/review/session.tsx`, `app/review/queue.tsx`, modality `review`, famille `recall`) est la **colle d'ordonnancement** de la boucle : file FSRS, « Reprise douce » (`buildGentleBacklogPlan`), tap‑to‑reveal, previews d'intervalles, `recordLearningAttempt`‑équivalent via `updateRecordAfterReview` + ledger anti‑double‑comptage. Sans lui, la boucle n'est pas fermée dans le temps ; mais ce n'est pas un exercice supplémentaire.

### 2.3 Le flux de session par passage

`app/memorization/session.tsx` (passage complet, engine `createWorkspaceEngine`, brouillon reprise, écriture du ledger) et les écrans hérités `app/memory/recall-writing.tsx` — ce dernier est un **doublon fonctionnel d'Écrire** encore routé via la capacité `recall-writing` (`app/memorization/start.tsx`, `PLAYABLE_STRATEGIES`). Dette assumée, hors périmètre de cette analyse.

### 2.4 L'état réel de la « boucle » codée — et ce qui lui manque

Vérifié dans `app/memorization/workspace.tsx` :

- `recommendedNext` n'est qu'une **règle linéaire à seuil** : Révéler complet → `mask` ; Masquer (ratio ≥ 0.9) → `cards` ; Cartes (note ≥ GOOD, **binaire 1/0**) → `write` ; Écrire n'émet aucune recommandation.
- `passToNext` saute au mode suivant dans l'ordre fixe `['reveal', 'mask', 'cards', 'write']`.
- Le signal émis par Cartes ignore `flipCount` et `durationMs` (alors que `evaluateLearningAttempt` les exploite pour la notation).
- `StrategyRecommendor` (`src/services/strategy-recommender.ts`) existe — API contexte + legacy `recommendStrategy()`, vocabulaire `progressive-masking / smart-masking / flashcard / recall-writing` — mais **n'est pas branché dans l'atelier** ; il sert la file de révision.
- Aucun test ne couvre le **contrat de transition** entre modes ; les tests actuels couvrent les modes et le statut d'atelier (`tests/design/memorization-modes.test.ts`), pas la chaîne.
- **Écrire ne referme rien** : après vérification, aucune transition vers la file de révision n'est proposée ; la boucle « vérification → re‑reconstruction au prochain cycle FSRS » reste manuelle.

Conclusion intermédiaire : **la boucle existe comme squelette linéaire à seuil, pas comme une boucle validée.** Le maillon objectif manquant est entre Cartes (auto‑noté) et Écrire (production totale).

---

## 3. Catalogue des modes encore proposés par la roadmap, au crible

Sources : `docs/ROADMAP-VERSYFLOW.md` §4–5, `docs/24-recall-patterns-library.md`, `docs/23-memory-engine-spec.md`. Verdict = pertinence pour la **boucle de récupération**, pas valeur pédagogique générale.

### Famille A — Assimilation & ancrage
| Mode proposé | Statut | Verdict pour la boucle |
|---|---|---|
| Contexte canonique | Partiel (explorateur biblique) | Support d'élaboration en amont ; ne mesure pas la récupération → hors boucle |
| Méditation (lectio divina) | ❌ | Intégration affective, explicitement **non notée** → exclu par principe |
| Ancrage sonore / audio | ❌ (Horizon 2) | Double codage ; bloqué par licences musicales + consentement ; aucune mesure mémorielle → hors boucle |

### Famille B — Récupération
| Mode proposé | Statut roadmap | Verdict pour la boucle |
|---|---|---|
| **Rappel par référence (P‑005 / M‑014)** : « Jean 3:16 » → texte | ❌ · **P1** (Famille B « Priorité de construction », Horizon 1 #3 ; introduction après ~20 versets maîtrisés) | **Maillon manquant.** Récupération **objective** (LCS sur le texte produit) à intensité intermédiaire entre Cartes et Écrire ; clôture l'axe référence↔texte dans les deux sens |
| Rappel libre intégral (P‑003 / P‑004) | ❌ | **Déjà livré en substance** par Écrire (texte + référence depuis la mémoire, LCS). Recoder dupliquerait la modalité `write` → rejet |
| Première lettre / squelette (P‑006 / M‑005) | ❌ · V1 | Scaffold de séquence standardisé ; redondant avec un Cloze à densité ≥ 80 % ; pertinent surtout > 20 mots → option, pas besoin |
| Entrelacement inter‑versets / multi‑collections (P‑009 / M‑008) | Partiel (file FSRS) · Horizon 1 #1 | Motif de **composition de session**, pas un exercice de passage ; la file le porte déjà → hors boucle atelier |

### Famille C — Reconstruction
| Mode proposé | Statut roadmap | Verdict pour la boucle |
|---|---|---|
| **Heat words / mots à risque (M‑006)** | Signal ✅ (`WordFailureTracker`, `wordPerformance`, `forgottenFirst` priorisé dans Masquer) · **UI ❌** · **P2** (Horizon 1 #2 « visible et réversible ») | Ferme le circuit **erreur → exercice ciblé → correction**. Pas une nouvelle modalité FSRS ; un composant + copie. Candidat naturel au 2ᵉ mode |
| Segmentation / chunking (P‑007 / M‑011) | ❌ · pour versets > 15–20 mots | Forme d'exercice (décomposition), pas famille modale ; réalisable **dans** Masquer/Écrire sans nouveau contrat |
| Remise en ordre de mots | ❌ | Non prioritaire ; la roadmap privilégie le cloze en français |

### Familles D — Vérification
| Mode proposé | Statut roadmap | Verdict pour la boucle |
|---|---|---|
| Vérification croisée (lecture à voix haute + écoute) | ❌ · P2 | Nécessite un modèle audio licencié ou synthétisé localement ; mesure = comparaison à la lecture modèle ; hors boucle (contrainte licence) |
| Diff lisible post‑écriture | Partiel (occurrences + word‑diffs livrés dans Écrire) | **À finir** (Horizon 1 #4) plutôt qu'à créer ; amélioration d'UX de D, pas un mode |

### Famille E — Consolidation & long terme
| Mode proposé | Statut roadmap | Verdict pour la boucle |
|---|---|---|
| Sur‑apprentissage (M‑009) | ❌ · stabilité > 60 j | Option de la file review, jamais culpabilisante ; FSRS couvre l'essentiel → hors boucle atelier |
| Entrelacement multi‑collections (P‑009) | Horizon 1 #1 | Voir Famille B → file, pas un mode |

### Famille F — Compréhension & intégration
Paraphrase, explication à voix haute, mise en application, liens canoniques : ❌ P2. Famille d'élaboration, explicitement distincte du test de récupération — **ne valide pas la boucle** (et ne doit pas être notée comme un quiz).

### Famille G — Transmission & communauté
Culte domestique guidé (Horizon 2 #1), défis familiaux (partiel ✅), enseigner pour ancrer (effet Protégé, ❌), mémoire partagée (❌) : famille sociale/missionnaire. **Ne valide pas la boucle** ; c'est l'horizon suivant du produit, pas un maillon.

---

## 4. Verdict — un, deux ou trois modes ?

### 4.1 Le minimum honnête : UN mode (P‑005 Rappel par référence)

Sans lui, « boucle » = chaîne linéaire à seuil dont le seul verrou objectif après Masquer est à l'extrémité maximale (Écrire). Avec lui :

**Ancrage** (Révéler) → **Reconstruction cued** (Masquer, objectif + ciblage réel) → **Récupération auto‑notée** (Cartes) → **Récupération objective cued** (Référence → texte, LCS) → **Vérification totale** (Écrire, LCS + référence) → **Révision espacée** (`review` / FSRS) → retour à la reconstruction au prochain cycle.

Les quatre familles de retrieval sont couvertes ; un seul maillon reste auto‑déclaré (Cartes, volontairement — c'est sa fonction). P‑005 est en outre un **P1 explicite** de la roadmap (Famille B, Horizon 1 #3), et `reference-recall` existe déjà comme valeur `ExerciseStrategy` (`src/domains/memorization/entities.ts`, liste « future ») et en télémétrie (`src/domains/telemetry/entities.ts`) — le vocabulaire l'anticipe.

### 4.2 DEUX modes : la boucle se referme sur l'erreur (recommandation)

Ajouter la **UI Heat words** (réversible, visible) : les mots fragiles détectés par `wordPerformance`/`forgottenFirst` deviennent un panneau d'exercice ciblé, avec correction possible de l'utilisateur. C'est la partie « visible et réversible » déjà promise par Horizon 1 #2 (P2) — coût essentiellement UI, aucun nouveau contrat FSRS requis. C'est ce qui fait passer la boucle de « séquence complémentaire » à « **boucle complémentaire** » : le retour d'erreur devient un maillon de plein droit, pas un avertissement passif.

### 4.3 TROIS modes : gradient de cue‑density complet — non recommandé en l'état

Ajouter la **Première lettre (P‑006)** standardiserait un scaffold intermédiaire entre Masquer (trous) et la production libre. Mais : chevauchement fort avec un Cloze à 80–90 % de masquage ; bénéfice réel surtout pour les versets longs ; aucune priorité P1 dans la roadmap pour ce pattern. **À ne coder que sur décision explicite** (p. ex. si les versets longs sont une priorité produit), pas par complétude théorique.

### 4.4 Ce que le nombre de modes ne résout PAS — le câblage

Coder un mode ne valide pas la boucle. Validation =

1. `appliedAttempts` reste à **un commit FSRS par tentative** (anti‑double‑comptage préservé) ;
2. un **test de transition** sur la chaîne Rév→Mas→Car→Réf→Écr (reco, ordre, seuils) ;
3. une **note `DECISIONS.md`** (règles révisables — roadmap §6) ;
4. une **reco Cartes honnête** (basée sur `flipCount`/`durationMs`, pas sur note ≥ GOOD binaire) ;
5. l'**honnêteté i18n** maintenue (aucun libellé non catalogué ; le gate `i18n:release-check` reste rouge, non contourné).

---

## 5. Décisions du 2026-11-30 (questions de cadrage)

| # | Question posée | Décision |
|---|---|---|
| 1 | Portée de cette tâche | **Analyse uniquement — aucun mode n'est codé.** Le choix 1/2/3 reste une décision ultérieure, prise après lecture de ce document |
| 2 | Ce que « valider » inclut si codage | **Modes + câblage de la boucle** : ordre/reco de l'atelier mis à jour (reco Cartes basée sur `flipCount`, pas binaire 1/0), tests de transition, `DECISIONS.md` |
| 3 | Modélisation FSRS d'un futur mode P‑005 | **Nouvelle modalité `reference-recall`** (famille `recall`), pas une réutilisation de `write` : contrat propre, `evaluateLearningAttempt` dédiée, `reconcileModalityReview` adapté, previews par modality ; touchpoints recensés en §6 |
| 4 | Persistance de l'analyse | Ce document (`docs/ANALYSE-BOUCLE-MODES.md`), committé sur la branche de travail |

Aucune de ces décisions n'autorise à coder un mode. Le codage attend une instruction explicite.

---

## 6. Plan de mise en œuvre si codage de P‑005 (modalité dédiée)

Touchpoints recensés (à exécuter uniquement sur instruction) :

1. `src/domains/fsrs/pedagogy.ts` — ajouter `'reference-recall'` à `LearningModality` ; branche dédiée dans `evaluateLearningAttempt` (entrée `accuracy` = LCS/mots attendus, + `hintsUsed`, + `referenceExact` absent/non applicable) ; règle `reconcileModalityReview` propre (mode à effort modéré : pas de plafond « nouveauté » `discover`, cooldown identique aux modes de rappel) ; vérifier `buildRatingPreviews` (modality passthrough).
2. `src/domains/memorization/attempt-contract.ts` — `activityFamily('reference-recall') → 'recall'` ; `AttemptEvidenceV1` : conserver `scoreKind: 'written-lcs'` ou introduire `reference-lcs` (à arbitrer au codage — c'est un changement de contrat, donc une note `DECISIONS.md`).
3. `src/components/memorization/ModeReferenceRecall.tsx` — composant : référence seule affichée (jamais texte), textarea, comparaison via `compareWrittenRecall`, feedback occurrences, rating FSRS, `onRecommendNext(matchScore)`.
4. `src/components/memorization/ModeSwitcher.tsx` — cinquième entrée (icône, raccourci `5`, grille élargie) ; libellés via `getMemorizationModeCopy` (fr/en ; locales 45 inchangées — gate rouge maintenu).
5. `app/memorization/workspace.tsx` — ordre `['reveal', 'mask', 'cards', 'reference', 'write']` ; `recommendedNext` chaîné ; reco post‑Écrire envisagée (retour vers file/révision) — à cadrer au codage.
6. `src/hooks/useMemorizationWorkspace.ts` — passer `modality: 'reference-recall'` dans le contexte de rating ; `objectiveScore = matchScore`.
7. Tests — branche pedagogy (EASY/GOOD/HARD/AGAIN), `activityFamily`, composant (rendu, comparaison, rating), **test de transition de la chaîne complète** ; vérifier qu'aucun test existant n'échoue.
8. `docs/DECISIONS.md` — note : nouvelle modalité, justification pédagogique, impact données (aucune migration ; nouvelles lignes de logs uniquement), règles révisables.

Gating P‑005 (roadmap : « après ~20 versets maîtrisés ») : à trancher au codage — options : disponibilité libre dans l'atelier, gating par stabilité FSRS, ou ouverture après N versets à répétitions ≥ X. Aucune de ces options n'est implémentée aujourd'hui.

Coût relatif : **moyen** — un composant neuf, un contrat FSRS propre, ~4–6 fichiers touchés, tests inclus. Heat words : **petit** — UI + copie, réutilise l'existant. P‑006 : **moyen** — scaffold + scoring squelette neuf.

---

## 7. Limites et honnêteté (héritées, inchangées)

- Application **locale d'abord** : aucune promesse de backend, de multi‑onglets ou de synchronisation universelle ne découle de cette analyse.
- LSG 1910 (domaine public) uniquement en corpus embarqué ; tout autre corpus exige une vérification juridique séparée.
- `npm run i18n:release-check` reste **rouge** (preuve humaine de revue absente) ; aucun contournement, et tout libellé futur suivra la même règle.
- Les priorités P1/P2/P3 désignent une **priorité pédagogique**, jamais une hiérarchie théologique ; aucun verset n'est écarté.
- L'énumération Dependabot (31 alertes annoncées par GitHub) reste non vérifiable via l'intégration ; l'audit local fait foi dans `docs/SECURITY-ADVISORIES.md` (2 constats connus : paire react-router 6.30.6, bloquée par le peer dep `@ionic/react-router@9.0.15`).
- Cette analyse n'est pas une promesse de calendrier ; elle documente un état et des options de décision.

## 8. Références

- `docs/ROADMAP-VERSYFLOW.md` — §3 état des lieux, §4 familles (A–G) et modes, §4.8 matrice de synthèse, §5 horizons, §6 gouvernance FSRS.
- `docs/24-recall-patterns-library.md` — P‑003, P‑004, P‑005, P‑006, P‑007, P‑009, P‑010.
- `docs/23-memory-engine-spec.md` — M‑002, M‑003, M‑005, M‑006, M‑008, M‑009, M‑010, M‑011, M‑014.
- `app/memorization/workspace.tsx` — `recommendedNext`, `passToNext`, ordre `['reveal', 'mask', 'cards', 'write']`.
- `src/components/memorization/{ModeReveal,ModeMask,ModeCards,ModeWrite}.tsx`, `ModeSwitcher.tsx`, `RecallFlipCard.tsx`.
- `src/domains/fsrs/pedagogy.ts`, `src/domains/memorization/attempt-contract.ts`, `src/domains/memorization/entities.ts` (`ExerciseStrategy` inclut déjà `reference-recall`).
- `src/services/strategy-recommender.ts`, `src/services/local-memorization-service.ts` (`mergeWordPerformance`, ledger `appliedAttempts`).
- `app/review/session.tsx` (modality `review`), `app/memorization/session.tsx`, `app/memory/recall-writing.tsx` (doublon hérité), `app/memorization/start.tsx`.
