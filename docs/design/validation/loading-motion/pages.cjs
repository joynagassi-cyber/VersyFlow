const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
(async () => {
  const results = [];
  for (const [path, asset, name] of [
    ['/tabs/home', /\/assets\/(?:\(tabs\)|%28tabs%29)-[^/]+\.js$/, 'home'],
    ['/tabs/settings?tab=profile', /\/assets\/settings-[^/]+\.js$/, 'profile'],
    ['/settings/appearance', /\/assets\/appearance-[^/]+\.js$/, 'appearance'],
  ]) {
    const b = await pw.launch({
      headless: true,
      executablePath: await chromium.executablePath(),
      args: chromium.args,
    });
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
      assert.ok(geometry.shapes > 15);
      await p.screenshot({
        path: `docs/design/validation/loading-motion/${name}-skeleton-top.png`,
      });
      await skeleton.evaluate((e) => (e.scrollTop = e.scrollHeight - e.clientHeight));
      await p.screenshot({
        path: `docs/design/validation/loading-motion/${name}-skeleton-bottom.png`,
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
    JSON.stringify(results, null, 2),
  );
  console.log('PASS full-page measured geometry', JSON.stringify(results));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
