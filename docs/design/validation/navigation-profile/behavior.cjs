const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const assert = require('node:assert/strict');
const out = 'docs/design/validation/navigation-profile';
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const report = [];
  for (const mode of ['light', 'dark'])
    for (const width of [320, 390, 893, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript((mode) => {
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
            backgroundType: 'none',
            presetId: 'blue-enterprise',
          }),
        }))
          localStorage.setItem('versyflow:mock-scope:v1:' + key, value);
      }, mode);
      await page.goto('http://127.0.0.1:3002/tabs/home');
      await page.locator('.home-passage-editorial').waitFor();
      assert.equal(
        await page
          .locator('.home-passage-editorial')
          .evaluate((e) => getComputedStyle(e).borderRadius),
        '14px',
      );
      await page.screenshot({ path: `${out}/accueil-${mode}-${width}.png` });
      if (width < 768) {
        const buttons = page.locator('.mobile-tabs button');
        assert.equal(await buttons.count(), 6);
        for (const button of await buttons.all()) {
          const b = await button.boundingBox();
          assert.ok(b.width >= 48 && b.height >= 48, JSON.stringify(b));
        }
        await page.getByRole('button', { name: 'Plus', exact: true }).click();
        await page.getByRole('dialog').waitFor();
        await page.screenshot({ path: `${out}/plus-${mode}-${width}.png` });
        await page.getByRole('button', { name: 'Organiser mes raccourcis', exact: true }).click();
        await page.locator('.navigation-editor').waitFor();
        await page.getByRole('button', { name: 'Déplacer Révisions', exact: true }).click();
        await page.getByRole('button', { name: /^Mémoire/ }).click();
        await page
          .getByRole('button', { name: 'Ajouter Collections aux raccourcis', exact: true })
          .click();
        await page.screenshot({ path: `${out}/organiser-${mode}-${width}.png` });
        await page.goto('http://127.0.0.1:3002/tabs/home');
        await page.getByRole('button', { name: 'Plus', exact: true }).click();
        assert.ok(await page.getByRole('button', { name: 'Collections', exact: true }).count());
        await page.getByRole('button', { name: 'Réglages', exact: true }).click();
      } else {
        await page.goto('http://127.0.0.1:3002/tabs/settings');
      }
      await page
        .locator('.settings-tabs')
        .getByRole('button', { name: 'Paramètres', exact: true })
        .click();
      if (width >= 768) assert.equal(await page.locator('.navigation-editor').count(), 0);
      await page
        .locator('.settings-tabs')
        .getByRole('button', { name: 'Profil', exact: true })
        .click();
      await page.locator('.profile-cover img').waitFor();
      assert.ok(
        await page.locator('.profile-cover img').evaluate((e) => e.complete && e.naturalWidth > 0),
      );
      await page.screenshot({ path: `${out}/profil-${mode}-${width}.png` });
      await page.getByRole('button', { name: 'Changer la couverture', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      await page.getByRole('button', { name: 'Dunes', exact: true }).click();
      assert.ok((await page.locator('.profile-cover img').getAttribute('src')).includes('dunes'));
      await page.reload();
      await page
        .locator('.settings-tabs')
        .getByRole('button', { name: 'Profil', exact: true })
        .click();
      assert.ok((await page.locator('.profile-cover img').getAttribute('src')).includes('dunes'));
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      assert.deepEqual(errors, []);
      report.push({ mode, width, passed: true });
      await page.close();
    }
  fs.writeFileSync(`${out}/behavior.json`, JSON.stringify(report, null, 2));
  await browser.close();
  console.log(
    'PASS Home radius, six mobile targets, tap reorder, all-pages shortcut activation+reload, overflow/settings, desktop hides editor, profile cover select+reload, no pageerror at 320/390/893/1440 light/dark',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
