# Semantic memory

## Sub-features

- Semantic home, concepts, verse links, communities, suggestions.
- Personal tags, tag creation, tag attachment, semantic tree, node detail.
- Semantic review and data status.

## How to get to it (user POV)

- `/semantic`, `/semantic/concept`, `/semantic/verse`, `/semantic/community`.
- `/semantic/tags`, `/semantic/tags/new`, `/semantic/tree`, `/semantic/node`, `/semantic/suggestions`, `/semantic/review`, `/semantic/attach`, `/semantic/data`.
- From the reader companion: `Explorer la mémoire sémantique`.

## Driving it with Playwright

```js
await page.goto(`${base}/semantic/tree`);
await expect(page.getByRole('heading', { name: /Arbre/i })).toBeVisible();
```

## Gotchas

- The semantic base may not be installed; the honest empty state is expected.
- Do not invent concept data when the local base is absent.
- Tag writes are local; verify the tag survives reload.
- Concept → concept relations are not supported by the current repository; do not show a dead button.
