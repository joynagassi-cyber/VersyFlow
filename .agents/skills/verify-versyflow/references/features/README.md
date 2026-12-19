# VersyFlow feature map

Behavior-level inventory for verification. Open only the files that match the change. For a broad regression, walk this list top to bottom, then finish with `runtime-compat.md`.

## Sweep order

1. `auth-onboarding.md`
2. `home-navigation.md`
3. `bible-reader.md`
4. `memorization.md`
5. `review.md`
6. `search-collections.md`
7. `semantic-memory.md`
8. `family.md`
9. `settings-data.md`
10. `analytics-achievements.md`
11. `notifications-notes.md`
12. `runtime-compat.md`

## Conventions

- **Routes** are client-side routes from `src/main.tsx`; the app is a Vite SPA, not a multi-page site.
- **Seed** the `versyflow:mock-scope:v1:` localStorage keys from the parent skill before boot.
- **Wait on observable states**, not arbitrary sleeps: a verse selector, a heading, a persisted value, or an empty state.
- **Check console**: an ErrorBoundary render is a failure even if the fallback looks clean.
- **Reload** after a write when persistence is part of the claim.
- **Mobile** means 390 × 844, not merely a narrow desktop window; touch targets and bottom navigation differ.
- **Insecure HTTP** means a LAN origin such as `http://10.x.x.x:12000`, not `localhost` and not HTTPS.

## Shared failure signals

- `Une erreur est survenue` / `[VersyFlow] render error boundary caught` — render crash; capture the console stack.
- Skeleton that never resolves — loading state stuck; check the service and route params.
- Empty state on seeded data — repository/profile/ownership mismatch.
- A write that disappears after reload — persistence or scope key mismatch.
- Text overflowing at 320–390 px — responsive regression.
