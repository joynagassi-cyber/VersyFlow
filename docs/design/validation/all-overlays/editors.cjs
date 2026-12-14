const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict'),
  fs = require('fs');
const out = 'docs/design/validation/all-overlays';
(async () => {
  const launch = () =>
    pw.launch({
      headless: true,
      executablePath: chromium.path || '/tmp/chromium',
      args: chromium.args,
    });
  await chromium.executablePath();
  const results = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ])
    for (const mode of ['light', 'dark']) {
      const b = await launch();
      const p = await b.newPage({ viewport: { width, height } });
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
            backgroundType: 'none',
          }),
        }))
          localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
      }, mode);
      async function inspect(name) {
        const d = p.getByRole('dialog').or(p.getByRole('alertdialog'));
        await d.waitFor();
        const data = await d.evaluate((e) => {
          const r = e.getBoundingClientRect(),
            s = getComputedStyle(e);
          return {
            inside:
              r.x >= -1 && r.y >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
            bg: s.backgroundColor,
            overflow: s.overflowY,
            horizontal: e.scrollWidth > e.clientWidth + 1,
          };
        });
        assert.ok(data.inside, JSON.stringify({ name, width, height, data }));
        assert.equal(data.horizontal, false, name);
        await p.screenshot({
          path: `${out}/${name}-${mode}-${width}.png`,
          animations: 'disabled',
          timeout: 15000,
        });
        await p.keyboard.press('Escape');
        assert.equal(await p.getByRole('dialog').or(p.getByRole('alertdialog')).count(), 0);
        results.push({ name, width, height, mode, ...data });
      }
      await p.goto('http://127.0.0.1:3000/comparison/translation?bookId=joh&chapter=3&verse=16');
      await p.getByRole('button', { name: 'Ajouter une version', exact: true }).click();
      await inspect('comparison');
      await p.goto('http://127.0.0.1:3000/tabs/settings?tab=params');
      await p.locator('.settings-tabs').waitFor();
      await p.getByRole('button', { name: /Réinitialiser.*progression/ }).click();
      await p.getByRole('alertdialog').waitFor();
      assert.equal(await p.evaluate(() => document.activeElement?.textContent), 'Annuler');
      await inspect('reset');
      await p.getByRole('button', { name: /Langue de l.interface/ }).click();
      await inspect('languages');
      await p.goto('http://127.0.0.1:3000/tabs/settings?tab=profile');
      await p.getByRole('button', { name: 'Changer la couverture', exact: true }).click();
      await inspect('cover');
      if (width < 768) {
        await p.getByRole('button', { name: 'Ouvrir le menu', exact: true }).click();
        await inspect('hamburger');
        await p.getByRole('button', { name: 'Plus', exact: true }).click();
        await inspect('more');
      }
      assert.deepEqual(errors, []);
      await p.close();
      await b.close();
    }
  fs.writeFileSync(out + '/editors.json', JSON.stringify(results, null, 2));
  console.log(
    'PASS',
    results.length,
    'overlay cases: viewport bounds, no inner horizontal overflow, Escape, reset focuses Cancel, no pageerror',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
