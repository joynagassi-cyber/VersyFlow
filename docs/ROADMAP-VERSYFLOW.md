# VersyFlow — Roadmap

> Document d'orientation produit et pédagogique.
> Date : 2026-11-30 · Branche de travail : `arena/201053c9-versyflow` · État du code : suite complète Vitest verte, typecheck propre.
>
> **Principe non négociable.** Aucun verset n'est inutile, car toute Écriture est inspirée de Dieu (2 Timothée 3:16). Les notions de « fondamental », « prioritaire », « niveau 1 à 4 » utilisées dans ce document et dans `data/collections/themed-collections.json` décrivent un **ordre d'apprentissage et une priorité pédagogique**, jamais une valeur, une hiérarchie théologique ou une utilité relative des textes. Aucun passage n'est proposé pour être écarté.

---

## 1. Objet et périmètre

Ce document répond à trois questions :

1. **Quelles sont les autres familles de mémorisation** (au-delà de ce qui est livré aujourd'hui), quels modes et quelle pédagogie chacun porte ?
2. **Quelle direction future** pour VersyFlow, du point de vue produit, moteur et communauté ?
3. **Quelles collections thématiques de versets** adapter depuis la recherche publique, et selon quelle méthode ?

Ce que ce document **n'est pas** : une spécification d'implémentation détaillée, un engagement de calendrier, ni une déclaration que telle Écriture serait supérieure à telle autre.

## 2. Vision et cap

VersyFlow aide un croyant — seul, en couple, en famille ou en équipe — à **garder la Parole dans son cœur pour obéir**, pas seulement à réciter. Le produit gagne si :

- le texte mémorisé est **traité comme une voix qui s'adresse**, pas comme une donnée à stocker ;
- chaque tentative est **mesurée honnêtement** (score objectif ≠ appréciation subjective) et alimente un moteur explicable (FSRS) ;
- la révision est **soutenable** : peu de friction, rythme juste, aucun sentiment de culpabilité ou de performance anxiogène ;
- la mémoire devient **transmission** : la famille, le culte domestique, le mentorat, le partage de l'Évangile.

Pédagogie directrice, en trois piliers :

| Pilier | Ce que ça implique dans VersyFlow |
|---|---|
| **Récupération active** (testing effect) | Toujours demander un rappel, jamais seulement re-lire. Chaque mode doit aboutir à une production, même imparfaite. |
| **Répétition espacée explicable** (FSRS) | Une mise à jour FSRS par tentative confirmée. Ce qui compte comme une vraie révision, le anti-double-comptage et la difficulté déclarée sont documentés et révisables. |
| **Élaboration et intégration** | Relier le verset au canon, à la vie, à la prière, à la mission. Une mémoire sans compréhension se dégrade vite et ne transforme pas. |

## 3. État des lieux (code, 2026-11-30)

**Livré et vérifié par tests :**

- Modes : `discover` (ancrage), `flashcard`/`review` (rappel), `cloze` (reconstruction), `write` (vérification par écriture), tels que typés par `LearningModality` (`src/domains/fsrs`).
- Contrat de tentative versionné : `AttemptEvidenceV1` (`src/domains/memorization/attempt-contract.ts`) — activité, famille, `translationId`, `profileId`, session locale, indices, ratio masqué, score objectif (`written-lcs`, `cloze-accuracy`), difficulté subjective, note FSRS.
- Familles actuelles : `anchor` (discover), `recall` (flashcard/review), `reconstruct` (cloze), `verify` (write).
- Collections locales : écran `app/collections/index.tsx`, stockage `localStorage["versyflow:collections"]`, références uniquement, création/doublons/échecs de quota gérés ; favoris lus via le service de mémorisation.
- Moteur : FSRS (ts-fsrs), ledger `appliedAttempts` sur les enregistrements, comparaison d'écriture déterministe (LCS), recommandations de stratégie heuristiques (`StrategyRecommendor`), détecteur de fatigue, suivi des mots oubliés.
- Collection thématique livrée dans ce lot : `data/collections/themed-collections.json` (11 collections, références vérifiées contre le corpus LSG embarqué) + test de curation.

**Limites assumées (et non négociables à ne pas contredire) :**

- Pas de backend ni de multi-onglets garantis : l'app est locale d'abord ; l'idempotence est locale ; aucune promesse de synchronisation universelle ne doit être faite.
- LSG uniquement en texte embarqué aujourd'hui ; les autres traductions relèvent d'un inventaire juridique (voir `docs/bible/BIBLE_TRANSLATION_CATALOG.json` et `docs/bible/EXCLUDED_TRANSLATIONS.md`).
- Revue humaine de localisation absente pour les 45 locales : `npm run i18n:release-check` échoue légitimement et ne doit pas être « verdie » par une preuve fabriquée.
- Revue thématique : la recherche guide la séquence, elle ne valide pas la théologie à notre place.

## 4. Les familles de mémorisation

VersyFlow distingue sept familles. Chaque famille a un rôle pédagogique, ses modes (existants ou à construire), sa pédagogie sous-jacente, sa mesure et ses garde-fous.

### 4.1 Famille A — Assimilation & ancrage (`anchor`)

**Rôle** : créer une première trace solide — exposition attentive, compréhension, contexte. Un verset jamais compris est un verset vite oublié.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Lecture active / Découvrir | Élaboration, double codage (visuel + verbal) | ✅ `discover` | Temps d'exposition, progression | Ne jamais présenter comme « mémorisé » sans production ultérieure |
| Méditation (lectio divina : lectio · meditatio · oratio · contemplatio) | Attention contemplative, intégration affective | ❌ | Auto-déclaratif honnête (pas un score) | Ne pas transformer la prière en quiz ; la contemplation n'est pas notée |
| Contexte canonique | Élaboration relationnelle (où, pourquoi, à qui, ce que cela implique) | Partiel (explorateur biblique) | Questions de compréhension | Le contexte n'est pas une barrière bloquante à la mémorisation |
| Ancrage sonore / rythme / musique | Double codage auditif, chunking prosodique | ❌ | Accord utilisateur (consentement audio) | Respecter les licences musicales ; aucune source sonore douteuse |

**Progression type** : Découvrir → Question de compréhension → Premier masquage léger → Cloze.

### 4.2 Famille B — Récupération (`recall`)

**Rôle** : l'effort de rappeler est ce qui renforce la mémoire. C'est la famille centrale de VersyFlow.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Flashcard (texte complet masqué) | Testing effect, espacement | ✅ | LCS / auto-évaluation déclarée | La difficulté auto-déclarée ≠ score objectif |
| Rappel par référence ("Jean 3:16" → texte) | Association référence ↔ texte | ❌ (P-005) | LCS sur le texte produit | Introduire après ~20 versets maîtrisés |
| Rappel libre intégral | Retrieval maximal (effort maximal) | ❌ (P-003) | LCS complet | Réservé aux stabilités élevées ; jamais en découverte |
| Première lettre / squelette | Réduction d'indice progressive | ❌ (P-006) | Correspondance squelette | Ne pas utiliser comme seul mode de vérification |
| Entrelacement inter-versets | Interleaving, discrimination | Partiel (file de révision) | Taux de confusion entre versets proches | Mélanger des versets déjà amorcés, pas des néophytes |

### 4.3 Famille C — Reconstruction (`reconstruct`)

**Rôle** : reconstruire le texte à partir d'indices partiels — la zone de développement proximal entre reconnaissance et rappel libre.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Cloze (trous) | Désir de complétion, focus syntaxique | ✅ `cloze` | `cloze-accuracy` (blancs corrects / blancs) | Varier les mots masqués ; éviter le cloze de mots triviaux |
| Masquage progressif | Charge cognitive graduelle | ✅ (SessionEngine) | Mots révélés, indices utilisés | Le nombre d'indices doit rester visible dans la preuve de tentative |
| Heat words (mots à risque) | Répétition ciblée sur les erreurs réelles | Signal (`WordFailureTracker`) / UI ❌ | Taux d'échec par mot | Jamais un jugement sur la personne ; un signal interne |
| Segmentation / chunking | Fragmentation pour versets longs | ❌ (P-007, M-011) | Segments corrects | Pour versets > 20 mots ; ne pas fragmenter indéfiniment |
| Remise en ordre de mots | Traitement séquentiel | ❌ | Ordre exact | Adapté aux courtes sentences ; LT : préférence pour cloze |

### 4.4 Famille D — Vérification (`verify`)

**Rôle** : prouver la maîtrise sans complaisance, avec une mesure aussi objective que possible, et séparer ce qui est mesuré de ce qui est ressenti.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Écriture complète | Production motrice + sémantique | ✅ `write` | `written-lcs` (LCS / mots attendus) | LCS est un indicateur d'alignement, pas un juge ; afficher aussi les différences |
| Auto-notation honnête | Métacognition | ✅ (`subjectiveRating`) | Difficulté déclarée | Ne jamais remplacer la mesure objective ; ne pas publier un classement basé sur le ressenti |
| Vérification croisée (lecture à voix haute + écoute) | Double canal | ❌ | Comparaison à la lecture modèle | Nécessite un modèle audio licencié ou synthétisé localement |

### 4.5 Famille E — Consolidation & long terme (`review`)

**Rôle** : empêcher l'oubli à long terme ; transformer le surapprentissage en automatisme stable.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Révision espacée FSRS | Optimisation des intervalles | ✅ | État FSRS par tentative confirmée | Une mise à jour FSRS par tentative ; anti-double comptage obligatoire |
| Sur-apprentissage (overlearning) | Consolidation au-delà du seuil | ❌ (M-009) | Stabilité > 60 j | Optionnel, jamais culpabilisant |
| Entrelacement multi-collections | Discrimination + rétention | File FSRS ✅, modes mixtes ❌ (P-009) | Erreur par interférence | Seulement après amorçage initial |

### 4.6 Famille F — Compréhension & intégration (`meaning`)

**Rôle** : ce que le verset *veut dire* et *exige*. Famille la plus sous-représentée aujourd'hui — c'est là que VersyFlow peut différencier sur la durée.

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Paraphrase / reformulation | Élaboration sémantique | ❌ | Évaluation humaine ou LLM cadré (désactivable) | Jamais un score théologique « d'exactitude » ; signaler l'incertitude |
| Expliquer le verset à voix haute (protégé par consigne) | Effet d'enseignement | ❌ | Auto-évaluation guidée | Pas de transcription forcée ; vie privée |
| Mise en application concrète | Intention et engagement d'obéissance | ❌ | Engagement auto-déclaré | Aucune injonction autoritaire ; proposer, ne jamais ordonner |
| Liens canoniques (parallèle, citation NT/OT) | Intégration réseau | Partiel (données) | Navigation, exploration | Les liens sont des aides, pas des preuves d'autorité |

### 4.7 Famille G — Transmission & communauté (`transmit`)

**Rôle** : la mémoire comme don — dans la famille, le culte domestique, le mentorat. C'est le sens plein du "garde-les dans ton cœur" (Deutéronome 6:6-9).

| Mode | Pédagogie | Existant | Mesure | Garde-fous |
|---|---|---|---|---|
| Culte domestique guidé (déroulé : lire, expliquer, prier, chanter) | Ritualisation, modélisation parentale | Partiel (mode Famille, défis) | Participation déclarée | Pas de classement famillial humiliant |
| Défis familiaux (Qui retrouve le verset ?) | Motivation sociale positive | ✅ (écrans Famille) | Réussites de groupe | Bienveillance ; aucun score « meilleur parent » |
| Enseigner pour ancrer (effet Protégé) | Effet d'enseignement | ❌ | Seances « à expliquer à quelqu'un » | Ne pas imposer ; créer le cadre seulement |
| Mémoire partagée (verset du mois du foyer) | Focalisation collective | ❌ | Assiduité de groupe | Respect du rythme de chacun |

### 4.8 Matrice de synthèse

| Famille | Modalité FSRS | Mode le plus avancé livré | Priorité de construction |
|---|---|---|---|
| A — Assimilation | anchor | discover | P1 (contexte canonique inline) |
| B — Récupération | recall | flashcard | P1 (rappel par référence) |
| C — Reconstruction | reconstruct | cloze | P2 (heat words UI) |
| D — Vérification | verify | write (LCS) | P1 (diff lisible) |
| E — Consolidation | recall/review | file FSRS | P1 (anti-double comptage visible) |
| F — Intégration | anchor/verify | — | P2 |
| G — Transmission | anchor | défis Famille | P1→P2 (culte domestique guidé) |

## 5. Direction future

### Horizon 0 — Tenir la promesse actuelle (P0)

1. **Parcours prouvé de bout en bout** : Accueil → sélection → atelier → notation → prochaine révision, avec distinction explicite passage / activité / tentative / session.
2. **Une tentative = un commit FSRS**, identifiant de tentative unique, ledger idempotent, aucune double notation du même exercice.
3. **Notation séparée** : score objectif calculable vs appréciation subjective vs indices utilisés vs version de la Bible — jamais confondus dans l'UI ni dans les statistiques.
4. **Révisable et explicable** : la politique FSRS documente ce qui compte comme révision, l'usage de la difficulté déclarée, et la règle de non-double-notation ; elle est révisable par RFC interne.
5. **Tests de non-régression** sur les modes existants ; matrice FR/EN/RTL ; navigation clavier et lecteur d'écran sur le référentiel multilingue.
6. **Honnêteté i18n** : `i18n:release-check` reste rouge tant que la preuve humaine manque — aucun contournement.

### Horizon 1 — Consolider le cœur (P1)

1. File de révision unifiée multi-collections (interleaving) avec priorisation FSRS + urgence déclarée par l'utilisateur (sans culpabiliser).
2. Heat words visible et réversible (l'utilisateur voit et corrige les mots à risque).
3. Rappel par référence (famille B) après amorçage suffisant.
4. Différence lisible post-écriture (quelles mots divergent), pas seulement un pourcentage.
5. Import contrôlé du catalogue thématique dans les collections de l'app (voir §7) : prévisualisation, confirmation, jamais d'écrasement silencieux.
6. Inventaire juridique & provenance des traductions ; ouverture progressive de corpus domaine public supplémentaires (WEB, RVR1909…).
7. Accessibilité : focus, annonces lecteur d'écran sur chaque atelier, contrastes AA, tailles de texte — audit complet avant tout argumentaire marketing.

### Horizon 2 — Intégration et famille (P2)

1. Mode « culte domestique » : déroulés courts (5–10 min), rôles, prière, mémoire — pour parents et éducateurs.
2. Paraphrase et explication guidée (famille F) avec évaluateur optionnel, désactivable, jamais obligatoire pour progresser.
3. Rappel sonore (lecture audio LSG domaine public) pour double codage auditif.
4. Plans personnalisés par saison (Avent, Carême, été, rentrée) — alignés sur le calendrier, explicitement optionnels.
5. Statistiques honnêtes : % versets en révision vs maîtrisés, série, taux de rappel réel — aucune gamification manipulatrice.

### Horizon 3 — Communauté et ouverture (P3)

1. Collections partagées vérifiées (curation communautaire avec relecture éditoriale ; aucun contenu non vérifié injecté en silencieux).
2. Synchronisation optionnelle (compte) — opt-in, chiffrée, supprimable ; aucune promesse actuelle de backend ne doit être faite avant livraison.
3. Mentor-disciple : un ancien/mentor suit (avec consentement) la progression d'un plus jeune.
4. Élargir les langues prioritaires (voir `docs/i18n`) avec revue humaine réelle avant publication.

### Non-objectifs (explicites)

- Classer les versets par importance théologique ou déclarer une Écriture inutile.
- Promettre une expérience hors-ligne universelle avec synchronisation multi-appareils.
- Gamification punitive (séries brisées, badges de honte), notes publiques humiliant les utilisateurs.
- Remplacer la lecture commentée par l'app ; VersyFlow sert la Parole, il ne l'épuise pas.

## 6. Gouvernance pédagogique et FSRS

- **Ce qui compte comme révision** : une tentative confirmée (passage à l'atelier, réponse enregistrée via `AttemptEvidenceV1`, engagement FSRS). Un simple réaffichage ou une ouverture d'écran n'est pas une révision.
- **Anti-double comptage** : l'identité de tentative est unique par activité montée ; le ledger `appliedAttempts` absorbe les reprises idempotentes ; le même exercice ne produit jamais deux mises à jour FSRS.
- **Difficulté déclarée** : elle informe la notation FSRS quand elle existe, et reste distincte du score objectif ; si aucune difficulté n'est déclarée (découverte initiale), `subjectiveRating` est `null`, jamais "GOOD" par défaut caché.
- **Règles révisables** : tout ajustement (poids de la difficulté, seuils de transition de mode, définition des "heat words") passe par une note de décision dans `docs/DECISIONS.md` avec justification pédagogique et impact sur les données existantes.
- **Pas de formule non validée** : aucune formule "score + ressenti" proclamée comme vérité ; seule l'implémentation livrée et testée fait foi, et elle est documentée comme révisable.

## 7. Collections thématiques — recherche et adaptation

### 7.1 Méthode (et pourquoi elle est honnête)

1. Sources publiques consultées : Topical Memory System des Navigators (5 séries A–E, 6 thèmes, 2 versets par thème — structure utilisée comme **backbon thématique**, formulation jamais copiée), Bible Memory (2 versets/semaine, référence récitée avant/après), listes francophones (FLT Efbi, EMCTV — leads uniquement), openbible.info (Popularité communautaire des versets — arbitre faible, jamais une autorité), listes "shortest first" (bibleverse.site — ordre pédagogique).
2. Chaque référence candidate a été **vérifiée contre `data/bible/lsg.json`** (66 livres, 31 170 versets) : livre, chapitre, versets présents, plages valides.
3. Traduction utilisée : **Louis Segond 1910 (LSG), domaine public** (ebible.org). Aucune traduction sous licence n'est reproduite.
4. Les listes sources sont en anglais/US ; toutes les références ont été adaptées aux noms de livres français (BIBLE_BOOKS / BOOK_ALIASES) et au format de `parseReference`.
5. La popularité a servi uniquement à départager des versets comparables ; en cas de doute, la fidélité au thème et la vérifiabilité priment.
6. Le catalogue n'affirme pas que les versets hors catalogue sont secondaires ; il propose un **parcours de démarrage** et laisse l'extension aux communautés (Horizon 3).

### 7.2 Le catalogue livré (`data/collections/themed-collections.json`)

| # | Collection | Priorité | Versets | Thème / usage |
|---|---|---|---|---|
| 1 | Fondations de la foi | 1 | 12 | Évangile : péché · grâce · foi · assurance |
| 2 | La vie nouvelle en Christ | 1 | 8 | Nouvelle créature, fruit de l'Esprit, culte raisonnable |
| 3 | Famille et transmission | 1 | 6 | Parole à la maison, parents, foyer-disciple |
| 4 | Prière, paix et confiance | 2 | 8 | Anxiété portée à Dieu, paix, promesse de Jean 15:7 |
| 5 | Force et courage dans l'épreuve | 2 | 8 | Peur, opposition, fidélité immuable de Dieu |
| 6 | La Parole de Dieu | 2 | 7 | Inspiration, autorité, méditation |
| 7 | Partager la foi | 2 | 7 | Grande Commission, service |
| 8 | L'amour, commandement nouveau | 2 | 7 | Double commandement, actes concrets |
| 9 | Espérance et vie éternelle | 3 | 8 | Résurrection, souveraineté de Dieu |
| 10 | Louange et action de grâce | 3 | 7 | Reconnaissance quotidienne |
| 11 | Sagesse et vie quotidienne | 3 | 10 | Proverbes, foi qui agit |

Total : 11 collections, 88 versets (certains apparaissent dans plusieurs collections — recouvrement volontaire, voir `overlapNote` du catalogue).

Les priorités 1–3 indiquent l'ordre d'introduction recommandé (1 = commencer ici) ; le niveau 4 est réservé à de futures collections issues de besoins réels.

### 7.3 Adaptation à VersyFlow (état et prochaines étapes)

- **Livré** : catalogue JSON versionné + test (`tests/unit/data/themed-collections.test.ts`) qui impose le parsing des références et leur existence dans le corpus LSG.
- **Non livré (volontairement)** : l'injection automatique dans `localStorage["versyflow:collections"]` ni un écran "Collections VersyFlow". Pourquoi : écraser ou semer silencieusement des données locales serait malhonnête ; l'utilisateur doit **prévisualiser et confirmer**.
- **Adaptation proposée** pour Horizon 1 (P1) : action « Ajouter une collection VersyFlow » → prévisualisation (titre, versets, sources) → confirmation explicite → création de la collection avec `verses` résolus, `icon` autorisé, `translationId=lsg` implicite → suppression possible à tout moment, sans effet sur l'historique FSRS.

## 8. Qualité, vérification, licences

- **Corpus** : LSG 1910 domaine public. Tout autre corpus candidat relève de `docs/bible/EXCLUDED_TRANSLATIONS.md` et d'un accord écrit avant intégration.
- **Tests** : le catalogue est couvert par un test qui échoue si une référence devient invalide (corpus futur modifié).
- **i18n** : aucun libellé utilisateur n'est ajouté par ce catalogue (références scripturaires uniquement) ; tout texte d'interface futur suivra `i18n:release-check` et la revue humaine.
- **Revue éditoriale** : avant toute mise en avant dans l'app, relecture par au moins une personne avec profil biblique (pasteur, enseignant, théologien) — non négociable.

## 9. Risques et limites

| Risque | Mitigation |
|---|---|
| Lire « prioritaire » comme « meilleur » | Le principe est écrit dans le catalogue et dans l'UI future ; les collections ne seront jamais présentées comme exhaustives |
| Confusion score/ressenti | `AttemptEvidenceV1` sépare déjà les deux ; toute stats future doit préserver cette séparation |
| Collections qui vieillissent mal | Édition communautaire avec vérification (Horizon 3) + test de corpus |
| Surcharge de l'utilisateur | Rythme FSRS, limite de nouvelles par jour, pas de "streak breaking" punitif |
| Dépendance à une traduction | Multi-corpus à licence vérifiée uniquement ; LSG reste la référence embarquée |
| i18n non revue | Gate `i18n:release-check` maintenu rouge ; pas de raccourci |

## 10. Questions ouvertes (décisions humaines requises)

1. Souhaites-tu l'écran « Ajouter une collection VersyFlow » (import confirmé) maintenant, ou après la clôture des items P0 ?
2. Quelle personne/relecteur endossera la validation éditoriale du catalogue (théologien, pasteur, comité) ?
3. Les collections doivent-elles être proposées en anglais aussi (partage mondial), sachant que la curation actuelle est francophone ?
4. Quelle séquence commerciale/prioritaire souhaites-tu mettre en avant sur l'onboarding (Fondations en premier paraît naturel) ?
5. La Famille/Culte domestique est-elle une priorité Horizon 1 pour toi, ou un Horizon 2 assumé ?

## 11. Sources

- https://www.navigators.org/resource/topical-memory-system/ — structure officielle du TMS (5 séries, 60 versets ; backbone thématique, adaptée, pas copiée)
- https://biblememory.com/topical-memory-system — rythme 2 versets/semaine, référence récitée avant/après
- https://www.openbible.info/topics/faith_over_fear — popularité communautaire (arbitre faible)
- https://bibleverse.site/bible-verses-to-memorize — ordre « du plus court au plus long » (lead pédagogique uniquement)
- https://christian-wallart.com/bible-verses-by-topic/organise-verses-by-theme — organisation promesse/avertissement/exemple/pratique
- https://emcitv.com/page/texte/versets-importants-83130.html — listes francophones (leads à vérifier, non copiées)
- http://fltebiblio.free.fr/spip.php?article297= — liste francophone (lead à vérifier, non copiée)
- https://ebible.org/fraLSG/copyright.htm — LSG domaine public
- `docs/audit-parcours-pedagogique.md` — contrat de parcours et preuves (P0)
- `docs/23-memory-engine-spec.md`, `docs/24-recall-patterns-library.md` — stratégies et patterns existants
- `src/domains/memorization/attempt-contract.ts` — contrat de tentative versionné
- `data/collections/themed-collections.json` — le catalogue livré

---

*Ce document est vivant. Toute modification de la politique FSRS, des familles ou du catalogue passe par `docs/DECISIONS.md`.*
