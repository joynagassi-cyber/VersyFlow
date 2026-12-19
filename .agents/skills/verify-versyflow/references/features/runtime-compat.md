# Runtime and browser compatibility

## Sub-features

- HTTPS work host, localhost, and insecure HTTP LAN origin.
- Desktop Chromium, mobile viewport, reduced motion.
- Offline/local-first behavior.
- Lazy routes and ErrorBoundary recovery.

## How to get to it (user POV)

- HTTPS: `https://work-1-….prod-runtime.all-hands.dev/`
- Local: `http://localhost:12000/`
- LAN: `http://<container-ip>:12000/` (insecure context)
- Any lazy route, for example `/memorization/workspace`.

## Driving it with Playwright

```js
const info = await page.evaluate(() => ({
  secure: isSecureContext,
  randomUUID: typeof crypto.randomUUID === 'function',
  getRandomValues: typeof crypto.getRandomValues === 'function',
}));
```

For an insecure-context simulation, delete `Crypto.prototype.randomUUID` before boot and assert the route still renders.

## Gotchas

- `crypto.randomUUID()` is **not** available in an insecure context; use `createUuid()`.
- `Array.prototype.toSorted` is unavailable before Safari 16.4; use `[...array].sort()`.
- A lazy chunk failure after a rebuild can look like a render error; hard reload before diagnosing.
- An ErrorBoundary is a last resort, not a loading state. Capture the console stack.
- The preview server must serve the latest `www/` build; a stale bundle invalidates the proof.
