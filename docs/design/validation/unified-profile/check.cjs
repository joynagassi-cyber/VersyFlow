const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict');
const fs = require('fs');
(async () => {
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const report = [];
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 1000 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const values = {
        'versyflow-settings-storage': JSON.stringify({
          uiLanguage: 'fr',
          bibleTranslation: 'lsg',
          onboardingCompleted: true,
        }),
        'versyflow:onboarding:completed': 'true',
        'versyflow:ui:language': 'fr',
        'versyflow:profile:name': 'Profil conservé',
      };
      for (const [k, v] of Object.entries(values))
        if (!localStorage.getItem('versyflow:mock-scope:v1:' + k))
          localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
    });
    await p.goto('http://127.0.0.1:3000/tabs/settings');
    await p.locator('.settings-tabs').getByRole('button', { name: 'Profil', exact: true }).click();
    await p.waitForURL('**/tabs/settings?tab=profile');
    await p.locator('.profile-cover img').waitFor();
    assert.equal(await p.locator('.settings-tabs').count(), 1);
    assert.equal(
      await p
        .locator('.settings-tabs')
        .getByRole('button', { name: 'Profil', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
    assert.equal(await p.locator('.profile-premium').count(), 1);
    assert.equal(await p.locator('h1').count(), 1);
    await p.getByRole('button', { name: 'Changer la couverture', exact: true }).click();
    await p.getByRole('button', { name: 'Dunes', exact: true }).click();
    await p.reload();
    await p.locator('.profile-cover img').waitFor();
    assert.ok((await p.locator('.profile-cover img').getAttribute('src')).includes('dunes'));
    if (width >= 768) {
      await p
        .locator('.desktop-rail')
        .getByRole('button', { name: /^Profil —/ })
        .click();
      await p.waitForURL('**/tabs/settings?tab=profile');
    }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await p.locator('.settings-tabs').getByRole('button', { name: 'Données', exact: true }).click();
    assert.equal(await p.locator('.profile-premium').count(), 0);
    await p.goBack();
    await p.locator('.profile-cover img').waitFor();
    await p.screenshot({
      path: `docs/design/validation/unified-profile/profile-${width}.png`,
      fullPage: true,
    });
    report.push({
      width,
      route: '/tabs/settings?tab=profile',
      settingsAccess: true,
      coverPersists: true,
      oneH1: true,
      noPageerror: true,
    });
    await p.close();
  }
  fs.writeFileSync(
    'docs/design/validation/unified-profile/results.json',
    JSON.stringify(report, null, 2),
  );
  await b.close();
  console.log(
    'PASS unified profile: settings link, desktop link, cover persistence, one H1, no overflow/pageerror at 390/1440',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
