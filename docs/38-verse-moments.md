# VersyFlow --- Verse Moments

## Spécification produit, architecture technique et plan d'implémentation

**Version :** 1.0\
**Date :** 28 novembre 2026\
**Statut :** Proposition de référence --- à valider avant
implémentation\
**Périmètre :** YouTube comme source audiovisuelle, lecture par le
lecteur officiel, expériences bibliques contextualisées et intégration
au moteur de mémorisation VersyFlow.

------------------------------------------------------------------------

# 1. Résumé exécutif

## 1.1 Vision

Verse Moments est une capacité de VersyFlow qui transforme la découverte
de prédications en expériences courtes d'apprentissage biblique.

Lorsqu'un prédicateur cite un passage biblique, l'utilisateur peut
accéder à un moment précis de la prédication, comprendre pourquoi le
passage est utilisé et quel rôle il joue dans le raisonnement présenté.
Il peut ensuite consulter le texte biblique exact, tenter de le
restituer et l'ajouter à son programme de mémorisation.

L'objectif n'est pas de maximiser le temps passé devant des vidéos.
L'objectif est d'améliorer la compréhension, le rappel et la rétention à
long terme de la Parole de Dieu.

## 1.2 Résultat produit attendu

Une expérience Verse Moments doit relier cinq éléments :

1.  **Une source audiovisuelle** : une vidéo YouTube publique et
    accessible.
2.  **Un moment temporel** : une plage de lecture dans la vidéo
    originale.
3.  **Un passage biblique** : une référence résolue par le domaine Bible
    de VersyFlow.
4.  **Un contexte pédagogique** : une explication validée de la raison
    pour laquelle le prédicateur utilise le passage.
5.  **Une action d'apprentissage** : consultation, rappel actif,
    comparaison et révision FSRS.

## 1.3 Décision de périmètre

La stratégie choisie est **YouTube comme source audiovisuelle**. Le
modèle économique initial de VersyFlow est gratuit.

Pour la première version :

-   les vidéos restent hébergées et diffusées par YouTube ;
-   VersyFlow ne télécharge ni ne stocke de flux vidéo ou audio ;
-   la lecture s'effectue avec le lecteur officiel YouTube ;
-   le catalogue Verse Moments stocke des références vidéo, des
    timecodes et des données éditoriales dont la provenance et les
    droits sont établis ;
-   le feed ne fabrique pas de fichiers vidéo découpés ;
-   le texte biblique provient du corpus biblique autorisé et intégré à
    VersyFlow ;
-   le moteur de mémorisation reste indépendant du lecteur vidéo.

**Limite majeure :** la possibilité technique de référencer un instant
d'une vidéo YouTube ne donne pas automatiquement le droit de
télécharger, transcrire, extraire, analyser ou transformer son contenu.
Le pipeline automatisé d'analyse de vidéos YouTube est donc désactivé
tant que le mode précis d'accès aux données et de création de données
dérivées n'a pas été validé au regard des conditions YouTube et, si
nécessaire, par une autorisation écrite. La version initiale peut
fonctionner avec des moments sélectionnés et documentés manuellement,
sans extraction de contenu.

------------------------------------------------------------------------

# 2. Objectifs, non-objectifs et principes

## 2.1 Objectifs produit

-   Permettre de découvrir des moments de prédication associés à des
    passages bibliques.
-   Ouvrir la vidéo originale au moment éditorialement sélectionné.
-   Présenter le verset dans la traduction choisie par l'utilisateur,
    lorsque cette traduction est disponible et licenciée.
-   Expliquer séparément le rôle du verset dans le raisonnement du
    prédicateur et le contexte biblique du passage.
-   Permettre d'ajouter le passage à la bibliothèque de mémorisation.
-   Connecter le parcours au rappel actif, à la comparaison et au
    scheduler FSRS existants.
-   Mesurer la rétention à J+1, J+7 et J+30 à partir des événements
    d'apprentissage propres à VersyFlow.
-   Préserver une architecture indépendante du fournisseur vidéo, du
    fournisseur IA et du framework d'interface.

## 2.2 Non-objectifs du MVP YouTube

-   Télécharger des vidéos YouTube.
-   Extraire l'audio ou la piste vidéo.
-   Créer des fichiers MP4 découpés à partir de vidéos YouTube.
-   Récupérer des sous-titres par scraping ou par une méthode non
    autorisée.
-   Contourner les restrictions géographiques, d'âge, de confidentialité
    ou de disponibilité.
-   Supprimer, masquer ou modifier les publicités et les commandes du
    lecteur.
-   Lire les vidéos YouTube hors connexion ou en arrière-plan en
    contournant les capacités officielles.
-   Créer un clone du lecteur YouTube.
-   Publier automatiquement des segments sans contrôle de provenance, de
    qualité et de conformité.
-   Déduire la qualité théologique d'un prédicateur à partir de
    métriques YouTube.
-   Faire dépendre la mémorisation d'une connexion permanente au
    lecteur.

## 2.3 Principes d'architecture

1.  **Domaines indépendants** : les règles métier ne dépendent ni de
    React/Ionic, ni de YouTube, ni d'un fournisseur IA.
2.  **Ports et adaptateurs** : les intégrations externes implémentent
    des interfaces définies par le domaine ou l'application.
3.  **Offline-first pour l'apprentissage** : les données de mémorisation
    et les exercices restent utilisables hors connexion lorsque leurs
    contenus sont déjà disponibles localement.
4.  **YouTube online-only** : une vidéo YouTube nécessite une connexion
    et reste soumise à sa disponibilité.
5.  **Bible comme source canonique** : les références et textes
    bibliques sont résolus par le domaine Bible existant.
6.  **Réutilisation des capacités** : Verse Moments appelle le moteur
    FSRS, le Comparison Engine et les services de mémorisation existants
    ; il ne les réimplémente pas.
7.  **Traçabilité** : chaque contenu publié possède une provenance, un
    statut et un historique de validation.
8.  **Human-in-the-loop** : les analyses incertaines ou théologiquement
    sensibles sont soumises à validation humaine.
9.  **Privacy by design** : collecter le minimum d'événements
    nécessaires à l'amélioration de l'apprentissage.
10. **Conformité comme garde-fou technique** : les opérations interdites
    ou non validées doivent être impossibles à déclencher par les
    modules de production.

------------------------------------------------------------------------

# 3. État technique de référence et hypothèses

Le dépôt concerné est `joynagassi-cyber/VersyFlow`.

L'audit préliminaire du dépôt a relevé une divergence entre des
descriptions historiques et l'état de `main` : le README mentionne React
Native/Expo, tandis que le `package.json` observé indique une base
React, Ionic, Vite et Capacitor. La documentation décrit également une
orientation frontend-only et offline-first. Cette divergence doit être
résolue par un audit local avant toute modification.

**Règle :** ne pas migrer de framework, ne pas remplacer l'architecture
et ne pas introduire un backend runtime dans le cadre de Verse Moments
sans décision d'architecture explicite.

Les chemins exacts des modules existants, les conventions de test et les
scripts doivent être confirmés depuis le dépôt au moment de
l'implémentation. Les noms d'interfaces proposés dans ce document sont
des contrats conceptuels, pas l'affirmation qu'ils existent déjà.

------------------------------------------------------------------------

# 4. Architecture fonctionnelle

## 4.1 Vue d'ensemble

``` mermaid
flowchart TD
    U[Utilisateur VersyFlow] --> F[Verse Moments Feed]
    F --> C[Verse Moments Application Service]
    C --> R[Segment Repository]
    C --> B[Bible Domain]
    C --> L[Learning Connector]
    F --> P[YouTube Official Player Adapter]
    P --> Y[YouTube]

    W[Content Workbench] --> I[Authorized Content Intake]
    I --> D[Source Registry]
    I --> T[Transcript Intake - gated]
    T --> BR[Bible Reference Detector - gated]
    BR --> CA[Context Analyzer - gated]
    CA --> SB[Segment Builder - gated]
    SB --> Q[Quality and Governance]
    Q --> X[Catalog Export]
    X --> R
```

Le diagramme distingue : - le runtime de l'application utilisateur ; -
l'environnement de préparation et de publication du catalogue ; - les
traitements contextuels soumis à une validation de conformité.

## 4.2 Runtime utilisateur

Le runtime comprend :

-   Verse Moments Feed ;
-   Verse Moments Application Service ;
-   Video Provider / Player Adapter ;
-   Segment Repository ;
-   Bible Domain ;
-   Learning Connector ;
-   stockage local ;
-   suivi des événements d'apprentissage.

Il ne réalise pas de téléchargement ni de traitement audiovisuel de
vidéos YouTube.

## 4.3 Content Workbench

Le Content Workbench est un outil de préparation éditoriale. Il peut
être un outil interne ou un processus local de publication. Il n'est pas
nécessairement embarqué dans l'application mobile.

Fonctions : - enregistrer une référence vidéo ; - documenter la source
et la provenance ; - vérifier les droits et les restrictions ; - saisir
ou importer des données textuelles dont l'utilisation est autorisée ; -
associer des références bibliques ; - définir les timecodes ; - rédiger
l'explication contextuelle ; - faire valider le segment ; - générer un
catalogue versionné.

Le Workbench ne doit pas accéder à des flux YouTube ou récupérer des
sous-titres par des moyens non autorisés.

------------------------------------------------------------------------

# 5. Modules --- spécifications détaillées

## M01 --- Source Registry

### Responsabilité

Représenter une source audiovisuelle externe sans lier le modèle métier
à YouTube.

### Fonctions

-   créer une référence de source ;
-   identifier le fournisseur ;
-   stocker l'identifiant externe et l'URL canonique ;
-   enregistrer l'état de disponibilité connu ;
-   enregistrer le statut de droits et la provenance ;
-   relier une source à plusieurs segments ;
-   désactiver une source lorsque sa disponibilité ou son statut de
    droits l'exige.

### Données principales

-   `id` : identifiant interne stable ;
-   `provider` : identifiant du fournisseur, par exemple `youtube` ;
-   `externalId` : identifiant externe de la vidéo ;
-   `canonicalUrl` : URL canonique ;
-   `availability` : `available`, `unavailable`, `unknown` ;
-   `rightsStatus` : `unverified`, `cleared`, `restricted`, `rejected` ;
-   `provenanceRecordId` : référence vers le dossier de provenance ;
-   `createdAt`, `updatedAt`.

### Règles métier

-   Une source ne peut être publiée si son statut de droits est
    `unverified`, `restricted` ou `rejected`.
-   Une URL fournie par l'utilisateur doit être validée et normalisée
    par l'adaptateur, sans accepter de schémas dangereux.
-   Une source indisponible ne doit pas être présentée comme lisible.
-   Les identifiants externes ne sont pas des identifiants métier.
-   Le domaine ne doit pas supposer que toutes les sources sont des
    vidéos YouTube.

### Interface conceptuelle

``` typescript
interface VideoSource {
  id: string;
  provider: string;
  externalId: string;
  canonicalUrl: string;
  availability: "available" | "unavailable" | "unknown";
  rightsStatus: "unverified" | "cleared" | "restricted" | "rejected";
  provenanceRecordId: string;
  createdAt: string;
  updatedAt: string;
}
```

### Tests d'acceptation

-   Deux sources avec le même fournisseur et le même identifiant externe
    ne créent pas de doublon.
-   Une source non vérifiée est refusée à la publication.
-   Une source indisponible produit un état explicite.
-   Le domaine fonctionne avec un fournisseur fictif de test.

------------------------------------------------------------------------

## M02 --- Video Metadata Adapter

### Responsabilité

Fournir au domaine les métadonnées vidéo autorisées par l'API du
fournisseur, avec une politique de conservation et d'actualisation
adaptée.

### Fonctions

-   résoudre une référence vidéo ;
-   récupérer les métadonnées permises ;
-   gérer les erreurs d'API et les quotas ;
-   appliquer les règles d'expiration et d'actualisation ;
-   exposer un état de disponibilité ;
-   ne jamais récupérer le flux audio ou vidéo.

### Frontière YouTube

L'adaptateur YouTube Data API ne doit être utilisé que pour les
opérations permises par la documentation et les conditions applicables.
Il ne doit pas : - télécharger ou extraire le contenu audiovisuel ; -
contourner les restrictions d'accès ; - récupérer des sous-titres sans
autorisation appropriée ; - conserver indéfiniment des données API
lorsque les règles imposent leur suppression ou leur actualisation ; -
transformer les statistiques YouTube en scores propriétaires de qualité
de contenu.

### Configuration

-   clé API restreinte aux API et environnements nécessaires ;
-   quotas suivis ;
-   erreurs classées : quota, indisponibilité, restriction, réseau,
    réponse invalide ;
-   aucun secret dans le bundle client si une architecture sécurisée
    exige un proxy ou une clé non exposable. Toute décision de proxy
    doit tenir compte du choix frontend-only et de la sécurité.

### Tests d'acceptation

-   une réponse API valide est transformée en modèle interne ;
-   une erreur quota est différenciée d'une vidéo supprimée ;
-   les données soumises à expiration sont actualisées ou supprimées ;
-   aucun appel de téléchargement n'existe ;
-   les clés et secrets ne sont pas exposés dans les journaux.

------------------------------------------------------------------------

## M03 --- Authorized Transcript Intake

### Responsabilité

Recevoir des transcriptions et documents textuels dont VersyFlow possède
une base légitime et documentée pour l'utilisation prévue.

### Sources admises par conception

-   transcription fournie par le prédicateur ou le détenteur des droits
    ;
-   fichier éditorial autorisé ;
-   texte saisi manuellement par un éditeur ;
-   autre source textuelle dont les conditions autorisent explicitement
    l'analyse, la conservation et les usages prévus.

### Sources refusées

-   extraction de l'audio d'une vidéo YouTube ;
-   téléchargement automatisé de sous-titres YouTube sans autorisation ;
-   scraping destiné à contourner les mécanismes officiels ;
-   import d'un contenu dont la provenance est inconnue.

### Données

-   `transcriptId` ;
-   `sourceId` ;
-   `providerType` ;
-   `provenance` ;
-   `rightsEvidenceId` ;
-   `language` ;
-   `segments[]` avec texte et horodatages ;
-   `processingPermission` ;
-   `retentionPolicy`.

### Contrat conceptuel

``` typescript
interface AuthorizedTranscript {
  id: string;
  sourceId: string;
  language: string;
  provenanceRecordId: string;
  rightsEvidenceId: string;
  processingPermission: "approved" | "pending" | "denied";
  segments: Array<{
    startSeconds: number;
    endSeconds: number;
    text: string;
  }>;
}
```

### Règles métier

-   Le traitement n'est autorisé que si
    `processingPermission === "approved"`.
-   Le texte doit être associé à une provenance traçable.
-   Les horodatages doivent être monotones et cohérents.
-   La politique de conservation est définie avant ingestion.
-   Un refus de traitement doit être journalisé sans conserver
    inutilement le contenu refusé.

### Tests d'acceptation

-   un fichier sans provenance est refusé ;
-   une permission `pending` ou `denied` bloque l'analyse ;
-   les horodatages invalides sont rejetés ;
-   une transcription autorisée peut être transmise au détecteur ;
-   aucun connecteur de récupération de sous-titres YouTube non autorisé
    n'est implémenté.

------------------------------------------------------------------------

## M04 --- Bible Reference Detector

### Responsabilité

Identifier les références bibliques dans une transcription autorisée et
les résoudre par le domaine Bible existant.

### Formulations à reconnaître

-   « Romains chapitre huit, verset vingt-huit » ;
-   « Romains 8:28 » ;
-   « dans l'Évangile selon Jean, chapitre quinze » ;
-   « Paul écrit aux Romains au chapitre huit » ;
-   variantes orales, linguistiques et orthographiques.

### Types de détection

-   référence explicite ;
-   référence partielle ;
-   allusion probable ;
-   mention d'un livre sans référence précise ;
-   référence ambiguë.

### Sortie

Chaque détection contient : - texte source ; - intervalle temporel ; -
référence candidate normalisée ; - type de détection ; - score de
confiance ; - explication de l'ambiguïté éventuelle.

### Règles

-   Ne pas inventer un numéro de chapitre ou de verset absent.
-   Une allusion ne doit pas être convertie automatiquement en citation
    certaine.
-   Utiliser les identifiants canoniques du domaine Bible.
-   Ne pas dupliquer le corpus biblique.
-   Les traductions sont indépendantes de la détection.

### Contrat conceptuel

``` typescript
interface BibleReferenceCandidate {
  sourceText: string;
  startSeconds: number;
  endSeconds: number;
  bookId?: string;
  chapter?: number;
  verseStart?: number;
  verseEnd?: number;
  detectionType: "explicit" | "partial" | "allusion" | "ambiguous";
  confidence: number;
  reviewRequired: boolean;
}
```

### Tests d'acceptation

-   les références explicites sont normalisées correctement ;
-   les références ambiguës sont marquées pour revue ;
-   les livres bibliques sont résolus par le domaine Bible ;
-   aucune référence invalide ne peut être publiée comme certaine ;
-   les tests couvrent les formulations françaises et les extensions
    linguistiques prévues.

------------------------------------------------------------------------

## M05 --- Context Analyzer

### Responsabilité

Produire une explication structurée du rôle du passage dans le discours
du prédicateur, sans confondre l'interprétation du prédicateur avec le
sens du texte biblique.

### Deux plans d'analyse obligatoires

**A. Analyse du discours** - quelle idée le prédicateur développe ; -
pourquoi il introduit le passage ; - quelle affirmation le passage
soutient dans son argumentation ; - quelle application il propose ; -
quelle question ou difficulté le passage éclaire.

**B. Analyse biblique** - contexte immédiat du passage ; - contexte du
chapitre et du livre ; - texte biblique exact dans la traduction
sélectionnée ; - cohérence entre la citation et le texte ; - éventuelles
limites ou divergences d'interprétation.

### Sortie éditoriale

-   `sermonPurpose` : raison apparente de l'utilisation du verset ;
-   `preacherArgument` : argument du prédicateur ;
-   `biblicalContext` : contexte du passage ;
-   `learningTakeaway` : idée pédagogique à retenir ;
-   `interpretationNotes` : réserves ou ambiguïtés ;
-   `confidence` ;
-   `reviewRequired`.

### Règles

-   Séparer explicitement « le prédicateur explique » de « le texte
    biblique dit ».
-   Ne pas attribuer au passage une idée absente du texte.
-   Ne pas présenter une interprétation confessionnelle comme
    universelle.
-   Ne pas produire d'explication à partir d'une source dont le
    traitement n'est pas autorisé.
-   Une faible confiance entraîne une validation humaine.
-   Les réponses générées par un modèle IA ne sont pas des preuves de
    conformité ou d'exactitude.

### Tests d'acceptation

-   la sortie contient les deux plans d'analyse ;
-   le modèle n'invente pas une citation biblique ;
-   les incertitudes sont exposées ;
-   les résultats à faible confiance ne peuvent pas être publiés
    automatiquement ;
-   une évaluation humaine peut approuver, corriger ou rejeter
    l'analyse.

------------------------------------------------------------------------

## M06 --- Semantic Segment Builder

### Responsabilité

Définir une plage de lecture qui contient suffisamment de contexte pour
comprendre le rôle du verset.

### Logique éditoriale

Un segment peut inclure : 1. l'introduction du sujet ; 2. l'introduction
du passage ; 3. la lecture ou citation ; 4. l'explication ; 5. la
conclusion de l'idée.

La plage ne doit pas être limitée à la seule prononciation de la
référence biblique.

### Entrées

-   transcription autorisée avec horodatages ;
-   candidats de références bibliques ;
-   analyse contextuelle ;
-   durée connue de la vidéo, si obtenue par une source permise ;
-   contraintes éditoriales.

### Sortie

-   `startSeconds` ;
-   `endSeconds` ;
-   `boundaryReason` ;
-   `includedContext` ;
-   `confidence` ;
-   `reviewRequired`.

### Règles temporelles

-   `startSeconds >= 0` ;
-   `endSeconds > startSeconds` ;
-   `endSeconds` ne dépasse pas la durée connue de la source ;
-   durée minimale et maximale configurables ;
-   éviter les coupes au milieu d'une phrase ;
-   éviter de supprimer une condition ou une négation qui change le sens
    ;
-   permettre des segments qui couvrent plusieurs versets si l'idée est
    indivisible ;
-   un segment trop long peut être proposé en plusieurs unités
    uniquement si le sens reste cohérent.

### Lecture YouTube

Le segment est une **plage de lecture référencée**, pas un fichier
audiovisuel autonome. L'intégration doit utiliser les mécanismes
documentés du lecteur officiel. Les capacités exactes de démarrage et
d'arrêt doivent être vérifiées sur la version de l'API retenue ; si
l'arrêt exact ne peut être garanti par une fonction officielle,
l'interface doit l'indiquer et ne pas simuler un clip indépendant.

### Tests d'acceptation

-   bornes valides ;
-   pas de segment vide ;
-   pas de dépassement de durée ;
-   gestion des chevauchements ;
-   segments ambigus envoyés en revue ;
-   aucun export de fichier vidéo.

------------------------------------------------------------------------

## M07 --- Quality, Rights and Governance

### Responsabilité

Empêcher qu'un contenu non vérifié, non autorisé ou de mauvaise qualité
soit publié.

### Contrôles obligatoires

-   provenance de la source ;
-   statut des droits ;
-   base autorisant le traitement des transcriptions ;
-   conformité de la méthode de collecte ;
-   exactitude de la référence biblique ;
-   cohérence des timecodes ;
-   qualité de l'explication ;
-   disponibilité de la vidéo ;
-   attribution et intégrité du lecteur ;
-   respect des règles de confidentialité ;
-   date de dernière vérification.

### États de revue

-   `draft` ;
-   `pending_review` ;
-   `approved` ;
-   `rejected` ;
-   `suspended` ;
-   `expired`.

### Règles de publication

-   `approved` est obligatoire pour publication ;
-   le statut `suspended` retire le segment du feed ;
-   une source supprimée ou devenue inaccessible déclenche une mise à
    jour de disponibilité ;
-   les contenus dont les droits sont contestés sont immédiatement
    suspendus ;
-   toute modification du timecode ou du contexte après validation
    déclenche une nouvelle revue ;
-   les journaux ne doivent pas contenir de secrets ni de données
    personnelles inutiles.

### Tests d'acceptation

-   un segment non approuvé est absent du feed ;
-   un contenu suspendu est retiré ;
-   une modification sensible invalide l'approbation antérieure ;
-   l'historique de revue est consultable ;
-   les contrôles de conformité sont testés automatiquement lorsque
    possible.

------------------------------------------------------------------------

## M08 --- Verse Moments Feed

### Responsabilité

Présenter les moments bibliques dans une expérience de découverte
verticale, sans transformer l'application en lecteur vidéo généraliste.

### Carte Verse Moment

Chaque carte peut contenir : - nom du prédicateur, si vérifié ; - titre
de la prédication, si autorisé ; - référence biblique ; - traduction ; -
explication courte ; - raison pour laquelle le prédicateur utilise le
passage ; - durée indicative de la plage ; - action de lecture ; -
action « Mémoriser ce verset » ; - action favoris ; - lien ou
attribution vers la source YouTube.

### Interactions

-   défilement vertical ;
-   lecture déclenchée par l'utilisateur ;
-   pause et reprise via le lecteur officiel ;
-   passage au moment suivant ;
-   ouverture de la référence biblique ;
-   ajout à la bibliothèque de mémorisation ;
-   signalement d'un problème de contenu ;
-   retrait d'un contenu indisponible.

### Principes UX

-   aucun autoplay sonore non sollicité ;
-   ne pas masquer ou recouvrir les contrôles YouTube ;
-   conserver les éléments d'identification et d'attribution requis ;
-   afficher clairement qu'il s'agit d'une plage dans une vidéo YouTube
    originale ;
-   ne pas faire croire que VersyFlow héberge ou possède la vidéo ;
-   prévoir une alternative textuelle lorsque la vidéo est indisponible
    ;
-   ne pas pénaliser l'utilisateur qui choisit de ne pas regarder la
    vidéo.

### Tests d'acceptation

-   navigation verticale fluide ;
-   lecture déclenchée conformément aux règles du lecteur ;
-   commandes officielles accessibles ;
-   carte indisponible correctement représentée ;
-   référence biblique ouvrable sans lecture vidéo ;
-   aucun comportement qui masque les publicités ou les contrôles.

------------------------------------------------------------------------

## M09 --- Learning Connector

### Responsabilité

Connecter Verse Moments aux capacités d'apprentissage déjà présentes
dans VersyFlow.

### Parcours

1.  L'utilisateur ouvre un Verse Moment.
2.  Il écoute le passage dans son contexte.
3.  Il consulte le texte biblique exact.
4.  Il peut démarrer un rappel actif.
5.  Il restitue le verset.
6.  Le Comparison Engine compare la réponse.
7.  Le moteur FSRS planifie la prochaine révision selon les règles
    existantes.

### Intégrations

-   Bible Domain ;
-   Memory Engine ;
-   Comparison Engine ;
-   Recall Patterns Library ;
-   FSRS Engine ;
-   Retrieval Analytics.

### Règles

-   aucune logique FSRS parallèle ;
-   aucune copie indépendante du corpus biblique ;
-   la mémorisation reste disponible même si YouTube est indisponible ;
-   l'utilisateur contrôle l'ajout du verset à sa bibliothèque ;
-   la progression d'apprentissage est stockée selon les règles
    existantes ;
-   les événements de lecture ne sont pas assimilés à une preuve de
    mémorisation.

### Tests d'acceptation

-   un verset d'un segment peut être ajouté à la bibliothèque ;
-   le texte provient du domaine Bible ;
-   le rappel actif fonctionne sans lecteur ;
-   la comparaison réutilise le service existant ;
-   FSRS reçoit les résultats sans duplication de scheduler ;
-   les événements de révision sont indépendants des événements vidéo.

------------------------------------------------------------------------

# 6. Modèle de données canonique

## 6.1 Entités

### VideoSource

Représente la vidéo originale et sa provenance.

### SermonSegment

Représente une plage temporelle dans la vidéo originale et ses
références bibliques.

### ContextAnalysis

Représente l'explication éditoriale du rôle du passage et le contexte
biblique.

### PublicationReview

Représente les validations, décisions, auteurs et dates de revue.

### LearningLink

Relie le segment à un ou plusieurs passages et aux parcours de
mémorisation de l'utilisateur. Les données personnelles de progression
ne doivent pas être intégrées au catalogue public.

## 6.2 Contrat TypeScript proposé

``` typescript
type ReviewStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "suspended"
  | "expired";

interface VideoSource {
  id: string;
  provider: "youtube";
  externalId: string;
  canonicalUrl: string;
  availability: "available" | "unavailable" | "unknown";
  rightsStatus: "unverified" | "cleared" | "restricted" | "rejected";
  provenanceRecordId: string;
  lastCheckedAt?: string;
}

interface BibleReference {
  translationId: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}

interface ContextAnalysis {
  sermonPurpose: string;
  preacherArgument: string;
  biblicalContext: string;
  learningTakeaway: string;
  interpretationNotes: string[];
  confidence: number;
  reviewRequired: boolean;
  provenanceRecordId: string;
}

interface SermonSegment {
  id: string;
  sourceId: string;
  timeRange: {
    startSeconds: number;
    endSeconds: number;
  };
  bibleReferences: BibleReference[];
  context: ContextAnalysis;
  reviewStatus: ReviewStatus;
  contentVersion: number;
  createdAt: string;
  updatedAt: string;
}

interface PublicationReview {
  id: string;
  segmentId: string;
  status: ReviewStatus;
  reviewerId?: string;
  reason?: string;
  reviewedAt?: string;
}

interface LearningLink {
  segmentId: string;
  bibleReference: BibleReference;
  learningAction: "view" | "save" | "recall" | "review";
}
```

## 6.3 Exemple JSON

``` json
{
  "id": "vm-segment-0001",
  "sourceId": "video-source-0001",
  "timeRange": {
    "startSeconds": 522,
    "endSeconds": 575
  },
  "bibleReferences": [
    {
      "translationId": "LSG",
      "bookId": "ROM",
      "chapter": 8,
      "verseStart": 28,
      "verseEnd": 28
    }
  ],
  "context": {
    "sermonPurpose": "Encourager la confiance en Dieu dans les circonstances difficiles.",
    "preacherArgument": "Le prédicateur utilise le passage pour soutenir son enseignement sur la providence de Dieu.",
    "biblicalContext": "À compléter à partir du corpus biblique et d'une revue éditoriale.",
    "learningTakeaway": "Comprendre le rôle du passage dans l'argumentation.",
    "interpretationNotes": [],
    "confidence": 0.9,
    "reviewRequired": true,
    "provenanceRecordId": "provenance-0001"
  },
  "reviewStatus": "pending_review",
  "contentVersion": 1,
  "createdAt": "2026-11-28T10:00:00Z",
  "updatedAt": "2026-11-28T10:00:00Z"
}
```

Cet exemple est illustratif. Les textes contextuels ne doivent pas être
publiés sans vérification.

## 6.4 Versionnement et migration

-   Chaque catalogue possède une version de schéma.
-   Chaque segment possède une version de contenu.
-   Un changement de schéma nécessite une migration explicite.
-   Un ancien client doit ignorer ou signaler proprement les champs
    inconnus selon la stratégie de compatibilité.
-   Un segment modifié après publication doit être revalidé.
-   Les données de progression utilisateur ne doivent pas être écrasées
    lors d'une mise à jour du catalogue.

------------------------------------------------------------------------

# 7. Contrats applicatifs et ports

Les domaines ne doivent pas importer directement les SDK YouTube ou les
SDK IA.

## 7.1 Ports proposés

``` typescript
interface VideoProviderPort {
  resolveVideo(externalId: string): Promise<VideoSource>;
  checkAvailability(source: VideoSource): Promise<VideoSource["availability"]>;
}

interface VideoPlayerPort {
  openAt(input: {
    source: VideoSource;
    startSeconds: number;
    endSeconds?: number;
  }): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  dispose(): Promise<void>;
}

interface SegmentRepository {
  getById(id: string): Promise<SermonSegment | null>;
  listPublished(input?: {
    cursor?: string;
    limit?: number;
  }): Promise<SermonSegment[]>;
}

interface AuthorizedTranscriptProvider {
  ingest(input: AuthorizedTranscript): Promise<string>;
}

interface ContextAnalysisPort {
  analyze(input: {
    transcriptId: string;
    references: BibleReferenceCandidate[];
  }): Promise<ContextAnalysis[]>;
}

interface CatalogValidator {
  validate(catalog: unknown): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }>;
}
```

Les ports sont des propositions. Ils doivent être adaptés aux
conventions réelles du dépôt et aux capacités exactes du lecteur
officiel. Une méthode abstraite `endSeconds` ne doit pas être
interprétée comme une garantie que toute version ou tout mode
d'intégration du lecteur sait arrêter exactement la lecture.

## 7.2 Gestion des erreurs

Erreurs métier à normaliser :

-   `SOURCE_NOT_FOUND`
-   `SOURCE_UNAVAILABLE`
-   `SOURCE_RESTRICTED`
-   `RIGHTS_NOT_CLEARED`
-   `METADATA_EXPIRED`
-   `PLAYER_NOT_READY`
-   `PLAYER_EMBED_RESTRICTED`
-   `TIME_RANGE_INVALID`
-   `SEGMENT_NOT_APPROVED`
-   `BIBLE_REFERENCE_INVALID`
-   `TRANSCRIPT_PERMISSION_DENIED`
-   `CONTEXT_REVIEW_REQUIRED`

L'interface traduit ces codes en messages utilisateur compréhensibles.
Les détails techniques restent dans les journaux de diagnostic non
sensibles.

------------------------------------------------------------------------

# 8. Règles YouTube et conformité

## 8.1 Règle de base

L'utilisation d'une API YouTube et l'intégration du lecteur sont
soumises aux conditions de service, aux politiques des développeurs et
aux exigences de marque et de lecture applicables. La conformité doit
être vérifiée sur les versions actuelles des documents officiels avant
le lancement.

Références officielles à consulter : - YouTube API Services Terms of
Service :
https://developers.google.com/youtube/terms/api-services-terms-of-service -
YouTube API Services Developer Policies :
https://developers.google.com/youtube/terms/developer-policies - YouTube
Data API : https://developers.google.com/youtube/v3/docs - IFrame Player
API : https://developers.google.com/youtube/iframe_api_reference -
YouTube Embedded Players and Player Parameters :
https://developers.google.com/youtube/player_parameters

## 8.2 Ce que l'architecture doit empêcher

-   téléchargement de vidéo ou d'audio depuis YouTube ;
-   extraction du flux audiovisuel ;
-   séparation de pistes audio/vidéo ;
-   suppression ou contournement des publicités ;
-   masquage ou altération des commandes du lecteur ;
-   lecture hors ligne non autorisée ;
-   scraping ou accès non autorisé aux sous-titres ;
-   contournement des restrictions d'âge, de région ou de
    confidentialité ;
-   création de fichiers vidéo découpés à partir de contenus YouTube ;
-   conservation non conforme de données obtenues via l'API.

## 8.3 Plages temporelles

Une plage temporelle est une instruction de lecture de la vidéo
originale. Elle n'est pas un clip indépendant.

L'implémentation doit : - utiliser uniquement les paramètres et méthodes
documentés ; - préserver le lecteur officiel et ses éléments requis ; -
tester le comportement réel sur les plateformes cibles ; - ne pas
prétendre que l'arrêt exact est garanti tant que le test technique n'est
pas concluant ; - prévoir une action de reprise ou d'ouverture de la
vidéo originale.

## 8.4 Transcription et analyse

L'accès à une vidéo publique ne donne pas automatiquement un droit de
télécharger ses sous-titres, d'extraire son audio, de transcrire son
contenu ou de produire des données dérivées.

Le moteur automatique ne doit donc pas être activé sur la seule base
d'un identifiant YouTube ou de métadonnées API.

Conditions préalables au déblocage : 1. méthode exacte d'obtention du
texte documentée ; 2. droits et autorisations vérifiés ; 3.
compatibilité avec les politiques YouTube vérifiée ; 4. conservation et
traitement définis ; 5. avis juridique ou clarification écrite de
YouTube si l'interprétation reste incertaine ; 6. tests de conformité
ajoutés au pipeline.

## 8.5 Modèle de conformité par capacité

  -----------------------------------------------------------------------
  Capacité                            MVP
  ----------------------------------- -----------------------------------
  Référencer une vidéo YouTube        Oui, sous conditions

  Afficher des métadonnées autorisées Oui, selon politiques

  Lire via lecteur officiel           Oui, selon règles

  Définir un timecode de départ       Oui, via API documentée

  Définir un arrêt temporel           À vérifier selon méthode et version
                                      du lecteur

  Enregistrer des timecodes           Sous réserve de conformité et de
  éditoriaux                          provenance

  Récupérer des sous-titres YouTube   Non sans autorisation appropriée

  Extraire l'audio                    Non

  Télécharger la vidéo                Non

  Générer un fichier clip             Non

  Analyser une transcription          Seulement si les droits et les
  autorisée                           règles le permettent
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 9. Content Workbench et publication

## 9.1 Workflow éditorial initial

1.  Un éditeur sélectionne une vidéo YouTube.
2.  Il vérifie que la vidéo peut être intégrée et que son lecteur est
    autorisé.
3.  Il documente la provenance et les conditions d'utilisation.
4.  Il consulte la vidéo dans le lecteur officiel.
5.  Il repère manuellement le moment pertinent.
6.  Il saisit le timecode de début et de fin.
7.  Il associe une référence biblique.
8.  Il rédige ou fait rédiger une explication contextualisée à partir de
    matériaux dont l'utilisation est autorisée.
9.  Un second responsable vérifie la référence, le contexte et les
    timecodes.
10. Le segment est approuvé.
11. Le catalogue est validé et exporté.
12. Le catalogue est intégré au build ou distribué selon le mécanisme
    retenu.

## 9.2 Statuts

-   `draft` : brouillon ;
-   `pending_review` : en attente ;
-   `approved` : approuvé ;
-   `rejected` : rejeté ;
-   `suspended` : suspendu ;
-   `expired` : expiré.

## 9.3 Contrôles avant export

-   schéma JSON valide ;
-   identifiant unique ;
-   source connue ;
-   droits et provenance documentés ;
-   timecodes valides ;
-   références bibliques résolues ;
-   explication présente ;
-   revue approuvée ;
-   absence de données interdites ou non autorisées ;
-   version de catalogue définie.

## 9.4 Exemple de catalogue

``` json
{
  "schemaVersion": "1.0.0",
  "catalogId": "verse-moments-catalog",
  "generatedAt": "2026-11-28T10:00:00Z",
  "segments": [
    {
      "id": "vm-segment-0001",
      "sourceId": "video-source-0001",
      "startSeconds": 522,
      "endSeconds": 575,
      "referenceIds": ["ROM.8.28"],
      "reviewStatus": "approved"
    }
  ]
}
```

Les métadonnées YouTube soumises à des obligations spécifiques de
conservation ne doivent pas être traitées comme des données éditoriales
libres. Leur stockage et leur actualisation doivent respecter les
politiques applicables.

------------------------------------------------------------------------

# 10. Expérience utilisateur

## 10.1 Parcours nominal

1.  L'utilisateur ouvre Verse Moments.
2.  Il découvre une carte.
3.  Il lit la référence biblique et le résumé contextuel.
4.  Il lance volontairement la vidéo.
5.  La vidéo originale s'ouvre au moment concerné dans le lecteur
    officiel.
6.  Après le visionnage, l'utilisateur peut consulter le passage
    biblique.
7.  Il peut lancer un exercice de rappel.
8.  Il peut ajouter le passage à sa bibliothèque.
9.  FSRS programme les prochaines révisions selon les résultats du
    rappel.

## 10.2 États d'interface

-   chargement du catalogue ;
-   contenu disponible ;
-   vidéo en cours de chargement ;
-   lecture ;
-   pause ;
-   vidéo indisponible ;
-   vidéo restreinte ou intégration refusée ;
-   réseau absent ;
-   segment suspendu ;
-   référence biblique invalide ;
-   contenu enregistré ;
-   exercice terminé.

## 10.3 Accessibilité

-   commandes utilisables au clavier lorsque la plateforme le permet ;
-   libellés accessibles ;
-   contrastes conformes aux exigences d'accessibilité retenues ;
-   taille de texte adaptable ;
-   contenu textuel disponible sans lecture vidéo ;
-   états d'erreur compréhensibles ;
-   prise en charge des préférences de mouvement réduit.

## 10.4 Performance

-   chargement du texte et des métadonnées avant l'initialisation du
    lecteur lorsque possible ;
-   ne pas initialiser plusieurs lecteurs simultanément ;
-   libérer le lecteur lorsqu'une carte sort durablement du contexte
    actif ;
-   pagination ou chargement progressif du catalogue ;
-   éviter les requêtes réseau répétitives ;
-   ne pas précharger des flux vidéo ;
-   mesurer les performances sans collecter de données personnelles
    inutiles.

------------------------------------------------------------------------

# 11. Intégration au système de mémorisation

## 11.1 Séparation des événements

Événements vidéo : - `verse_moment_opened` - `video_play_requested` -
`video_player_ready` - `video_playback_error` - `verse_text_opened`

Événements d'apprentissage : - `verse_saved` - `recall_started` -
`recall_submitted` - `recall_evaluated` - `review_scheduled` -
`review_completed`

Un événement de lecture n'est pas une preuve que l'utilisateur a compris
ou mémorisé le verset.

## 11.2 Règles FSRS

-   réutiliser l'implémentation FSRS existante ;
-   ne pas créer un scheduler Verse Moments ;
-   laisser le moteur de mémorisation déterminer la planification ;
-   transmettre les résultats de rappel selon les contrats existants ;
-   préserver l'historique de révision ;
-   ne pas modifier les paramètres FSRS globaux sans décision
    indépendante.

## 11.3 Mesures pédagogiques

Indicateurs : - taux de démarrage d'un rappel après visionnage ; -
exactitude de restitution ; - rétention à J+1 ; - rétention à J+7 ; -
rétention à J+30 ; - comparaison avec le parcours classique de
mémorisation.

Pour évaluer l'effet du contexte audiovisuel, prévoir une
expérimentation contrôlée : - groupe A : mémorisation classique ; -
groupe B : Verse Moment puis mémorisation ; - mêmes passages ou passages
équilibrés ; - niveau initial et fréquence de révision pris en compte
; - analyse des résultats sans prétendre à une causalité si le protocole
ne la permet pas.

------------------------------------------------------------------------

# 12. Sécurité, confidentialité et gouvernance des données

## 12.1 Données minimales

Le runtime peut avoir besoin de : - identifiant du segment ; -
identifiant de la source ; - événements de lecture nécessaires au
fonctionnement ; - actions d'apprentissage ; - préférences utilisateur
pertinentes.

Ne pas collecter par défaut : - localisation précise ; - contacts ; -
données sensibles ; - historique détaillé de navigation externe ; -
informations personnelles non nécessaires.

## 12.2 Stockage local

-   respecter les mécanismes de stockage existants ;
-   séparer le catalogue public des données personnelles de progression
    ;
-   prévoir une migration de schéma ;
-   éviter de stocker des métadonnées API au-delà de la période
    autorisée ;
-   permettre la suppression des données personnelles selon les règles
    produit applicables.

## 12.3 Journalisation

Les logs doivent contenir : - code d'erreur ; - module ; - identifiant
technique non sensible ; - horodatage ; - version applicative.

Ils ne doivent pas contenir : - clés API ; - jetons ; - données
personnelles inutiles ; - transcription complète si sa conservation
n'est pas autorisée ; - secrets ou informations d'authentification.

------------------------------------------------------------------------

# 13. Stratégie de tests

## 13.1 Tests unitaires

-   validation des sources ;
-   normalisation des références ;
-   validation des timecodes ;
-   transitions de statuts ;
-   règles de publication ;
-   gestion des erreurs ;
-   validation du catalogue.

## 13.2 Tests de contrats

-   `VideoProviderPort` ;
-   `VideoPlayerPort` ;
-   `SegmentRepository` ;
-   `CatalogValidator` ;
-   `AuthorizedTranscriptProvider` ;
-   `ContextAnalysisPort`.

Chaque adaptateur doit respecter le même contrat que les doubles de
test.

## 13.3 Tests d'intégration

-   catalogue local vers repository ;
-   segment vers Bible Domain ;
-   lecteur vers source YouTube ;
-   rappel vers Comparison Engine ;
-   résultat vers FSRS ;
-   retrait d'un contenu suspendu.

## 13.4 Tests de conformité

-   aucune route de téléchargement ;
-   aucune extraction audio/vidéo ;
-   aucun appel non autorisé de récupération de captions ;
-   aucune altération du lecteur ;
-   aucun masquage de publicité ou de commande ;
-   aucune publication d'un segment non approuvé ;
-   aucune analyse d'une transcription sans permission approuvée ;
-   respect des règles d'expiration des métadonnées.

## 13.5 Tests UX

-   feed sur appareils cibles ;
-   démarrage de lecture ;
-   erreur d'intégration ;
-   indisponibilité de la source ;
-   navigation sans réseau ;
-   ajout d'un verset ;
-   exercice de rappel ;
-   accessibilité.

## 13.6 Définition de Done

Une tâche est terminée seulement si : - les critères d'acceptation sont
remplis ; - les tests pertinents sont exécutés ; - les résultats sont
consignés ; - aucun test existant n'est cassé ; - les documents impactés
sont mis à jour ; - les risques et écarts sont explicités ; - la revue
de code est effectuée.

------------------------------------------------------------------------

# 14. Backlog et plan d'implémentation

Les statuts initiaux sont `TODO`. Les tâches ne sont pas considérées
comme exécutées.

## Sprint 0 --- Audit, architecture et conformité

  ---------------------------------------------------------------------------------
  ID             Tâche                 Priorité       Dépendance     Preuve
                                                                     attendue
  -------------- --------------------- -------------- -------------- --------------
  VM-001         Auditer l'état réel   P0             Aucune         Rapport de
                 du dépôt et les                                     chemins,
                 conventions                                         scripts et
                                                                     tests

  VM-002         Résoudre la           P0             VM-001         Décision
                 divergence                                          documentée
                 README/package.json                                 

  VM-003         Vérifier les règles   P0             Aucune         Matrice de
                 YouTube applicables                                 conformité
                 au cas d'usage                                      

  VM-004         Définir les contrats  P0             VM-001         Interfaces
                 du domaine                                          revues

  VM-005         Définir le modèle     P0             VM-004         Types et
                 canonique                                           schéma

  VM-006         Définir les gates de  P0             VM-003         Tests de
                 publication                                         règles

  VM-007         Valider               P0             VM-004 à       ADR approuvée
                 l'architecture avec                  VM-006         
                 les responsables                                    
  ---------------------------------------------------------------------------------

**Gate G0 :** architecture compatible avec le dépôt et frontières de
conformité définies.

## Sprint 1 --- Fondation du domaine

  ------------------------------------------------------------------------------
  ID             Tâche              Priorité       Dépendance     Preuve
                                                                  attendue
  -------------- ------------------ -------------- -------------- --------------
  VM-101         Créer le domaine   P0             VM-007         Module isolé
                 `sermon-context`                                 

  VM-102         Implémenter        P0             VM-101         Tests
                 VideoSource                                      unitaires

  VM-103         Implémenter        P0             VM-101         Tests
                 SermonSegment                                    unitaires

  VM-104         Définir les        P0             VM-102, VM-103 Contrats
                 repositories                                     compilés

  VM-105         Implémenter les    P0             VM-103         Cas limites
                 validateurs                                      testés
                 temporels                                        

  VM-106         Implémenter les    P0             VM-103         Tests de
                 statuts de revue                                 transition

  VM-107         Ajouter les tests  P0             VM-102 à       Suite verte
                 du domaine                        VM-106         
  ------------------------------------------------------------------------------

**Gate G1 :** domaine indépendant de React, Ionic et YouTube.

## Sprint 2 --- Adaptateur YouTube et lecteur

  ------------------------------------------------------------------------------------
  ID             Tâche                    Priorité       Dépendance     Preuve
                                                                        attendue
  -------------- ------------------------ -------------- -------------- --------------
  VM-201         Définir                  P0             VM-104         Contrat validé
                 VideoProviderPort                                      

  VM-202         Implémenter              P0             VM-201         Test réel de
                 YouTubePlayerAdapter                                   lecture

  VM-203         Implémenter              P1             VM-201, VM-003 Tests API
                 YouTubeMetadataAdapter                                 

  VM-204         Gérer les erreurs du     P0             VM-202         Tests d'erreur
                 lecteur                                                

  VM-205         Gérer expiration et      P1             VM-203         Tests de
                 actualisation                                          politique

  VM-206         Vérifier attribution et  P0             VM-202         Checklist
                 intégrité du lecteur                                   documentée

  VM-207         Tester les plages        P0             VM-202         Rapport sur
                 temporelles                                            appareils
                                                                        cibles
  ------------------------------------------------------------------------------------

**Gate G2 :** lecture officielle opérationnelle et aucun téléchargement.

## Sprint 3 --- Catalogue et Workbench initial

  -------------------------------------------------------------------------------
  ID             Tâche              Priorité       Dépendance     Preuve attendue
  -------------- ------------------ -------------- -------------- ---------------
  VM-301         Définir le schéma  P0             VM-103         JSON Schema
                 JSON versionné                                   

  VM-302         Créer le           P0             VM-301         Tests de
                 CatalogValidator                                 validation

  VM-303         Créer l'import de  P1             VM-301         Import testé
                 références vidéo                                 

  VM-304         Créer l'entrée de  P1             VM-301, VM-003 Permission
                 transcriptions                                   vérifiée
                 autorisées                                       

  VM-305         Valider les        P0             VM-302         Cas limites
                 timecodes                                        

  VM-306         Créer le workflow  P0             VM-305         Tests de statut
                 de revue                                         

  VM-307         Exporter un        P0             VM-306         Artefact
                 catalogue approuvé                               reproductible
  -------------------------------------------------------------------------------

**Gate G3 :** seuls les segments validés sont exportables.

## Sprint 4 --- Feed Verse Moments

  -------------------------------------------------------------------------------
  ID             Tâche               Priorité       Dépendance     Preuve
                                                                   attendue
  -------------- ------------------- -------------- -------------- --------------
  VM-401         Implémenter         P0             VM-301         Tests
                 SegmentRepository                                 repository

  VM-402         Créer le service de P0             VM-401         Tests
                 feed                                              pagination

  VM-403         Construire la carte P1             VM-402         Revue UX
                 Verse Moment                                      

  VM-404         Intégrer le lecteur P0             VM-202         Test de
                 officiel                                          parcours

  VM-405         Implémenter le      P1             VM-403         Tests
                 scroll vertical                                   appareils

  VM-406         Ajouter favoris et  P2             VM-402         Tests stockage
                 sauvegarde                                        

  VM-407         Gérer les états     P0             VM-404         Tests UX
                 d'indisponibilité                                 
  -------------------------------------------------------------------------------

**Gate G4 :** un utilisateur peut découvrir et ouvrir un moment vidéo
contextualisé.

## Sprint 5 --- Intégration apprentissage

  --------------------------------------------------------------------------
  ID             Tâche          Priorité       Dépendance     Preuve
                                                              attendue
  -------------- -------------- -------------- -------------- --------------
  VM-501         Créer Learning P0             VM-402         Contrat testé
                 Connector                                    

  VM-502         Connecter      P0             VM-501         Référence
                 Bible Domain                                 résolue

  VM-503         Ajouter rappel P0             VM-502         Parcours testé
                 actif                                        

  VM-504         Connecter      P1             VM-503         Tests de
                 Comparison                                   comparaison
                 Engine                                       

  VM-505         Connecter FSRS P0             VM-503         Révision
                 existant                                     planifiée

  VM-506         Ajouter        P1             VM-505         Événements
                 événements                                   vérifiés
                 analytiques                                  

  VM-507         Tester le      P0             VM-501 à       Rapport E2E
                 parcours                      VM-506         
                 complet                                      
  --------------------------------------------------------------------------

**Gate G5 :** un Verse Moment peut conduire à une révision FSRS sans
duplication du moteur.

## Sprint 6 --- Automatisation contextuelle conditionnelle

Ce sprint reste bloqué tant que le mode de collecte et de traitement des
données n'est pas validé.

  ------------------------------------------------------------------------------------------
  ID             Tâche                          Priorité       Dépendance     Preuve
                                                                              attendue
  -------------- ------------------------------ -------------- -------------- --------------
  VM-601         Valider les sources textuelles P0             VM-003         Décision de
                 et permissions                                               conformité

  VM-602         Définir                        P1             VM-601         Contrat
                 AuthorizedTranscriptProvider                                 

  VM-603         Implémenter                    P1             VM-602         Jeu
                 BibleReferenceDetector                                       d'évaluation

  VM-604         Implémenter ContextAnalyzer    P1             VM-603         Évaluation
                                                                              humaine

  VM-605         Implémenter                    P1             VM-604         Jeu de tests
                 SemanticSegmentBuilder                                       temporels

  VM-606         Implémenter QualityEvaluator   P0             VM-605         Tests de
                                                                              blocage

  VM-607         Ajouter revue humaine          P0             VM-606         Workflow
                                                                              complet

  VM-608         Mesurer la précision du        P0             VM-607         Rapport de
                 pipeline                                                     qualité
  ------------------------------------------------------------------------------------------

**Gate G6 :** automatisation autorisée uniquement pour les données et
méthodes expressément validées.

------------------------------------------------------------------------

# 15. Organisation Kanban et orchestration des agents

## 15.1 Colonnes

-   `BACKLOG`
-   `READY`
-   `IN_PROGRESS`
-   `IN_REVIEW`
-   `BLOCKED`
-   `DONE`

## 15.2 Règles

-   Une tâche doit avoir un objectif unique.
-   Chaque tâche doit lister les fichiers ou modules autorisés à être
    modifiés.
-   Une tâche ne peut entrer dans `READY` que si ses dépendances sont
    satisfaites.
-   Une tâche `BLOCKED` doit préciser la cause et la décision attendue.
-   Une tâche `DONE` doit fournir des preuves.
-   Les agents ne doivent pas modifier les contrats sans décision
    d'architecture.
-   Les tâches qui touchent la conformité nécessitent une revue dédiée.

## 15.3 Rôles d'agents

**Architect Agent** - vérifie les dépendances ; - maintient les contrats
; - approuve les décisions d'architecture ; - empêche les duplications.

**Implementation Agent** - réalise une tâche assignée ; - respecte les
fichiers autorisés ; - ajoute les tests ; - ne modifie pas les modules
voisins sans accord.

**Validation Agent** - exécute les tests ; - vérifie les critères
d'acceptation ; - inspecte les régressions ; - produit le rapport de
preuve.

**Product and Content Reviewer** - vérifie la cohérence pédagogique ; -
distingue le discours du prédicateur du contexte biblique ; - vérifie la
lisibilité des cartes ; - signale les problèmes éditoriaux.

La validation juridique ou de conformité YouTube ne doit pas être
déléguée à un simple agent de génération de code.

## 15.4 Rapport de tâche obligatoire

``` text
TASK ID:
STATUS:
SCOPE:
FILES CREATED:
FILES MODIFIED:
CONTRACTS AFFECTED:
TESTS ADDED:
COMMANDS EXECUTED:
RESULTS:
ACCEPTANCE CRITERIA:
RISKS:
BLOCKERS:
REVIEW REQUIRED:
```

------------------------------------------------------------------------

# 16. Quality Gates

  Gate              Conditions de passage
  ----------------- ---------------------------------------------------
  G0 Architecture   Audit réel, ADR et contrats approuvés
  G1 Compliance     Sources et traitements conformes
  G2 Domain         Tests métier verts
  G3 Player         Lecteur officiel testé
  G4 Catalog        Schéma et validation fiables
  G5 Feed           Parcours utilisateur fonctionnel
  G6 Learning       Bible, comparaison et FSRS intégrés
  G7 Automation     Sources et traitements autorisés, qualité mesurée
  G8 Release        Tests, sécurité, UX et conformité validés

Aucun gate ne doit être déclaré réussi sur la seule base d'une revue
visuelle ou d'une affirmation d'agent.

------------------------------------------------------------------------

# 17. Indicateurs de réussite

## 17.1 Qualité technique

-   taux de réussite des tests ;
-   taux d'erreur du lecteur ;
-   taux de sources indisponibles ;
-   temps de chargement du feed ;
-   taux de catalogues rejetés ;
-   nombre de régressions.

## 17.2 Qualité éditoriale

-   précision des références bibliques ;
-   précision des timecodes ;
-   taux de segments nécessitant une correction ;
-   taux de validation humaine ;
-   qualité de l'explication contextuelle ;
-   taux de contenus retirés après publication.

## 17.3 Résultats pédagogiques

-   proportion de segments suivis d'un rappel actif ;
-   exactitude de restitution immédiate ;
-   rétention à J+1 ;
-   rétention à J+7 ;
-   rétention à J+30 ;
-   comparaison avec le parcours classique.

Les indicateurs doivent être interprétés avec prudence. Une corrélation
entre visionnage et mémorisation ne prouve pas que la vidéo a causé
l'amélioration.

------------------------------------------------------------------------

# 18. Définition du MVP

## Inclus

-   catalogue éditorial de vidéos YouTube ;
-   timecodes définis et vérifiés ;
-   lecteur officiel ;
-   cartes verticales Verse Moments ;
-   référence biblique ;
-   explication contextuelle vérifiée ;
-   ouverture du texte biblique ;
-   ajout à la bibliothèque ;
-   rappel actif ;
-   comparaison ;
-   FSRS ;
-   gestion de l'indisponibilité ;
-   catalogue JSON versionné.

## Exclu

-   téléchargement vidéo/audio ;
-   découpage en fichiers ;
-   récupération non autorisée de sous-titres ;
-   transcription depuis les flux YouTube ;
-   analyse automatique non validée ;
-   publication automatique sans revue ;
-   backend permanent non nécessaire au périmètre MVP.

## Critère de réussite MVP

Un utilisateur peut découvrir un moment sélectionné d'une prédication
YouTube, l'ouvrir dans le lecteur officiel, comprendre pourquoi un
passage biblique est utilisé, consulter le texte exact, tenter de le
restituer et le réviser ensuite avec le moteur FSRS existant.

------------------------------------------------------------------------

# 19. Décisions d'architecture à enregistrer

Les décisions suivantes sont proposées et doivent être formellement
acceptées avant implémentation.

  -----------------------------------------------------------------------
  ID                      Décision                Statut
  ----------------------- ----------------------- -----------------------
  ADR-VM-001              YouTube est la source   Proposé
                          audiovisuelle du MVP    

  ADR-VM-002              Les vidéos restent      Proposé
                          hébergées par YouTube   

  ADR-VM-003              Aucun fichier           Proposé
                          audiovisuel YouTube     
                          n'est téléchargé        

  ADR-VM-004              Le lecteur officiel est Proposé
                          obligatoire             

  ADR-VM-005              Les segments sont des   Proposé
                          plages temporelles, pas 
                          des fichiers            

  ADR-VM-006              Le catalogue est        Proposé
                          versionné et exportable 

  ADR-VM-007              La mémorisation         Proposé
                          réutilise les domaines  
                          existants               

  ADR-VM-008              L'automatisation        Proposé
                          contextuelle est        
                          soumise à un gate de    
                          conformité              

  ADR-VM-009              La publication          Proposé
                          nécessite une revue     

  ADR-VM-010              Pas de backend runtime  Proposé
                          ajouté sans ADR séparée 
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 20. Sources officielles et références

Les règles et capacités d'API peuvent évoluer. Les liens suivants
doivent être relus au moment de l'implémentation et avant la mise en
production.

1.  YouTube API Services Terms of Service\
    https://developers.google.com/youtube/terms/api-services-terms-of-service

2.  YouTube API Services Developer Policies\
    https://developers.google.com/youtube/terms/developer-policies

3.  YouTube Data API v3\
    https://developers.google.com/youtube/v3/docs

4.  YouTube IFrame Player API\
    https://developers.google.com/youtube/iframe_api_reference

5.  YouTube Embedded Players and Player Parameters\
    https://developers.google.com/youtube/player_parameters

6.  YouTube Captions API\
    https://developers.google.com/youtube/v3/docs/captions

**Note de conformité :** ce document constitue une spécification
d'architecture et non un avis juridique. L'intégration du lecteur, le
stockage des métadonnées, les plages temporelles, les transcriptions et
la génération de données dérivées doivent être vérifiés contre les
politiques en vigueur. Une capacité techniquement disponible n'est pas
nécessairement autorisée pour tous les usages commerciaux.

------------------------------------------------------------------------

# 21. Prochaine séquence d'exécution

1.  Auditer le dépôt local et confirmer le framework réellement utilisé.
2.  Vérifier les règles YouTube à jour et formaliser les opérations
    autorisées.
3.  Enregistrer les ADR validées.
4.  Créer le domaine et ses contrats.
5.  Ajouter les tests unitaires avant l'adaptateur.
6.  Implémenter le lecteur officiel et vérifier les plages temporelles
    sur appareils réels.
7.  Construire le catalogue et le validateur.
8.  Construire le feed.
9.  Connecter le parcours de mémorisation existant.
10. Débloquer l'automatisation uniquement après validation des sources
    et des droits.

**Principe directeur :** Verse Moments doit être une capacité
d'apprentissage biblique contextualisé, et non un service de
redistribution de vidéos. YouTube fournit le support audiovisuel ;
VersyFlow fournit la structure pédagogique, le rappel actif et la
rétention à long terme.
