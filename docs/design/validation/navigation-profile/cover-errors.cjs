const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict');
const fs = require('fs');
(async () => {
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 1000 } });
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
  await page.route('https://commons.wikimedia.org/**', (route) =>
    route.abort('internetdisconnected'),
  );
  await page.goto('http://127.0.0.1:3002/tabs/settings');
  await page.locator('.settings-tabs').getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Changer la couverture', exact: true }).click();
  await page.getByText('Le service d’images est indisponible.', { exact: false }).waitFor();
  await page
    .locator('.cover-dialog input[type=file]')
    .setInputFiles('public/themes/photos-nature/pho-cascade-landscape.webp');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.ok(
    (await page.locator('.profile-cover img').getAttribute('src')).startsWith('data:image/jpeg'),
  );
  await page.reload();
  await page.locator('.settings-tabs').getByRole('button', { name: 'Profil', exact: true }).click();
  assert.ok(
    (await page.locator('.profile-cover img').getAttribute('src')).startsWith('data:image/jpeg'),
  );
  await page.getByRole('button', { name: 'Changer la couverture', exact: true }).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.includes('profile:cover:'))
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: 'Dunes', exact: true }).click();
  await page.getByRole('alert').getByText('Stockage plein', { exact: false }).waitFor();
  assert.ok(
    (await page.locator('.profile-cover img').getAttribute('src')).startsWith('data:image/jpeg'),
  );
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  console.log(
    'PASS network error with usable local choices / upload+compression+reload / quota preserves old cover / Escape closes modal',
  );
  fs.writeFileSync(
    'docs/design/validation/navigation-profile/cover-errors.json',
    JSON.stringify(
      { networkError: true, uploadReload: true, quotaPreservesCover: true, escape: true },
      null,
      2,
    ),
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
