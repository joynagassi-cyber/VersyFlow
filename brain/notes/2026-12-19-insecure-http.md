# Insecure HTTP breaks crypto.randomUUID

**Date:** 2026-12-19
**Area:** memorization / runtime

`crypto.randomUUID()` is unavailable when `isSecureContext` is false. Opening the preview at a LAN HTTP origin (`http://10.x.x.x:12000`) crashed the memorization workspace and the review session with `TypeError: crypto.randomUUID is not a function`.

Use `createUuid()` from `src/lib/uuid.ts`. It falls back to `crypto.getRandomValues()` and then `Math.random`.

**Evidence:** reproduced in Playwright with `Crypto.prototype.randomUUID` deleted; `isSecureContext: false`, `getRandomValues: true`. After the fix, the workspace renders on the LAN origin.

**Rule:** any browser API added to a route must be tested on an insecure HTTP origin, not only localhost/HTTPS. A direct-call guard exists in `tests/unit/compat/legacy-array-apis.test.ts`.
