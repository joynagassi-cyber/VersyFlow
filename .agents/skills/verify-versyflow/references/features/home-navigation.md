# Home and navigation

## Sub-features

- Desktop rail, mobile bottom navigation, hamburger menu, quick dock.
- Home overview: daily passage, streak, recent memorization, review CTA.
- Route focus and skip link.
- Session CTA (`Nouvelle session de mémorisation`).

## How to get to it (user POV)

- `/tabs/home`, `/tabs/memorization`, `/tabs/explore`, `/tabs/progress`, `/tabs/settings`.
- Sidebar entries: Accueil, Mémorisation, Bible, Stats, Révisions, Famille, Mémoire sémantique, Collections, Recherche, Comparer les traductions, Analytique, Succès, Maîtrise, Notifications, Historique, Réglages.
- `Nouvelle session de mémorisation` → `/memorization/session`.

## Driving it with Playwright

```js
await page.goto(`${base}/tabs/home`);
await page.getByRole('link', { name: /Mémorisation/ }).first().click();
await expect(page).toHaveURL(/\/tabs\/memorization/);
```

Check that exactly one `h1` is visible, the navigation has an accessible name, and the skip link is the first focusable element.

## Gotchas

- The desktop rail and mobile bottom bar expose different labels; use the visible viewport.
- A direct `goto` bypasses SPA transition bugs. Also test at least one click-based navigation.
- The home page may show a demo/seed dataset; empty-state behavior requires a fresh account.
