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
    for (const [locale, width] of [
      ['fr', 390],
      ['en', 1440],
      ['ar', 320],
    ])
      for (const scenario of ['corrupt', 'create']) {
        const p = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        await p.addInitScript(
          ({ locale, scenario }) => {
            for (const [k, v] of Object.entries({
              'versyflow-settings-storage': JSON.stringify({
                uiLanguage: locale,
                bibleTranslation: 'lsg',
                onboardingCompleted: true,
              }),
              'versyflow:onboarding:completed': 'true',
              'versyflow:ui:language': locale,
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
            localStorage.setItem(
              'versyflow:mock-scope:v1:versyflow:collections',
              scenario === 'corrupt' ? 'broken-json' : '[]',
            );
          },
          { locale, scenario },
        );
        await p.goto('http://127.0.0.1:3000/collections');
        await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
        if (scenario === 'corrupt') {
          const alert = p.getByRole('alert');
          await alert.waitFor();
          await alert.getByRole('button').click();
          await alert.waitFor();
          assert.equal(
            await p.evaluate(() => localStorage.getItem('versyflow:collections')),
            'broken-json',
          );
          await p.screenshot({
            path: `docs/design/validation/audit-multilingual/collections-error-${locale}.png`,
          });
        } else {
          const content = p.locator('.route-page');
          const create = content.getByRole('button', {
            name:
              locale === 'fr'
                ? 'Créer une collection'
                : locale === 'en'
                  ? 'Create a collection'
                  : 'أنشئ مجموعة',
            exact: true,
          });
          await create.click();
          const input = p.locator('#collection-name');
          const name =
            locale === 'ar'
              ? 'مجموعة آيات للصلاة والرجاء والمحبة'
              : 'Une collection de prière et d’espérance au nom très long';
          await input.fill(name);
          await input.press('Enter');
          await input.waitFor({ state: 'hidden' });
          const saved = await p.evaluate(() =>
            JSON.parse(localStorage.getItem('versyflow:collections')),
          );
          assert.equal(saved[0].name, name);
          await create.click();
          await input.fill(name);
          await input.press('Enter');
          await p.getByRole('alert').waitFor();
          await p.screenshot({
            path: `docs/design/validation/audit-multilingual/collections-duplicate-${locale}.png`,
          });
        }
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        results.push({ locale, width, scenario, passed: true });
        await p.close();
      }
  } finally {
    await b.close();
  }
  fs.writeFileSync(
    'docs/design/validation/audit-multilingual/collection-states.json',
    JSON.stringify(results, null, 2),
  );
  console.log('PASS', results.length, 'collection state cases');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
