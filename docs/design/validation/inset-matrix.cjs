const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const phase = process.argv[2] || 'before';
(async () => {
  fs.mkdirSync(`docs/design/validation/inset-${phase}`, { recursive: true });
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  for (const mode of ['light', 'dark'])
    for (const glass of [false, true])
      for (const width of [390, 893]) {
        const page = await browser.newPage({
          viewport: { width, height: 1000 },
          deviceScaleFactor: 1,
        });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.addInitScript(
          ({ mode, glass }) => {
            for (const [key, value] of Object.entries({
              'versyflow-settings-storage': JSON.stringify({
                uiLanguage: 'fr',
                bibleTranslation: 'lsg',
                onboardingCompleted: true,
              }),
              'versyflow:onboarding:completed': 'true',
              'versyflow:ui:language': 'fr',
              'versyflow:appearance:settings': JSON.stringify({
                themeMode: mode,
                backgroundType: glass ? 'gradient' : 'none',
                gradientId: glass ? 'warm-flame' : null,
                presetId: 'blue-enterprise',
                glassSettings: { bgBlur: 2, glassBlur: 22, glassAlpha: 42, veilAlpha: 62 },
              }),
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + key, value);
          },
          { mode, glass },
        );
        for (const [name, path] of [
          ['accueil', '/tabs/home'],
          ['liste', '/tabs/settings'],
          ['formulaire', '/tabs/settings'],
        ]) {
          await page.goto('http://127.0.0.1:3002' + path);
          await page.locator('h1').first().waitFor();
          if (name === 'formulaire') {
            await page
              .locator('.settings-tabs')
              .getByRole('button', { name: 'Profil', exact: true })
              .click();
            await page.locator('.settings-profile-card .text-xl').click();
            await page.locator('.settings-profile-card input:not([type=file])').fill('Marie');
          }
          if (name === 'liste')
            await page
              .locator('.settings-tabs')
              .getByRole('button', { name: 'Paramètres', exact: true })
              .click();
          await page.waitForTimeout(250);
          await page.screenshot({
            path: `docs/design/validation/inset-${phase}/${name}-${mode}-${glass ? 'glass' : 'opaque'}-${width}.png`,
          });
          const measures = await page.evaluate(() => ({
            theme: document.documentElement.dataset.theme,
            bg: document.documentElement.dataset.appBg,
            overflow: document.documentElement.scrollWidth > innerWidth,
            bodyScroll: document.scrollingElement.scrollHeight > innerHeight,
            rail: !!document.querySelector('.desktop-rail'),
            nav: !!document.querySelector('.mobile-tabs'),
            panel: document.querySelectorAll('.desktop-inset').length,
          }));
          results.push({ name, mode, glass, width, ...measures, errors });
        }
        await page.close();
      }
  fs.writeFileSync(
    `docs/design/validation/inset-${phase}/checks.json`,
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
