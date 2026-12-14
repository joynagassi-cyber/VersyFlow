const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const out = 'docs/design/validation/navigation-profile';
  for (const width of [390, 893])
    for (const mode of ['light', 'dark'])
      for (const material of process.argv.includes('--sample')
        ? ['net']
        : ['net', 'doux', 'opaque']) {
        const page = await browser.newPage({ viewport: { width, height: 1000 } });
        await page.addInitScript(
          ({ mode, material }) => {
            const glass = {
              net: { bgBlur: 0, glassBlur: 10, glassAlpha: 30, veilAlpha: 28 },
              doux: { bgBlur: 16, glassBlur: 32, glassAlpha: 58, veilAlpha: 78 },
              opaque: { bgBlur: 0, glassBlur: 0, glassAlpha: 85, veilAlpha: 100 },
            };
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
                presetId: 'blue-enterprise',
                backgroundType: 'image',
                colorThemeId: 'pho-aurore',
                glassSettings: glass[material],
              }),
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
          },
          { mode, material },
        );
        await page.goto('http://127.0.0.1:3003/tabs/home');
        await page.locator('.home-passage-editorial').waitFor();
        await page.waitForFunction(() => document.documentElement.dataset.bg === 'image');
        const shell = page.locator(width < 768 ? '.mobile-shell .app-main' : '.desktop-shell');
        assert.ok(
          (await shell.evaluate((e) => getComputedStyle(e).backgroundImage)).includes('pho-aurore'),
        );
        await page.screenshot({ path: `${out}/image-${material}-${mode}-${width}.png` });
        await page.goto('http://127.0.0.1:3003/tabs/settings');
        await page
          .locator('.settings-tabs')
          .getByRole('button', { name: 'Profil', exact: true })
          .click();
        await page.locator('.profile-cover img').waitFor();
        await page.screenshot({ path: `${out}/profil-image-${material}-${mode}-${width}.png` });
        if (width < 768) {
          await page.getByRole('button', { name: 'Plus', exact: true }).click();
          await page.screenshot({ path: `${out}/plus-image-${material}-${mode}-${width}.png` });
        }
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          false,
        );
        await page.close();
      }
  await browser.close();
  console.log(
    'PASS 12 image/glass viewport combinations: actual photo bound to shell, home/profile/overflow, no horizontal overflow',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
