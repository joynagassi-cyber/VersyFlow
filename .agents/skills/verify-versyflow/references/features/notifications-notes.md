# Notifications and notes

## Sub-features

- Notification center, reminder status, practice completion notifications.
- Notes list, note creation from a verse, delete.
- Permission and unsupported states.

## How to get to it (user POV)

- `/notifications`, `/notes`.
- Settings → reminders: `/settings/reminders`.
- Reader → verse action → note.

## Driving it with Playwright

```js
await page.goto(`${base}/notifications`);
await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
```

## Gotchas

- Real OS notification permission cannot be granted by a headless test; mark it manual.
- The browser fallback is local scheduling; do not claim background push.
- Notes are private and local; verify persistence after reload.
- A dismissed/unsupported notification state must be explicit, not silent.
