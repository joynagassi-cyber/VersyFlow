# Family

## Sub-features

- Family home, members, invite/join, presentation, create, profile.
- Member detail, leaderboard, points, challenges, challenge creation.
- Family settings, session prepare/live/summary, activity, sync.

## How to get to it (user POV)

- `/family/home`, `/family/members`, `/family/invite`, `/family/join`, `/family/presentation`, `/family/create`, `/family/profile`.
- `/family/member/:accountId`, `/family/leaderboard`, `/family/points`, `/family/challenges`, `/family/challenges/new`.
- `/family/settings`, `/family/session/prepare`, `/family/session/live`, `/family/session/summary`, `/family/activity`, `/family/sync`.

## Driving it with Playwright

```js
await page.goto(`${base}/family/home`);
await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
```

## Gotchas

- Family data is local in demo mode; do not assert a remote sync.
- Member progress is per device and may be read-only; check the honest empty/read-only states.
- Challenge scores and points must state their local calculation scope.
- Do not pre-check consent or promise remote badges.
