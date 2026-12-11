const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
(async () => {
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  try {
    for (const width of [320, 390, 1440])
      for (const mode of ['light', 'dark']) {
        const locale = width === 320 ? 'ar' : width === 390 ? 'fr' : 'en';
        const p = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        await p.addInitScript(
          ({ locale, mode }) => {
            for (const [k, v] of Object.entries({
              'versyflow-settings-storage': JSON.stringify({
                uiLanguage: locale,
                bibleTranslation: 'lsg',
                onboardingCompleted: true,
              }),
              'versyflow:onboarding:completed': 'true',
              'versyflow:ui:language': locale,
              'versyflow:appearance:settings': JSON.stringify({ themeMode: mode }),
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
          },
          { locale, mode },
        );
        await p.goto('http://127.0.0.1:3000/comparison/translation?bookId=joh&chapter=3&verse=16');
        await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
        const trigger = p.locator('.route-page button[aria-haspopup="dialog"]');
        await trigger.click();
        const d = p.getByRole('dialog');
        await d.waitFor();
        assert.equal(await d.locator('select').count(), 0);
        const bounds = await d.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        });
        assert.ok(bounds.bottom - bounds.y <= 681);
        assert.ok(
          bounds.x >= 0 && bounds.y >= 0 && bounds.right <= width + 1 && bounds.bottom <= 901,
        );
        await p.screenshot({
          path: `docs/design/validation/audit-multilingual/picker-${width}-${mode}.png`,
        });
        const search = d.getByRole('searchbox');
        await search.fill('anglais');
        const group = d.getByRole('group');
        assert.equal(await group.getByRole('button').count(), 2);
        await group.getByRole('button').last().click();
        await d.waitFor({ state: 'hidden' });
        await trigger.click();
        await p.keyboard.press('Escape');
        await d.waitFor({ state: 'hidden' });
        assert.ok(await trigger.evaluate((e) => e === document.activeElement));
        await trigger.click();
        await d.getByRole('searchbox').fill('zz-unmatched');
        assert.equal(await d.getByRole('status').count(), 1);
        await d.getByRole('group').getByRole('button').first().click();
        await d.waitFor({ state: 'hidden' });
        results.push({
          width,
          mode,
          locale,
          bounds,
          search: true,
          selection: true,
          escape: true,
          focusRestored: true,
          empty: true,
          automatic: true,
        });
        await p.close();
      }
  } finally {
    await b.close();
  }
  fs.writeFileSync(
    'docs/design/validation/audit-multilingual/language-picker.json',
    JSON.stringify(results, null, 2),
  );
  console.log('PASS', results.length, 'language picker cases');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
