# Memorization

## Sub-features

- Method chooser: progressive masking, incremental reveal, active recall, flashcards, writing, smart masking.
- Workspace modes: reveal, mask, cards, initials, write.
- Session engine: reveal, rating (À revoir / Difficile / Bon / Facile), next verse, completion.
- Confirmation screen and next-review interval.
- Persistence of records, review logs, FSRS state, and resume drafts.

## How to get to it (user POV)

- `/tabs/memorization` (overview).
- `/memorization/start?bookId=mar&chapter=7&verse=1` (method chooser).
- `/memorization/workspace?bookId=mar&chapter=7&verse=1&translationId=lsg`.
- `/memorization/session?strategy=progressive-masking&bookId=mar&chapter=7&verseStart=1&verseEnd=1`.
- `/memorization/confirm` after a session; `/memorization/flashcard`; legacy `/memory/start`, `/memory/flashcard`, `/memory/recall-writing`.

## Driving it with Playwright

```js
await page.goto(`${base}/memorization/workspace?bookId=mar&chapter=7&verse=1&translationId=lsg`);
await expect(page.getByText('Marc 7:1')).toBeVisible();
await page.getByRole('button', { name: /Révéler/i }).first().click();
```

For a session: open the URL, click `Afficher le texte`, choose a rating, click `Continuer`, and assert the confirmation route or the next verse.

## Gotchas

- **Insecure HTTP:** `crypto.randomUUID()` is unavailable; use `createUuid()` from `src/lib/uuid.ts`. This was a real production crash.
- **Older browsers:** `Array.prototype.toSorted` is unavailable before Safari 16.4; use `[...array].sort()`.
- The workspace must not silently drop a missing verse from a multi-verse selection.
- Ratings persist asynchronously; reload after a rating to prove the write survived.
- `/memorization/session` with no parameters must show an empty state, not crash.
