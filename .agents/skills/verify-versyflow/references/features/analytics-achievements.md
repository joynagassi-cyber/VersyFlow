# Analytics, progress, achievements, mastery

## Sub-features

- Progress overview, analytics dashboard, achievements, mastery.
- Streak and review metrics.
- Empty, loading, and partial-data states.

## How to get to it (user POV)

- `/tabs/progress`, `/analytics/dashboard`, `/achievements`, `/mastery`.
- Sidebar: Stats, Analytique, Succès, Maîtrise.

## Driving it with Playwright

```js
await page.goto(`${base}/analytics/dashboard`);
await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
```

## Gotchas

- No number without a source or a date; verify the “not measured” state when data is absent.
- Demo seeds can make an empty state impossible; use a fresh profile.
- Charts must not rely on color alone; check labels and accessible text.
