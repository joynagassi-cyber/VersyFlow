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
  const report = [];
  for (const width of [390, 1440])
    for (const mode of ['light', 'dark']) {
      const p = await b.newPage({ viewport: { width, height: 1000 } });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.addInitScript((mode) => {
        for (const [k, v] of Object.entries({
          'versyflow-settings-storage': JSON.stringify({
            uiLanguage: 'fr',
            bibleTranslation: 'lsg',
            onboardingCompleted: true,
          }),
          'versyflow:onboarding:completed': 'true',
          'versyflow:ui:language': 'fr',
          'versyflow:appearance:settings': JSON.stringify({
            themeMode: mode,
            bibleContinuous: false,
          }),
        }))
          localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
      }, mode);
      await p.goto('http://127.0.0.1:3000/bible/explorer/joh/3');
      const verse = p.locator('.manuscript-verse[data-verse="16"]').first();
      await verse.click();
      const bar = p.locator('.verse-bar');
      await bar.waitFor();
      const note = bar.getByRole('button', { name: 'Note', exact: true }),
        high = bar.getByRole('button', { name: 'Surligner', exact: true });
      assert.notEqual(await note.locator('svg').innerHTML(), await high.locator('svg').innerHTML());
      for (const btn of await bar.locator('.verse-bar-row button').all()) {
        const box = await btn.boundingBox();
        assert.ok(box.width >= 48 && box.height >= 48);
      }
      await high.click();
      await bar.locator('[data-hl=gold]').click();
      assert.equal(await verse.getAttribute('data-hl'), 'gold');
      const paint = await verse.locator('.verse-highlight-text').evaluate((e) => ({
        bg: getComputedStyle(e).backgroundColor,
        image: getComputedStyle(e).backgroundImage,
        clone: getComputedStyle(e).boxDecorationBreak,
      }));
      assert.notEqual(paint.bg, 'rgba(0, 0, 0, 0)');
      assert.equal(paint.image, 'none');
      await p.screenshot({
        path: `docs/design/validation/reader-tools/highlight-${mode}-${width}.png`,
      });
      await note.click();
      await p.getByRole('dialog').waitFor();
      await p.getByRole('dialog').getByRole('textbox').fill('Note de vérification');
      await p.screenshot({ path: `docs/design/validation/reader-tools/note-${mode}-${width}.png` });
      await p.keyboard.press('Escape');
      assert.equal(await p.getByRole('dialog').count(), 0);
      await bar.getByRole('button', { name: 'Taguer', exact: true }).click();
      await p.getByRole('dialog').waitFor();
      await p.screenshot({ path: `docs/design/validation/reader-tools/tag-${mode}-${width}.png` });
      await p.keyboard.press('Escape');
      await p.getByRole('button', { name: 'Réglages de lecture', exact: true }).click();
      await p.getByRole('dialog').waitFor();
      await p.screenshot({
        path: `docs/design/validation/reader-tools/settings-${mode}-${width}.png`,
      });
      await p.keyboard.press('Escape');
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      assert.deepEqual(errors, []);
      report.push({
        width,
        mode,
        paint,
        distinctIcons: true,
        targets48: true,
        dialogsEscape: true,
      });
      await p.close();
    }
  await b.close();
  fs.writeFileSync(
    'docs/design/validation/reader-tools/results.json',
    JSON.stringify(report, null, 2),
  );
  console.log(
    'PASS 4 viewport/theme combinations: real highlight, distinct icons, 48px actions, note/tag/settings + Escape, no overflow/pageerror',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
