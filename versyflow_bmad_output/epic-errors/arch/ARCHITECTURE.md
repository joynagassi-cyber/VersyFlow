# Architecture — Titre de la page 404

## Flux

```
NotFoundScreen
  → useTranslation().t('notFound.title')
  → useEffect : document.title = `${titre} — VersyFlow`
  → cleanup : document.title = previous
```

## Décision ERROR-ADR-01 — Titre posé par l'écran 404

L'écran 404 est le seul écran qui doit annoncer une erreur de route. Il pose le titre dans un effet et restaure le titre précédent au démontage, pour ne pas laisser « Cette page n'existe pas » sur l'accueil.

### Alternatives écartées

- **Titre global dans `main.tsx`** : demanderait une table de routes et un nouveau hook pour tous les écrans.
- **Titre statique dans `index.html`** : ne distingue pas la 404.
- **Nouvelle clé i18n** : `notFound.title` existe déjà.

### Conséquences

- Aucun état persisté, aucun réseau, aucune migration.
- Le test vérifie le `h1`, le lien et le titre du document.
- La preuve navigateur vérifie le titre et la reprise à 390 et 1440 px.

## Tests

- `tests/design/not-found-title.test.tsx` : 1/1.
- `validation/errors-audit/check.mjs` : 4/4 combinaisons.
- Suite complète : 305 fichiers / 2 576 tests.
