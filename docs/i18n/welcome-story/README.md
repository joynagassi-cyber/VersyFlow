# Récit d’accueil — file de relecture

`welcomeStory` est le seul contenu narratif de l’application livré en **fr** et **en**.
Ses 81 chaînes ne sont pas enregistrées dans i18next : `structural-completion`
exige que chaque clé anglaise existe dans les 45 langues, et recopier l’anglais
pour remplir les 43 autres ne serait pas une traduction.

En attendant, `src/components/onboarding/welcome-copy.ts` lit la copie dans le
dictionnaire **en** pour toute interface non francophone, avec l’anglais en
repli — la politique que i18next applique déjà à toute clé absente. Plus aucun
français codé en dur ne s’affiche dans une interface arabe, hindi ou swahili.

## Ce que contient ce dossier

Une file par langue cible (`queue-<code>.json`), générée depuis l’anglais :

- `source` : le texte anglais de référence ;
- `translation` : vide, à remplir par le traducteur ;
- `placeholders` : variables `{{…}}` à conserver telles quelles (aucune aujourd’hui) ;
- `review` : `untranslated` → `approved` après relecture native ;
- `reviewer` : identité du relecteur, à ajouter avec l’approbation.

Aucun de ces fichiers n’est importé par l’application. **Une file remplie n’est
pas une traduction approuvée.**

## Remettre une langue

```sh
# 1. Traduire queue-ar.json en contexte (le récit est lu à voix haute dans une
#    séquence animée : phrases courtes, pas de jargon).
# 2. Vérifier sans écrire :
node scripts/i18n/apply-welcome-story.cjs queue-ar.json
# 3. Écrire le dictionnaire après relecture native :
node scripts/i18n/apply-welcome-story.cjs --write queue-ar.json
```

L’import refuse une traduction vide, une clé manquante ou inconnue, une variable
modifiée, une entrée non approuvée, ou une copie de l’anglais sans
`identicalSourceApproved: true`. Un dictionnaire qui contient déjà `welcomeStory`
est refusé : une traduction existante se corrige par une modification de code
relue, pas par écrasement.

## Après les 43 langues

Quand toutes les langues portent le récit, deux changements de code deviennent
possibles — et souhaitables :

1. enregistrer `welcomeStory` dans `NAMESPACES` (`src/i18n/i18next-init.ts`) ;
2. remplacer `welcome-copy.ts` par `t('welcomeStory.…')` : `structural-completion`
   vérifie alors réellement la présence des 81 chaînes dans les 45 langues.

Le script d’import affiche l’état (`n/43 langues complètes`) à chaque exécution.

## Régénérer les files

```sh
node scripts/i18n/export-welcome-story.cjs            # les 43 langues
node scripts/i18n/export-welcome-story.cjs --locale ar
```

L’export n’écrase jamais une file existante (`flag: 'wx'`) : il peut contenir le
travail d’un traducteur.
