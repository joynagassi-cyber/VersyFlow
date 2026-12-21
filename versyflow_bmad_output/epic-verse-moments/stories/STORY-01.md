# STORY-01 — Aperçu et export local d'un Moment (format story)

**Statut** : **BLOQUÉE PAR `VM-007`**.
**Epic** : Verse Moments.
**Branche de travail** : `feat/verse-moments-ux` (documentation uniquement).
**Date** : 2026-12-19. **Commit de référence** : `3eeb6cc`.
**Condition de déblocage** : `VM-007-D1` = H1 (image), `VM-007-D2` = format story, `VM-007-D6` = traductions autorisées, `VM-007-D7` = provenance des images, `VM-007-D10` = contrat d'accessibilité, `VM-007-D11` = aucune migration nécessaire.

> Cette story est écrite pour rendre la décision concrète. Elle n'est **pas** une autorisation d'implémenter. Tant que le gate n'est pas franchi, aucun fichier de `app/`, `src/` ou `public/` ne doit être modifié.

---

## 1. Story

**En tant qu'** utilisateur qui vient de sélectionner un verset dans le lecteur,
**je veux** prévisualiser ce verset dans un format vertical 9:16 et l'enregistrer sur mon appareil,
**afin de** conserver ou partager une image fidèle du texte, avec sa référence, sa traduction et son attribution.

**Ce que la story ne dit pas :** elle ne promet ni publication, ni envoi, ni synchronisation, ni résultat d'audience. Elle ne dit pas non plus que le format story est le bon choix produit ; c'est l'hypothèse H1.

---

## 2. Contexte

Le dépôt possède déjà un export d'image carré 1080 × 1080 (`src/components/bible/VerseActionBar.tsx:75-87`, `:560-715`). Le commentaire du registre déclare le format `story` 1080 × 1920 extensible « sans réécriture du moteur Canvas 2D » (`src/components/bible/VerseActionBar.tsx:75-76`). Le résolveur de fond connaît déjà une branche `story` (`src/components/bible/verse-image-backgrounds.ts:118-126`).

La story consiste à rendre ce format réellement disponible, avec un aperçu fidèle, des états complets et une preuve navigateur. Elle ne consiste pas à ajouter un réseau, un compte, un backend ou une publication.

---

## 3. Definition of Ready

La story ne peut pas démarrer tant que :

- [ ] `VM-007-D1` a explicitement choisi H1 (image) et rejeté H2 pour ce cycle.
- [ ] `VM-007-D2` a fixé le format cible (9:16, dimensions, type de fichier).
- [ ] `VM-007-D6` a listé les traductions exportables. Aujourd'hui, seule la LSG est livrée et `VERIFIED_FREE` (`src/domains/bible/registry.ts:220-231`).
- [ ] `VM-007-D7` a tranché la provenance des images et le crédit à afficher. Le dépôt contient une contradiction (`docs/design/photo-themes.md:7-17`, `docs/design/theme-provenance.json:4-7`, `src/components/bible/verse-image-backgrounds.ts:59`).
- [ ] `VM-007-D10` a fixé l'alternative textuelle et, si H2, les sous-titres.
- [ ] `VM-007-D11` a confirmé qu'aucune migration n'est nécessaire.
- [ ] La spec Verse Moments a été fournie si elle existe hors dépôt. Le dépôt n'en contient aucune (§1.2 du cycle brief).

---

## 4. Périmètre

### 4.1 Inclus

- Un format `story` dans le registre d'export.
- Un aperçu vertical 9:16 dans le dialogue ou l'écran retenu.
- Une mise en page verticale du texte, de la référence, de la traduction et de l'attribution.
- Les cinq états : vide, chargement, erreur, succès, limite.
- L'enregistrement local du fichier.
- Les tests unitaires, de composant et la preuve navigateur.
- La non-régression de l'export carré existant.

### 4.2 Exclus

- Toute publication YouTube, tout upload, tout OAuth, tout backend.
- Toute vidéo, tout audio, toute musique, toute voix.
- Toute migration, tout nouveau stockage persistant.
- Toute modification du moteur FSRS, de la mémorisation, de la révision ou de la famille.
- Toute nouvelle entrée de navigation principale.
- Toute télémétrie distante.
- Toute promesse de résultat ou de portée.

---

## 5. Critères d'acceptation

### AC-01 — Entrée depuis le lecteur

**Étant donné** un verset sélectionné dans le lecteur,
**quand** l'utilisateur active l'action d'image,
**alors** l'aperçu s'ouvre avec le texte exact du verset sélectionné, sa référence et son code de traduction.

**Preuve** : test de composant qui monte `VerseActionBar` avec un verset connu et vérifie le texte, la référence et le code.

### AC-02 — Format story

**Étant donné** l'aperçu ouvert,
**quand** le format story est actif,
**alors** le cadre d'aperçu a un ratio 9:16 et le fichier exporté mesure 1080 × 1920 (ou les dimensions fixées par `VM-007-D2`).

**Preuve** : test unitaire du registre de format ; test navigateur qui lit les dimensions du fichier téléchargé.

### AC-03 — Fidélité du texte

**Étant donné** le verset LSG `Jean 3:16`,
**quand** l'aperçu est rendu,
**alors** le texte affiché est strictement identique au texte source du dépôt, hors guillemets typographiques ajoutés.

**Preuve** : comparaison caractère à caractère avec la source LSG, comme le fait déjà le test du verset du jour (`docs/design/VERSE-DU-JOUR.md:20-22`).

### AC-04 — Attribution

**Étant donné** une traduction dont la licence n'est pas `VERIFIED_FREE`,
**quand** l'aperçu est rendu,
**alors** la mention de licence est visible dans l'aperçu et dans le fichier exporté.

**Étant donné** une traduction `VERIFIED_FREE`,
**alors** le code de traduction reste visible, et aucune mention de licence superflue n'est ajoutée.

**Preuve** : test unitaire de `resolveVerseImageAttribution` (`src/components/bible/VerseActionBar.tsx:96-118`) et test de rendu.

### AC-05 — Fond et crédit

**Étant donné** le fond « Sobre »,
**alors** l'aperçu utilise les jetons du thème et aucun crédit photo.

**Étant donné** un fond photo dont le crédit est vérifié,
**alors** le crédit exact est affiché.

**Étant donné** un fond photo dont le crédit n'est pas vérifié,
**alors** aucun crédit inventé n'est affiché ; l'export reste local et le crédit est marqué « non vérifié ».

**Preuve** : test de composant avec un crédit connu et un crédit absent ; revue humaine de la provenance (`VM-007-D7`).

### AC-06 — Cinq états

**Étant donné** l'écran d'aperçu,
**quand** il est vide, en chargement, en erreur, en succès ou en limite,
**alors** chaque état est distinct, annoncé et propose une action pertinente.

**Preuve** : cinq tests de rendu, un par état, avec les textes attendus.

### AC-07 — Enregistrement réel

**Étant donné** un aperçu prêt,
**quand** l'utilisateur active « Enregistrer »,
**alors** le fichier est téléchargé et le message de succès n'apparaît qu'après le téléchargement.

**Étant donné** un double clic,
**alors** un seul téléchargement est déclenché.

**Preuve** : test de composant avec un espion sur la création du lien de téléchargement ; test navigateur avec l'événement `download`.

### AC-08 — Aucun réseau

**Étant donné** le mode mock,
**quand** l'aperçu et l'export sont utilisés,
**alors** aucune requête d'origine différente n'est émise et le garde-fou réseau reste silencieux.

**Preuve** : test navigateur qui écoute les requêtes ; `blockedRequests()` doit être vide (`src/dev/network-guard.ts:200-203`).

### AC-09 — Accessibilité

**Étant donné** l'écran d'aperçu,
**alors** :

- un seul `h1` est présent ;
- chaque commande a un nom accessible ;
- les cibles font au moins 24 px, 44 px sous `pointer: coarse`, 48 px sur Android ;
- le focus est visible et l'ordre de tabulation est logique ;
- Échap ferme le dialogue et rend le focus au déclencheur ;
- le contraste du texte sur le fond respecte 4,5:1 pour le corps et 3:1 pour le grand texte ;
- l'information n'est jamais portée par la couleur seule ;
- le mouvement réduit coupe les animations ;
- à 200 % de zoom, aucun texte n'est coupé et aucun défilement horizontal n'apparaît ;
- en RTL, la mise en page reste logique.

**Preuve** : tests de composant pour le focus et les noms ; preuve navigateur pour le zoom, le RTL, le contraste et le mouvement réduit.

### AC-10 — Thèmes

**Étant donné** le thème clair, le thème sombre et un thème photo,
**alors** l'aperçu reste lisible et aucun écran n'utilise de couleur littérale.

**Preuve** : preuve navigateur en clair et sombre ; `grep` des couleurs littérales dans les fichiers modifiés ; règle L01 (`AGENTS.md:61-64`).

### AC-11 — Non-régression de l'export carré

**Étant donné** l'export carré existant,
**quand** la story est livrée,
**alors** l'export carré produit toujours un fichier 1080 × 1080 et les tests existants restent verts.

**Preuve** : `tests/design/verse-action-bar-capsule.test.tsx` et tests de rendu existants.

### AC-12 — i18n

**Étant donné** un texte visible,
**alors** il passe par `t()` et possède au moins une clé française et une clé anglaise.

**Preuve** : `npm run i18n:audit` et revue des clés ajoutées. Aucune chaîne visible en dur (`docs/33-quality-gates.md:79-86`).

### AC-13 — Chargement sans saut

**Étant donné** un chargement de polices ou d'image,
**alors** le squelette occupe la forme de l'aperçu et le contenu ne saute pas à l'arrivée.

**Preuve** : test de rendu du squelette ; preuve navigateur avec observation du CLS, sans inventer de seuil non mesuré.

### AC-14 — Aucune promesse

**Étant donné** l'écran de succès,
**alors** il ne dit ni « Publié », ni « Partagé », ni « Envoyé » si l'action réelle est un téléchargement local.

**Preuve** : revue des chaînes ; test de rendu du message de succès.

---

## 6. Preuve navigateur exigée

**Aucune preuve n'est produite dans ce cycle.** La preuve ci-dessous est une condition de fin de story.

### 6.1 Commandes

```sh
npm run build:mock
npm run start
# ou, si le build est servi autrement :
npm run preview:mock
```

Le script de preuve devra être ajouté ou étendu après implémentation. Le script existant `scripts/design/audit-playbook-browser.cjs:1-9` couvre déjà le zoom 200 %, le clavier, le CLS, le balayage de largeurs et le contraste de la galerie ; il ne couvre pas la route du Moment. La story exige soit une route ajoutée à sa liste `PRIMARY_ROUTES`, soit un script dédié.

### 6.2 Matrice

| Axe | Valeurs |
| --- | --- |
| Largeur | 320, 390, 768, 1440, 1920 px |
| Hauteur | 844 px (mobile), 900 px (bureau) |
| Thème | clair, sombre |
| Mouvement | normal, réduit |
| Zoom | 100 %, 200 % |
| Langue | français (LTR), arabe (RTL) |
| Route | route d'aperçu avec `Jean 3:16` en LSG |

### 6.3 Assertions

- [ ] Un seul `h1`.
- [ ] Aucun débordement horizontal du document.
- [ ] Aucune `pageerror`, aucune erreur console non justifiée.
- [ ] Aucune requête d'origine différente.
- [ ] Texte du verset identique à la source.
- [ ] Référence et code de traduction visibles.
- [ ] Attribution visible si requise.
- [ ] Aperçu 9:16 non étiré.
- [ ] « Enregistrer » désactivé pendant l'export, réactivé après.
- [ ] Téléchargement d'un fichier 1080 × 1920.
- [ ] Échap ferme et rend le focus.
- [ ] Navigation clavier complète.
- [ ] Aucune animation de plus de 400 ms en mouvement réduit.
- [ ] Aucun texte coupé à 200 %.
- [ ] Mise en page RTL correcte.

### 6.4 Artefacts à archiver

- Captures mobile et bureau, clair et sombre.
- Captures mouvement réduit.
- JSON de résultats par largeur et par thème.
- Fichier exporté (PNG 1080 × 1920) avec dimensions vérifiées.
- Journal réseau vide de requêtes externes.
- Note des limites : Chromium uniquement, pas de VoiceOver/TalkBack, pas d'appareil physique, pas de certification WCAG globale.

### 6.5 Ce que la preuve ne prouve pas

- Le rendu natif iOS/Android.
- Les lecteurs d'écran réels.
- Toutes les traductions, tous les thèmes, toutes les langues.
- La conformité YouTube (aucune publication).
- La qualité artistique du rendu.

---

## 7. Tests automatisés exigés

| Fichier (à créer après gate) | Objet |
| --- | --- |
| `tests/unit/domains/verse-moment.test.ts` | Construction pure du `MomentSpec`, fidélité du texte, attribution, formats |
| `tests/design/verse-moment.test.tsx` | Aperçu, cinq états, focus, Échap, double soumission, succès |
| `tests/design/verse-moment-browser` (script ou spec Playwright) | Dimensions, zoom, RTL, réseau, contraste |

Les tests existants de `VerseActionBar` doivent rester verts : `tests/design/verse-action-bar-capsule.test.tsx`, `tests/design/verse-action-bar-contrast.test.tsx`, `tests/design/user-review-fixes.test.tsx`.

---

## 8. Tâches d'implémentation — non exécutées

Ces tâches sont listées pour rendre la story estimable. **Elles ne doivent pas être exécutées avant le gate.**

1. Ajouter le format `story` au registre `VERSE_IMAGE_FORMATS` (`src/components/bible/VerseActionBar.tsx:78-85`).
2. Extraire la construction du contenu dans une fonction pure testable, sans DOM.
3. Ajouter une règle CSS d'aperçu 9:16 qui lit `data-format` (`src/styles/globals.css:4009-4010`).
4. Adapter la mise en page Canvas verticale : marges, taille de police, nombre de lignes, pied d'attribution.
5. Ajouter le choix de format si `VM-007-D2` le demande.
6. Ajouter les cinq états et les textes i18n FR/EN.
7. Ajouter les tests unitaires, de composant et la preuve navigateur.
8. Mettre à jour `docs/design/APPLICATION-PLAYBOOK.md` avec les preuves réelles.
9. Ne pas toucher au moteur FSRS, à la mémorisation, à la révision, à la famille, aux migrations ou aux secrets.

---

## 9. Risques de la story

| Risque | Gravité | Réduction |
| --- | --- | --- |
| Le format story est visuellement mauvais (texte trop long, marges) | Moyen | Maquette textuelle, tests de limites, revue visuelle |
| Le crédit photo est faux | Élevé | `VM-007-D7` avant export |
| Le texte est tronqué silencieusement | Élevé | Test de fidélité, refus explicite au-delà de la limite |
| Le succès est annoncé avant le téléchargement | Élevé | Test de l'ordre des opérations |
| L'export carré régresse | Moyen | Tests existants conservés |
| La story dérive vers la vidéo ou YouTube | **Bloquant** | Périmètre explicite, revue de branche |

---

## 10. Definition of Done

- [ ] Tous les critères d'acceptation sont prouvés.
- [ ] Les tests unitaires, de composant et navigateur passent.
- [ ] `npm run typecheck`, lint ciblé et `npm run build:mock` passent.
- [ ] La preuve navigateur est archivée avec ses limites.
- [ ] Aucune requête externe, aucun secret, aucun backend.
- [ ] Aucune migration, aucun changement de données.
- [ ] Aucune promesse produit non tenue.
- [ ] La documentation de la story et du playbook est à jour.
- [ ] Le gate `VM-007` est référencé comme franchi dans `evidence/gate-vm-007.md`.

---

## 11. Statut

**BLOQUÉE PAR `VM-007`.**

La story ne peut pas passer en `in_progress` tant que la checklist de `evidence/gate-vm-007.md` n'est pas remplie et signée. Un agent ne peut pas signer ce gate à la place d'un humain.
