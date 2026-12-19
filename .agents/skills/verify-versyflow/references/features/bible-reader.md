# Bible reader and companion

## Sub-features

- Book/chapter navigation, translation switcher, reading settings (font, line height, verse layout).
- Editorial chapter heading, section headings, parallel references, paragraph indentation.
- Verse selection, highlight, note, memorize, compare, semantic actions.
- Companion panel: selected verse, concepts, note, related passages, actions.
- Mobile companion sheet.

## How to get to it (user POV)

- `/bible/explorer`, `/bible/explorer/:bookId`, `/bible/explorer/:bookId/:chapter`.
- Example: `/bible/explorer/mar/7`.
- Select a verse → companion action bar → `Mémoriser` / `Comparer` / `Explorer la mémoire sémantique`.
- Legacy redirects: `/bible/book/:bookId`, `/bible/chapter`.

## Driving it with Playwright

```js
await page.goto(`${base}/bible/explorer/mar/7`);
await page.locator('[data-verse="1"]').click();
await page.getByRole('button', { name: /Mémoriser/i }).first().click();
await expect(page).toHaveURL(/\/memorization\/workspace/);
```

Assert chapter text is visible, verse numbers are superscript, and section headings are `h2` under the single `h1`.

## Gotchas

- Only structured chapters have section titles. Marc 7 is the verified editorial sample; other chapters must keep the simple flow and invent nothing.
- The companion used to load the whole canon; it must load only the displayed chapter for semantic tags.
- Translation data is local LSG JSON; a missing chapter must show a recoverable state, not a skeleton forever.
- Check the reader on mobile and with reduced motion.
