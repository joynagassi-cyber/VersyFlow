const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

async function launchBrowser() {
  const executablePath = await chromium.executablePath();
  const libraryPath = path.join(path.dirname(executablePath), 'al2023', 'lib');
  if (fs.existsSync(libraryPath)) {
    process.env.LD_LIBRARY_PATH = [
      libraryPath,
      ...(process.env.LD_LIBRARY_PATH || '')
        .split(':')
        .filter((entry) => entry && entry !== libraryPath),
    ].join(':');
  }
  return pw.launch({ headless: true, executablePath, args: chromium.args });
}

(async () => {
  const results = [];
  for (const [path, asset, name] of [
    [
      '/tabs/home',
      /(?:\/assets\/(?:\(tabs\)|%28tabs%29)-[^/]+\.js(?:\?|$)|\/app\/(?:\(tabs\)|%28tabs%29)\/index\.tsx(?:\?|$))/,
      'home',
    ],
    [
      '/tabs/settings?tab=profile',
      /(?:\/assets\/settings-[^/]+\.js(?:\?|$)|\/app\/(?:\(tabs\)|%28tabs%29)\/settings\.tsx(?:\?|$))/,
      'profile',
    ],
    [
      '/settings/appearance',
      /(?:\/assets\/appearance-[^/]+\.js(?:\?|$)|\/app\/settings\/appearance\.tsx(?:\?|$))/,
      'appearance',
    ],
    [
      '/settings/theme-picker',
      /(?:\/assets\/theme-picker-[^/]+\.js(?:\?|$)|\/app\/settings\/theme-picker\.tsx(?:\?|$))/,
      'theme-picker',
    ],
  ]) {
    const b = await launchBrowser();
    let release;
    try {
      const p = await b.newPage({ viewport: { width: 390, height: 1000 } });
      await p.addInitScript(() => {
        for (const [k, v] of Object.entries({
          'versyflow-settings-storage': JSON.stringify({
            uiLanguage: 'fr',
            bibleTranslation: 'lsg',
            onboardingCompleted: true,
          }),
          'versyflow:onboarding:completed': 'true',
          'versyflow:ui:language': 'fr',
        }))
          localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
      });
      const gate = new Promise((r) => {
        release = r;
      });
      await p.route(asset, async (route) => {
        await gate;
        await route.continue();
      });
      await p.goto('http://127.0.0.1:3000' + path, { waitUntil: 'domcontentloaded' });
      const skeleton = p.locator(`[data-skeleton-route="${path}"]`);
      await skeleton.waitFor();
      await p.waitForFunction(
        () =>
          Number(getComputedStyle(document.querySelector('.route-loading-layer')).opacity) === 1,
      );
      const geometry = await skeleton.evaluate((e) => ({
        height: e.scrollHeight,
        shapes: e.querySelectorAll('.measured-skeleton-shape').length,
        surfaces: e.querySelectorAll('.measured-skeleton-surface').length,
      }));
      // Shape and surface totals are diagnostic only, not a visual-equivalence threshold.
      assert.ok(geometry.height > 0);
      await p.screenshot({
        path: `docs/design/validation/loading-motion/${name}-skeleton-top.png`,
        animations: 'disabled',
        timeout: 15000,
      });
      await skeleton.evaluate((e) => (e.scrollTop = e.scrollHeight - e.clientHeight));
      await p.screenshot({
        path: `docs/design/validation/loading-motion/${name}-skeleton-bottom.png`,
        animations: 'disabled',
        timeout: 15000,
      });
      release();
      await p.locator('.route-loading-layer').waitFor({ state: 'hidden', timeout: 10000 });
      results.push({ path, ...geometry });
    } finally {
      release?.();
      await b.close();
    }
  }
  fs.writeFileSync(
    'docs/design/validation/loading-motion/pages.json',
    JSON.stringify(results, null, 2) + '\n',
  );
  console.log('PASS full-page measured geometry', JSON.stringify(results));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
