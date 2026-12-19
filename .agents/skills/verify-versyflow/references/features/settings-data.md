# Settings, appearance, data

## Sub-features

- Settings hub: languages, appearance, backup, about, privacy, session, reminders, theme picker, navigation, data.
- Theme presets, accent, typography, reduced motion.
- Export/import backup, local data reset, privacy/telemetry.
- Profile create/select.

## How to get to it (user POV)

- `/tabs/settings`, `/settings`, `/settings/languages`, `/settings/appearance`, `/settings/backup`, `/settings/about`, `/settings/privacy`, `/settings/session`, `/settings/reminders`, `/settings/theme-picker`, `/settings/navigation`, `/settings/data`.
- `/profile`, `/profile/create`, `/profile/select`.

## Driving it with Playwright

```js
await page.goto(`${base}/settings/appearance`);
await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
```

## Gotchas

- Appearance writes must survive reload and must not hardcode colors.
- Backup import is destructive; use a disposable context.
- Telemetry is local/demo; do not claim a remote endpoint.
- A theme change can affect contrast; run the browser contrast audit for theme work.
