# Search, notes, collections, comparison

## Sub-features

- Full-text search with suggestions and history.
- Search result → memorization session.
- Notes list and verse-linked notes.
- Collections list and collection detail.
- Translation comparison and result.

## How to get to it (user POV)

- `/search`, `/notes`, `/collections`, `/comparison/translation`, `/comparison/result`.
- Search suggestion examples: Jean 3:16, Psaume 23, Genèse 1, Romains 8:28, Philippiens 4:13.
- From a verse: `Comparer` → comparison; `Notes` → note panel.

## Driving it with Playwright

```js
await page.goto(`${base}/search`);
await page.getByRole('searchbox').fill('Jean 3:16');
await page.getByText(/Jean 3:16/).first().click();
await expect(page).toHaveURL(/\/memorization\/session/);
```

## Gotchas

- Search results use a `reference` string; the session parses it. A malformed reference must show a recoverable error.
- Notes are local and private; never assert a network call.
- Comparison needs two available translations; with only LSG, the empty/unsupported state is the correct proof.
- A search result click is an SPA navigation; test it, not only a direct URL.
