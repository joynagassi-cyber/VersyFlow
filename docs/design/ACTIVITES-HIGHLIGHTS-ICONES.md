# Activités & Données — highlights, collections et icônes

Ce document décrit l’écran **Activités & Données personnelles** (`/settings/data`),
les métadonnées des surlignages, la liste des collections et les libellés du
bureau. Il met à jour les limites notées après la livraison de la PR #41.

## 1. Sections de la page

| Section                  | Contenu                                  | Ancre                  |
| ------------------------ | ---------------------------------------- | ---------------------- |
| **Mes highlights**       | Versets surlignés en citations           | `#highlights-heading`  |
| **Mes tags sémantiques** | Concepts personnels et leurs références  | `#tags-heading`        |
| **Collections**          | Collections locales et nombre de versets | `#collections-heading` |
| **Mes activités**        | Statistiques et historique des révisions | `#activities-heading`  |

L’état de la démo (`DemoModePanel`) reste en bas : il informe, il ne pilote
rien. Une section peut être vide ou illisible sans faire disparaître les autres.
Les erreurs de lecture des collections ne sont pas présentées comme une liste
vide.

## 2. Métadonnées des surlignages

Le store conserve toujours `marks` (clé de verset → couleur) afin que le lecteur
et ses compteurs gardent le même contrat. Le format v3 ajoute `details`, avec
une entrée par nouveau surlignage :

```ts
{
  createdAt: 1700000000000, // millisecondes Unix
  translationId: 'lsg',
}
```

La barre d’action du lecteur transmet la traduction active lors de la création.
Changer la couleur d’un surlignage existant ne remet pas sa date à zéro ; le
retirer efface aussi ses métadonnées. Les formats v1 (tableau de clés) et v2
(couleurs) restent lisibles.

Les anciennes données v1/v2 ne contiennent ni date ni traduction d’origine. Le
code ne reconstitue pas ces valeurs à partir de l’ordre des clés. Ces entrées
restent sans date affichée et leur texte utilise la traduction active, sans la
présenter comme traduction d’origine. À partir du format v3, la citation relit
le texte dans la traduction enregistrée. Si ce texte n’est pas livré, la
référence, la couleur et les actions restent disponibles.

Les éléments horodatés sont triés par date décroissante. Les anciens éléments
sans date suivent dans l’ordre d’insertion inverse. Les dates sont formatées
avec `Intl.DateTimeFormat` dans la langue de l’interface.

### Chargement progressif

La page lit 60 citations par lot et propose **Plus** lorsqu’il en reste. Il n’y
a plus de plafond global. Les textes sont regroupés par traduction, livre et
chapitre ; un chapitre déjà lu n’est pas relu lors de l’ouverture du lot suivant.

## 3. Anatomie d’une citation

```text
┃ Car Dieu a tant aimé le monde qu'il a donné son Fils unique, …
┃
┃ ● Jean 3:16   Or doux   LSG   Enregistré · date et heure localisées
┃                         [Ouvrir le verset] [Retirer]
```

- **barre verticale** de 4 px, `border-inline-start`, teinte franche (`--hl`) ;
- **lavis** translucide (`--hl-wash`) pour laisser traverser le thème ;
- **texte en serif** (`.bible-text`) et `dir="auto"` ;
- **référence et nom de couleur**, la couleur n’étant jamais l’unique signal ;
- **abréviation de la traduction du texte affiché** ;
- **date** uniquement si elle a été enregistrée ;
- actions directes **Ouvrir le verset** et **Retirer**.

La couleur vient de `data-hl="<teinte>"`, déjà définie dans `globals.css` ;
aucune valeur hexadécimale n’est écrite dans le composant. Le lavis et la barre
restent logiques en RTL.

Les libellés réutilisent des clés existantes, notamment `common.saved`,
`common.remove`, `semantic.openVerse`, `settingsPolish.more` et les clés de
couleur. Aucune clé i18n nouvelle n’a été ajoutée ; le contrat de complétude
des 45 locales reste inchangé.

## 4. Collections

La page partage le schéma et le lecteur de stockage avec `/collections`. Chaque
ligne donne le nom de la collection et le nombre de références (`verses.length`).
Elle ouvre `/collections?collection=<id>`, qui développe la collection demandée.
La création et la modification restent sur l’écran Collections.

La clé reste locale à l’appareil : `versyflow:collections`. Une erreur de JSON
ou de lecture produit un état réessayable ; elle n’est pas assimilée à « aucune
collection ».

## 5. Icône par destination

La règle de `tests/design/activity-highlights-and-icons.test.ts` reste en place :
dans les lignes d’un même écran, deux destinations ne partagent pas d’icône, et
les rôles communs gardent le même signe d’un écran à l’autre.

| Destination                  | Icône            | Où                                |
| ---------------------------- | ---------------- | --------------------------------- |
| Réglages (`/tabs/settings`)  | `Settings01`     | rail, menu, onglet mobile, hub    |
| Langue de l’interface        | `Languages`      | onglet + hub                      |
| Pages visibles & menu        | `LayoutGrid`     | onglet + hub                      |
| Session de mémorisation      | `Timer01`        | onglet + hub                      |
| Rappels                      | `Notification01` | onglet + hub                      |
| Thèmes d’image               | `Image01`        | hub                               |
| Collections                  | `Layers01`       | hub + section Activités & Données |
| Activités, tags & highlights | `ListChecks`     | hub                               |

## 6. En-tête de bureau des réglages

`/settings` conserve **Tous les réglages**. Les sous-pages affichent le titre de
leur destination (données, langue, session, rappels, apparence, thèmes, navigation,
à propos, sauvegarde, confidentialité et traductions). Les clés existantes des
en-têtes sont réutilisées ; une route inconnue sous `/settings` retombe sur le
libellé du hub.

## 7. Vérifications

- `tests/unit/hooks/use-highlighted-verses.test.tsx` — traduction d’origine,
  ordre par date, fallback des anciennes données et lot au-delà de 60 ;
- `tests/design/bible-selection-highlight.test.tsx` — lecture v1/v2/v3,
  création et retrait des métadonnées ;
- `tests/design/settings-data-screen.test.tsx` — retrait direct, navigation vers
  une collection et bouton du lot suivant ;
- `tests/design/remaining-collections.test.tsx` — ouverture par identifiant ;
- `tests/unit/hooks/use-local-collections.test.tsx` — lecture, erreur, reprise et
  mise à jour locale ;
- `tests/unit/shells/desktop-header-labels.test.ts` — titres des sous-pages ;
- `tests/design/activity-highlights-and-icons.test.ts` — structure, clés i18n et
  contrats de design.

Dans le bac à sable courant, `/tmp/al2023/lib` est absent et aucun Chromium
système n’est installé. Aucune nouvelle capture n’a donc été produite ; les
captures qa32–qa34 documentent l’état antérieur, pas ces changements.
