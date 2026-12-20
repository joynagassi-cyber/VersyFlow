# Gate VM-007 — Décisions humaines à valider

**Gate** : `VM-007`.
**Statut** : **NON FRANCHI**.
**Date d'ouverture** : 2026-12-19.
**Commit de référence** : `3eeb6cccddfb6991e47a40644ba514b406f8ca9c`.
**Propriétaire** : humain (à désigner). **Aucun agent ne peut signer ce gate.**
**Portée** : définition produit, conformité YouTube, licences, provenance des images, consentement, accessibilité, modèle de données.

---

## 1. Pourquoi ce gate existe

Le cycle Verse Moments a été demandé comme un **premier cycle BMad UX + architecture, sans implémentation produit**. La validation des ADR et de la conformité YouTube n'est pas franchie. Ce gate rend explicites les décisions qui manquent, afin qu'aucune story ne soit implémentée sur une hypothèse déguisée en certitude.

Ce que le gate bloque :

- toute modification de `app/`, `src/`, `public/`, des migrations ou des secrets ;
- toute story Verse Moments, y compris `stories/STORY-01.md` ;
- toute publication, tout upload, tout compte YouTube ;
- toute promesse de format, de licence ou de résultat.

Ce que le gate ne bloque pas :

- la lecture du dépôt ;
- la rédaction de documentation ;
- la préparation de maquettes textuelles ;
- la présente checklist.

---

## 2. Preuves d'absence

Les commandes ci-dessous ont été exécutées à la racine du dépôt, le 2026-12-19, sur `3eeb6cc`.

| # | Commande | Résultat | Interprétation |
| --- | --- | --- | --- |
| A1 | `grep -ril "verse[ -]*moments\|versemoment" --include='*.md' --include='*.ts' --include='*.tsx' --include='*.json' --include='*.yml' --include='*.yaml' . \| grep -v node_modules \| wc -l` | `0` | Aucune spec, aucun code, aucune mention Verse Moments |
| A2 | `find . -path ./node_modules -prune -o -iname '*verse*moment*' -print \| wc -l` | `0` | Aucun fichier nommé Verse Moment |
| A3 | `grep -ril "youtube" --include='*.md' --include='*.ts' --include='*.tsx' --include='*.json' . \| grep -v node_modules` | `./.agents/skills/modern-web-guidance/guides/privacy/privacy.md` | Aucune note de conformité YouTube produit ; seul un guide générique |
| A4 | `find . -path ./node_modules -prune -o -type f -iname '*adr*' -print` | `./docs/artwork/themes-avant-apres-cadrage.jpg` | Aucun fichier ADR nommé ; le registre réel est `docs/ARCHITECTURE_DECISION_RECORDS.md` |
| A5 | `ls -d versyflow_bmad_output/epic-memorization` | `No such file or directory` | Le dossier de référence annoncé n'existe pas |
| A6 | `find versyflow_bmad_output -maxdepth 1 -mindepth 1 -type d -printf '%f\n' \| sort` | `A-Product-Brief`, `B-Trigger-Map`, `C-UX-Scenarios`, `D-Design-System`, `_progress`, `implementation-artifacts` | Le format de référence utilisé est `implementation-artifacts/epic-family-context.md` |
| A7 | `node -e` sur `package.json`, filtre `ffmpeg\|youtube\|googleapis\|video\|media\|canvas\|html2canvas\|jspdf\|webcodecs` | `(aucune)` | Aucun pipeline vidéo ou YouTube |
| A8 | `find public assets -type f \( -iname '*.mp3' -o -iname '*.wav' -o -iname '*.m4a' -o -iname '*.ogg' -o -iname '*.aac' \) \| wc -l` | `0` | Aucun actif audio |
| A9 | `find public assets -type f \( -iname '*.mp4' -o -iname '*.webm' -o -iname '*.mov' \) \| wc -l` | `0` | Aucun actif vidéo |
| A10 | `find public/themes -type f \| wc -l` | `138` | Des visuels de thème sont présents dans ce clone |
| A11 | `find tests -name '*.test.ts*' \| wc -l` | `296` | L'outillage de test existe |
| A12 | `git ls-files public/themes \| wc -l` | `138` | Les visuels sont versionnés ; `docs/design/design-tokens.md:127-128` affirme l'inverse et est obsolète |

**Conséquence :** la spec Verse Moments, les ADR Verse Moments et les notes de conformité YouTube sont **absents du dépôt**. S'ils existent hors dépôt, ils doivent être fournis avant la revue. Ce dossier ne les remplace pas.

---

## 3. Checklist des décisions

Chaque décision est ouverte. Les sous-identifiants `D1` à `D13` sont proposés pour la revue ; ils ne préexistent pas dans le dépôt. La colonne « Source » indique ce que le dépôt permet d'affirmer ; elle ne tranche pas la décision.

### D1 — Définition d'un Moment

| Champ | Valeur |
| --- | --- |
| **Question** | Qu'est-ce qu'un Moment : une image, une vidéo, un objet publié, ou plusieurs de ces formes ? |
| **Pourquoi** | Aucune définition n'existe dans le dépôt. Toute story dépend de cette réponse. |
| **Ce que le dépôt dit** | Un export d'image carré existe (`src/components/bible/VerseActionBar.tsx:75-87`, `:560-715`). Le format `story` est prévu mais non livré (`:75-76`). Aucune vidéo, aucun YouTube. |
| **Ce qui manque** | Une définition positive et négative, écrite et datée. |
| **Options** | H1 image story ; H2 vidéo locale ; H2 vidéo publiée ; autre. |
| **Décision** | ☐ H1 ☐ H2 locale ☐ H2 publiée ☐ Autre : ____________________ |
| **Statut** | **Ouvert** |

### D2 — Format(s) cible(s)

| Champ | Valeur |
| --- | --- |
| **Question** | Quels formats sont couverts : 9:16, 1:1, 16:9, plusieurs ? Quelles dimensions, quel type de fichier ? |
| **Pourquoi** | Le registre ne contient que `square` 1080 × 1080 (`src/components/bible/VerseActionBar.tsx:78-85`). L'aperçu CSS est carré (`src/styles/globals.css:4009-4010`). |
| **Ce que le dépôt dit** | `story` 1080 × 1920 est déclaré extensible (`src/components/bible/VerseActionBar.tsx:75-76`) ; le résolveur de fond connaît `story` (`src/components/bible/verse-image-backgrounds.ts:118-126`). |
| **Ce qui manque** | Une décision de format, de type de fichier et de qualité. |
| **Décision** | Formats : ____________________ · Type : ____________________ |
| **Statut** | **Ouvert** |

### D3 — Périmètre YouTube

| Champ | Valeur |
| --- | --- |
| **Question** | YouTube est-il dans le périmètre : aucun, lien de partage, upload, chaîne, série ? |
| **Pourquoi** | Aucune note YouTube n'existe. Le dépôt est frontend-only (`AGENTS.md:25-32`). |
| **Ce que le dépôt dit** | Aucune dépendance YouTube, aucun actif vidéo, aucune note de conformité. Le mode mock bloque les requêtes externes (`src/dev/network-guard.ts:114-128`). |
| **Ce qui manque** | Une décision de périmètre et un propriétaire de compte/canal. |
| **Décision** | ☐ Aucun ☐ Lien de partage ☐ Upload ☐ Chaîne ☐ Autre : ____________________ |
| **Statut** | **Ouvert** |

### D4 — Conformité YouTube

| Champ | Valeur |
| --- | --- |
| **Question** | Qui vérifie les Conditions d'utilisation de YouTube, les Developer Policies, les quotas, les formats, la modération et les contenus interdits ? |
| **Pourquoi** | Une publication sans revue expose le produit et l'utilisateur. |
| **Ce que le dépôt dit** | Rien. Aucune note, aucun responsable, aucune procédure. |
| **Ce qui manque** | Une revue humaine documentée, avec date, périmètre et décisions. |
| **Décision** | Responsable : ____________________ · Date : __________ · Références : ____________________ |
| **Statut** | **Ouvert** |

### D5 — Authentification et secrets

| Champ | Valeur |
| --- | --- |
| **Question** | Si un upload est autorisé, où vivent l'authentification et le secret ? |
| **Pourquoi** | `AGENTS.md:32` établit qu'aucun secret n'est requis côté client. Un OAuth YouTube exigerait un secret et un stockage de jetons. |
| **Ce que le dépôt dit** | Aucun backend, aucun secret requis, garde-fou réseau en mock (`AGENTS.md:25-32`, `src/dev/network-guard.ts:114-128`). |
| **Ce qui manque** | Une décision de backend ou un renoncement à l'upload. |
| **Décision** | ☐ Aucun upload ☐ Backend dédié ☐ Service intermédiaire ☐ Autre : ____________________ |
| **Statut** | **Ouvert** |

### D6 — Licences des traductions

| Champ | Valeur |
| --- | --- |
| **Question** | Quelles traductions peuvent être exportées et publiées ? |
| **Pourquoi** | Une traduction `LICENSE_REQUIRED` ne peut pas être publiée sans autorisation. |
| **Ce que le dépôt dit** | LSG `VERIFIED_FREE` et livrée ; KJV et Ostervald `VERIFIED_FREE` mais non livrées ; Darby `LICENSE_REQUIRED` (`src/domains/bible/registry.ts:218-270`). 39 entrées, 38 `VERIFIED_FREE`, Darby en `LICENSE_REQUIRED` (`docs/bible/SOURCES-TRADUCTIONS.md:55`). |
| **Ce qui manque** | Une règle d'export et une règle d'attribution. |
| **Décision** | Export autorisé pour : ____________________ · Attribution : ____________________ |
| **Statut** | **Ouvert** |

### D7 — Provenance et crédit des images

| Champ | Valeur |
| --- | --- |
| **Question** | D'où viennent les visuels de fond, et quel crédit exact afficher ? |
| **Pourquoi** | Le dépôt contient deux provenances contradictoires. Un crédit faux est un risque juridique et de confiance. |
| **Ce que le dépôt dit** | `docs/design/photo-themes.md:7-17` : lot « régénéré intégralement par génération d'images ». `docs/design/theme-provenance.json:4-7` : « authentic optical photography », « Unsplash License ». `src/components/bible/verse-image-backgrounds.ts:59` : crédit `${entry.name} · Unsplash`. Une URL Unsplash directe est aussi acceptée (`src/components/bible/verse-image-backgrounds.ts:79-116`, `src/components/bible/VerseActionBar.tsx:1362-1374`) et charge une image distante en mode live. |
| **Ce qui manque** | Une vérification actif par actif et une règle de crédit. |
| **Décision** | Provenance vérifiée : ☐ oui ☐ non · Crédit : ____________________ |
| **Statut** | **Ouvert** |

### D8 — Droits audio

| Champ | Valeur |
| --- | --- |
| **Question** | Si une vidéo est produite, y a-t-il une musique, une voix ou un effet sonore ? Sous quelle licence ? |
| **Pourquoi** | Aucun actif audio n'existe ; une musique « libre de droits » n'est pas automatiquement libre pour tous les usages. |
| **Ce que le dépôt dit** | 0 fichier audio, aucune dépendance audio. |
| **Ce qui manque** | Une décision « aucun audio » ou une licence vérifiée. |
| **Décision** | ☐ Aucun audio ☐ Audio licencié : ____________________ |
| **Statut** | **Ouvert** |

### D9 — Consentement, données et mineurs

| Champ | Valeur |
| --- | --- |
| **Question** | Quelles données quittent l'appareil ? Quel consentement ? Quelle conservation ? Quid des profils familiaux et des mineurs ? |
| **Pourquoi** | Un export local ne transmet rien ; un upload transmet du contenu, potentiellement lié à un enfant. |
| **Ce que le dépôt dit** | Profils familiaux existants (`src/domains/learner-profile`, `src/domains/family`). Consentement jamais pré-coché (`AGENTS.md:86-88`, K01). |
| **Ce qui manque** | Une politique de consentement, de conservation et de suppression. |
| **Décision** | Consentement : ____________________ · Conservation : ____________________ · Mineurs : ____________________ |
| **Statut** | **Ouvert** |

### D10 — Accessibilité

| Champ | Valeur |
| --- | --- |
| **Question** | Quel est le contrat d'accessibilité : alternative textuelle, sous-titres, transcription, contraste, mouvement réduit, zoom, RTL ? |
| **Pourquoi** | Une image ou une vidéo exportée n'est pas accessible par elle-même. |
| **Ce que le dépôt dit** | Règles d'écran : un `h1`, cibles 24/44/48 px, contraste 4,5:1, focus, Échap, mouvement réduit, zoom 200 % (`AGENTS.md:44-84`). Aucune règle vidéo. |
| **Ce qui manque** | Une décision pour l'alternative textuelle et, si H2, pour les sous-titres et la transcription. |
| **Décision** | Alternative : ____________________ · Sous-titres : ____________________ · Transcription : ____________________ |
| **Statut** | **Ouvert** |

### D11 — Modèle de données et migration

| Champ | Valeur |
| --- | --- |
| **Question** | Un Moment est-il persisté ? Si oui, avec quel modèle, quelle clé, quelle migration ? |
| **Pourquoi** | Le dépôt est local et possède déjà des migrations (`src/infrastructure/migration/`) ; toute nouvelle donnée doit être décidée. |
| **Ce que le dépôt dit** | Ports existants (`src/infrastructure/repository/ports.ts:1-11`), mode mock (`src/dev/mode.ts:1-22`), export JSON de sauvegarde (`app/settings/backup.tsx:45-55`). Aucun modèle Moment. |
| **Ce qui manque** | Une décision « éphémère » ou « persisté », et si persisté, un ADR et une migration. |
| **Décision** | ☐ Éphémère ☐ Persisté : ____________________ · Migration : ☐ aucune ☐ oui : ____________________ |
| **Statut** | **Ouvert** |

### D12 — Critères de succès et d'arrêt

| Champ | Valeur |
| --- | --- |
| **Question** | Qu'est-ce qui prouve que Verse Moments vaut la peine ? Qu'est-ce qui l'arrête ? |
| **Pourquoi** | Aucun chiffre ne doit être inventé (`AGENTS.md:86-88`, K02). |
| **Ce que le dépôt dit** | Aucun objectif Verse Moments. |
| **Ce qui manque** | Des critères mesurables, avec source et date, ou une décision explicite de ne pas en fixer. |
| **Décision** | Succès : ____________________ · Arrêt : ____________________ |
| **Statut** | **Ouvert** |

### D13 — Marque, canal et modération

| Champ | Valeur |
| --- | --- |
| **Question** | Si une publication existe, quelle identité de marque, quel canal, quelle modération, quel support ? |
| **Pourquoi** | Une publication engage la marque et crée des obligations de réponse. |
| **Ce que le dépôt dit** | Aucune identité de canal, aucune procédure de modération. |
| **Ce qui manque** | Une décision de marque et de responsabilité. |
| **Décision** | Marque : ____________________ · Canal : ____________________ · Modération : ____________________ |
| **Statut** | **Ouvert** |

---

## 4. Synthèse du gate

| Décision | Statut | Bloquante pour |
| --- | --- | --- |
| D1 Définition | Ouvert | Toute story |
| D2 Format | Ouvert | `STORY-01` |
| D3 Périmètre YouTube | Ouvert | Toute publication |
| D4 Conformité YouTube | Ouvert | Toute publication |
| D5 Authentification/secrets | Ouvert | Toute publication |
| D6 Licences traductions | Ouvert | Tout export |
| D7 Provenance images | Ouvert | Tout export avec photo |
| D8 Droits audio | Ouvert | Toute vidéo |
| D9 Consentement/données | Ouvert | Toute publication |
| D10 Accessibilité | Ouvert | `STORY-01` |
| D11 Données/migration | Ouvert | Toute persistance |
| D12 Succès/arrêt | Ouvert | Toute priorisation |
| D13 Marque/canal/modération | Ouvert | Toute publication |

**Aucune décision n'est validée. Le gate reste NON FRANCHI.**

---

## 5. Questions ouvertes

1. La spec Verse Moments existe-t-elle hors du dépôt ? Si oui, où et quelle version ?
2. Les notes ADR Verse Moments existent-elles hors du dépôt ? Si oui, où et quelle version ?
3. Les notes de conformité YouTube existent-elles hors du dépôt ? Si oui, qui les porte ?
4. Le produit veut-il une image, une vidéo, ou les deux ?
5. Le format story est-il le seul format, ou faut-il aussi 1:1 et 16:9 ?
6. Le Moment doit-il être conservé dans l'application, ou seulement téléchargé ?
7. Qui possède le compte YouTube si une publication est décidée ?
8. Quel niveau d'accès OAuth est nécessaire, et où vit le secret ?
9. Les visuels de fond sont-ils générés, photographiés, ou empruntés ? Quel crédit exact ?
10. Les profils familiaux et les mineurs peuvent-ils créer ou publier un Moment ?
11. Que doit-il se passer hors ligne ? Le cœur est offline-first (`docs/28-constitution.md:50-53`), mais un upload ne l'est pas.
12. Quelles traductions sont autorisées à l'export ? Darby est `LICENSE_REQUIRED` (`src/domains/bible/registry.ts:261-270`).
13. Une vidéo doit-elle avoir des sous-titres et une transcription ? Qui les produit ?
14. Quels critères mesurent le succès, avec quelle source et quelle date ?
15. Qui signe ce gate, et à quelle date ?

---

## 6. Sign-off

| Rôle | Nom | Décision | Date | Signature |
| --- | --- | --- | --- | --- |
| Propriétaire produit | ____________________ | ☐ Approuve ☐ Refuse ☐ Diffère | __________ | __________ |
| Responsable architecture | ____________________ | ☐ Approuve ☐ Refuse ☐ Diffère | __________ | __________ |
| Responsable conformité/licences | ____________________ | ☐ Approuve ☐ Refuse ☐ Diffère | __________ | __________ |
| Responsable accessibilité | ____________________ | ☐ Approuve ☐ Refuse ☐ Diffère | __________ | __________ |

**Le gate n'est franchi que lorsque toutes les décisions bloquantes sont renseignées, datées et signées.**

---

## 7. Ce que ce gate ne valide pas

- La conformité YouTube : aucune revue n'a été faite.
- La licence des images : la provenance est contradictoire.
- La définition produit : elle est absente.
- L'architecture : elle est proposée, pas acceptée.
- L'accessibilité : aucun test réel n'a été exécuté.
- Les performances : aucune mesure n'a été faite.
- La sécurité : aucun audit n'a été fait.
- Le marché, la demande ou le revenu : aucune donnée.

---

## 8. Mise à jour de ce document

Pour franchir le gate :

1. Remplir chaque décision `D1` à `D13` avec une réponse explicite.
2. Citer la source de chaque réponse (document, ticket, décision datée).
3. Signer le tableau §6.
4. Mettre à jour `stories/STORY-01.md` : la story ne passe à `in_progress` qu'après signature.
5. Consigner la date de franchissement dans `00-cycle-brief.md` §6.

Tant que ces étapes ne sont pas faites, le statut reste **NON FRANCHI**.
