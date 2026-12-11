# Activités & Données — citations surlignées, tags, icônes

Ce document décrit deux corrections livrées ensemble : la page **Activités &
Données personnelles** (`/settings/data`) et l'**icône de chaque destination**
des réglages. Il note aussi ce que le code ne fait pas encore.

## 1. Ce que montrait la page

Un compteur — « 3 versets en highlight » — et trois liens. La donnée existait
déjà (`highlight-store` : clé de verset → teinte, 34 couleurs), mais aucun
écran ne la relisait. Un compteur ne se relit pas.

## 2. Trois sections, qui ne se confondent pas

| Section                  | Contenu                                                | Ancre                 |
| ------------------------ | ------------------------------------------------------ | --------------------- |
| **Mes highlights**       | chaque verset surligné, en citation                    | `#highlights-heading` |
| **Mes tags sémantiques** | les concepts posés par l'utilisateur et leurs versets  | `#tags-heading`       |
| **Mes activités**        | statistiques, historique de révision (écrans de suivi) | `#activities-heading` |

L'état de la démo (`DemoModePanel`) passe en bas : il informe, il ne pilote
rien. Chaque section peut être vide sans que la suivante disparaisse ; les
états vides expliquent l'action qui remplit la section (« Surligner »,
« Taguer »).

## 3. Anatomie d'une citation

```
┃ Car Dieu a tant aimé le monde qu'il a donné son Fils unique, …
┃
┃ ● Jean 3:16   Or doux                [Ouvrir le verset]
```

- **barre verticale** de 4 px, `border-inline-start`, teinte franche
  (`--hl`) : c'est le surlignage lui-même ;
- **lavis** très dilué (`--hl-wash` à 62 % de son opacité) pour que la photo
  ou le dégradé du thème traverse la citation sans nuire au texte ;
- **texte en serif** (`.bible-text`), donc à la taille de lecture choisie par
  l'utilisateur, `dir="auto"` (une citation française dans une interface RTL
  reste lisible) ;
- **référence écrite** (`formatVerseKey`) + **nom de la teinte** : la couleur
  n'est jamais la seule information ;
- **lien « Ouvrir le verset »** vers `/bible/explorer/:bookId/:chapter`.

La couleur vient de `data-hl="<teinte>"`, déjà défini dans `globals.css` :
aucune valeur hexadécimale n'est écrite dans le composant, et le bloc rend la
même teinte en clair, en sombre et sur thème image.

### Lecture du texte

`useHighlightedVerses` regroupe les clés par chapitre puis appelle
`loadBibleChapter` **une fois par chapitre** (pas une fois par verset). Les
alias USFM (`jhn`) sont ramenés aux identifiants du corpus (`joh`) avant
lecture. Un chapitre absent de la traduction laisse la citation avec sa barre,
sa référence, sa teinte et son lien : aucune phrase inventée ne remplace le
texte.

Plafond : 60 clés relues, les plus récentes d'abord (ordre d'insertion de
`marks`). Aucun bouton « afficher plus » : toutes les citations présentes sont
montrées.

Le texte est lu dans la **traduction active**, pas dans celle où le verset a
été surligné : le store ne mémorise pas la traduction d'origine. C'est une
limite du modèle de données, pas un choix d'affichage.

### Aucune clé i18n nouvelle

Le contrat de complétude (`tests/unit/i18n/structural-completion.test.ts`)
exige que chaque clé du dictionnaire anglais existe dans les 45 locales. La
page n'ajoute donc aucune clé : elle réutilise `settings.dataHighlights`,
`settings.dataHighlightsCount`, `settings.dataSemanticTags`,
`semantic.myConceptsEmpty`, `semantic.openVerse`, `semantic.title`,
`common.navBible`, `common.loading`. Un test vérifie que toute clé `t('…')`
des deux fichiers existe bien dans le dictionnaire anglais. C'est aussi
pourquoi le nombre de versets d'un tag est écrit en références (deux puis
`+n`) plutôt qu'en « n versets » : la clé existante `bible.selectionCount`
n'a pas de forme singulière dans les 45 locales.

## 4. Une icône par destination

Le curseur (`SlidersHorizontal`) servait à la fois à « Langue de l'interface »
et à « Ouvrir les réglages complets », et se retrouvait sur l'entrée
« Réglages » du rail : trois destinations, un seul signe. La grille
(`LayoutGrid`) servait à « Pages visibles & menu » et à « Session ».

| Destination                  | Icône                     | Où                                                                         |
| ---------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| Réglages (`/tabs/settings`)  | `Settings01` (engrenage)  | rail, menu hamburger, barre mobile, ligne « Ouvrir les réglages complets » |
| Langue de l'interface        | `Languages`               | onglet + hub                                                               |
| Pages visibles & menu        | `LayoutGrid`              | onglet + hub                                                               |
| Session de mémorisation      | `Timer01` (chronomètre)   | onglet + hub                                                               |
| Rappels                      | `Notification01` (cloche) | onglet + hub                                                               |
| Thèmes d'image               | `Image01`                 | hub                                                                        |
| Collections                  | `Layers01`                | hub « Données »                                                            |
| Activités, tags & highlights | `ListChecks`              | hub                                                                        |

Règle tenue par `tests/design/activity-highlights-and-icons.test.ts` : dans les
lignes d'un même écran, deux destinations n'ont jamais la même icône, et les
rôles communs (langue, session, rappels) portent le même signe d'un écran à
l'autre.

## 5. Vérifications

- `tests/unit/hooks/use-highlighted-verses.test.tsx` — une lecture par
  chapitre, normalisation USFM, chapitre absent, ordre (récent d'abord).
- `tests/design/activity-highlights-and-icons.test.ts` — sections, citation,
  barre `--hl`, carte des icônes.
- Captures `artifacts/visuel/phase6/qa32…qa34` (démo, clair, thème image
  `gri-onde-soie`, mobile 390 px, état vide, huit surlignages).
- `npm run playbook:audit` : 42 PASS · 10 PARTIAL · 0 FAIL ; système 6 PASS.

## 6. Limites connues

- **Pas d'horodatage** : l'ordre est celui de l'insertion dans `marks`, pas
  une date. Aucune date n'est affichée.
- **Pas de suppression sur place** : retirer un surlignage se fait dans le
  lecteur. La page ne propose pas encore l'action inverse.
- Les sections **Collections** n'ont pas de liste ici : elles vivent sur
  `/collections`, accessible depuis l'onglet « Données » de `/tabs/settings`.
