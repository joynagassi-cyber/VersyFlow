---
name: verify-versyflow
description: Verify a VersyFlow change at the user-visible boundary with a real browser. Use after implementing UI, routing, persistence, i18n, memorization, review, family, or settings changes; includes a behavior-level feature map and a proof bar adapted from the verification-skill-example.
---

# Verify VersyFlow

Do not submit "the page opens" as proof. A verification must exercise the production user path and show the observable result a skeptical reviewer would accept.

This skill adapts the `verification-skill-example` shape to VersyFlow. The driver is Playwright (already a project dependency), not the fictional Atlas CDP driver. Prefer the existing scripts when they cover the rule; write a small temporary Playwright script when they do not. Delete temporary scripts after the run.

## 1. Pick the feature files

Read `references/features/README.md`, then open only the files that match the change. For a broad regression, follow the README sweep order.

Every feature file answers the same four questions:

- `Sub-features` — what exists and what states matter;
- `How to get to it (user POV)` — routes and entry points;
- `Driving it with Playwright` — selectors, setup, assertions;
- `Gotchas` — local-first behavior, known sharp edges, browser constraints.

## 2. Prepare a real build

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 12000
```

Use the same bundle the user will load. A video or screenshot against a stale dev server is not evidence.

For a static check before the browser pass:

```sh
npm run typecheck
npm test -- --reporter=dot
npm run playbook:audit
```

For the Playbook rules that require a browser:

```sh
AUDIT_BASE_URL=http://127.0.0.1:12000 npm run playbook:browser
```

Existing browser harnesses to reuse before writing a new script:

- `scripts/design/audit-playbook-browser.cjs` — seeded Playwright context, contrast, zoom, CLS, focus, responsive sweep.
- `scripts/design/route-inventory.mjs` — route inventory and screen coverage.
- `scripts/visual-check.mjs` — visual check entry point (`npm run verify:visuel`).

## 3. Seed the local-first state

VersyFlow has no backend. Seed `localStorage` before the app boots. The mock repository scope prefix is `versyflow:mock-scope:v1:`. A minimal authenticated French seed:

```js
const prefix = 'versyflow:mock-scope:v1:';
const seed = {
  [prefix + 'versyflow-auth-storage']: JSON.stringify({
    state: {
      user: { userId: 'usr_verify', email: 'verify@versyflow.test', display_name: 'verify' },
      isAuthenticated: true,
      isLoading: false,
      error: null,
      activeProfileId: null,
    },
    version: 0,
  }),
  [prefix + 'versyflow-settings-storage']: JSON.stringify({
    uiLanguage: 'fr',
    bibleTranslation: 'lsg',
    bibleVersionType: 'classical',
    onboardingCompleted: true,
  }),
  [prefix + 'versyflow:onboarding:completed:v2:usr_verify']: JSON.stringify({
    version: 2,
    accountId: 'usr_verify',
  }),
  [prefix + 'versyflow:local-identity']: JSON.stringify({
    email: 'verify@versyflow.test',
    display_name: 'verify',
    identifiedAt: Date.now(),
  }),
  [prefix + 'versyflow:ui:language']: 'fr',
};
```

Seed the appearance key too when the test depends on theme or typography. Read the feature file before inventing keys.

## 4. Drive the user path

Use Playwright against `http://127.0.0.1:12000` or the HTTPS work host. Prefer, in order:

1. accessible role/name selectors (`getByRole`, `getByLabel`);
2. stable `data-*` hooks already in the component;
3. text selectors that match the visible French UI;
4. CSS selectors only as a last resort.

Wait for an observable end state, not a fixed sleep. Assert both the visible result and the side effect:

- route and page title;
- persisted localStorage or repository state after reload;
- keyboard focus and Escape behavior;
- no `[VersyFlow] render error boundary caught` in the console;
- no uncaught `pageerror`;
- screenshot for the record.

## 5. Matrix

At minimum, cover the rows the change can affect:

| Dimension | Values |
|---|---|
| Viewport | 390 × 844 mobile, 1440 × 1000 desktop |
| Theme | light and dark |
| Locale | French gold path; one non-Latin locale when i18n changes |
| Input | pointer + keyboard-only |
| Runtime | HTTPS/localhost **and** an insecure HTTP LAN origin when the change touches browser APIs |
| Data | empty, seeded, reloaded, and (when relevant) corrupted/legacy state |

The insecure HTTP row is not optional for browser-API work: `crypto.randomUUID()` is unavailable there, and `isSecureContext` is `false`. Use `createUuid()` from `src/lib/uuid.ts`.

## 6. Proof bar

A valid proof includes:

- the exact route and seed;
- the user actions, not internal handler calls;
- the success, empty, error, cancel, and persistence paths the change can affect;
- the observable result after reload or navigation;
- the command or script used, and its result;
- a screenshot or JSON/DOM assertion when a screenshot alone is ambiguous.

Do not claim a browser check you did not run. If a path needs a native OS dialog, real notification permission, or a device-only capability, mark it **manual** and say why.

## 7. Clean up

Stop the preview server you started, delete temporary Playwright scripts, and report:

```text
Verified: <feature> / <route>
Build: <commit or working tree>
Matrix: <viewports, themes, locale, runtime>
Evidence: <files, commands, assertions>
Not verified: <explicit list and reason>
```
