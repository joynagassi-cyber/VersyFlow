const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const report = [];
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 950 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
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
    for (const route of [
      '/tabs/home',
      '/notes',
      '/review/queue',
      '/settings/appearance',
      '/bible/explorer/joh/3',
    ]) {
      await page.goto('http://127.0.0.1:3002' + route);
      await page.waitForTimeout(1000);
      assert.equal(
        await page.locator(width > 768 ? '.desktop-rail' : '.mobile-tabs').count(),
        1,
        route,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        route,
      );
      report.push({ width, route, shell: true });
    }
    await page.getByRole('button', { name: 'Réglages de lecture', exact: true }).click();
    await page.getByRole('button', { name: 'Lire sans distractions' }).click();
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator(width > 768 ? '.desktop-rail' : '.mobile-tabs').isVisible(),
      false,
    );
    await page.screenshot({ path: `docs/design/validation/persistent-shell/focus-${width}.png` });
    await page.keyboard.press('Escape');
    assert.equal(
      await page.locator(width > 768 ? '.desktop-rail' : '.mobile-tabs').isVisible(),
      true,
    );
    assert.deepEqual(errors, []);
    await page.screenshot({ path: `docs/design/validation/persistent-shell/reader-${width}.png` });
    await page.close();
  }
  await browser.close();
  fs.writeFileSync(
    'docs/design/validation/persistent-shell/results.json',
    JSON.stringify(report, null, 2),
  );
  console.log('PASS', report.length, 'deep-route shells, focus + Escape, no overflow/pageerror');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
