# Review

## Sub-features

- Due queue, gentle batch (`Reprise douce`), full queue.
- Review session with reveal, rating, interval preview, completion.
- Review summary, calendar, history.
- FSRS scheduling and review logs.

## How to get to it (user POV)

- `/review/queue`, `/review/session`, `/review/summary`, `/review/calendar`, `/review/history`.
- Entry points: home CTA, memorization overview, notifications, semantic review.
- `Reprise douce` → `/review/session?gentle=1&limit=4`.

## Driving it with Playwright

```js
await page.goto(`${base}/review/queue`);
await expect(page.getByRole('heading', { name: /Révisions du jour/i })).toBeVisible();
await page.getByText(/Reprise douce/i).first().click();
await expect(page).toHaveURL(/\/review\/session\?gentle=1/);
```

## Gotchas

- An invalid `recordId` must fall back to the due queue, not crash.
- The review session is time-sensitive; do not assert an exact auto-reveal countdown.
- A rating writes a review log and updates the record; verify both via reload.
- Empty queue and empty history are distinct states with distinct copy.
