const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const assert = require('node:assert/strict');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
function readModule(file) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { exports },
  );
  return exports;
}
const { SUPPORTED_LANGUAGES } = readModule('src/domains/i18n/config.ts');
const out = 'docs/design/validation/world-languages';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const rows = [];
  try {
    for (const locale of SUPPORTED_LANGUAGES) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 1000 },
        locale: locale.code,
        reducedMotion: 'reduce',
      });
      await context.addInitScript((code) => {
        const prefix = 'versyflow:mock-scope:v1:';
        localStorage.setItem(
          prefix + 'versyflow-settings-storage',
          JSON.stringify({ uiLanguage: code, bibleTranslation: 'lsg', onboardingCompleted: true }),
        );
        localStorage.setItem(prefix + 'versyflow:ui:language', code);
      }, locale.code);
      const page = await context.newPage(),
        errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const row = { locale: locale.code, expectedDirection: locale.rtl ? 'rtl' : 'ltr' };
      try {
        const data = readModule(`src/i18n/locales/${locale.code}.ts`)[
          locale.code === 'zh-Hant' ? 'zhHant' : locale.code
        ];
        await page.goto('http://127.0.0.1:3000/tabs/home');
        await page
          .getByRole('button', { name: data.settingsPolish.more, exact: true })
          .waitFor({ timeout: 15000 });
        assert.equal(await page.locator('html').getAttribute('lang'), locale.code);
        assert.equal(await page.locator('html').getAttribute('dir'), row.expectedDirection);
        const flat = readModule('src/i18n/flatten-resources.ts').flattenNamespaces(data, [
          'settingsPolish',
          'nav',
          'family',
          'shell',
        ]);
        for (const destination of [0, 1, 2, 3, 4])
          await page
            .locator('.mobile-tabs')
            .getByRole('button', {
              name: flat[`settingsPolish.destination${destination}`],
              exact: true,
            })
            .waitFor();
        for (const key of ['week', 'calendarHint', 'now', 'resume', 'today']) {
          await page.getByText(data.homeDesign[key], { exact: true }).first().waitFor();
        }
        row.homeTargetResources = true;
        const dateText = await page.locator('.home-editorial header p').first().textContent();
        assert.doesNotMatch(dateText, /M11|SA1|undefined/);
        row.calendarHeader = dateText;
        const numberingSystem = require('../../src/i18n/calendar-data.json')[locale.code]
          .numberingSystem;
        const firstDay = await page.evaluate((system) => {
          const monday = new Date();
          monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
          return new Intl.NumberFormat('en', {
            numberingSystem: system,
            useGrouping: false,
          }).format(monday.getDate());
        }, numberingSystem);
        const calendar = page.getByRole('region', { name: data.homeDesign.week, exact: true });
        assert.equal(
          await calendar.locator('ol > li > span:nth-child(2)').first().textContent(),
          firstDay,
        );
        row.calendarDigits = numberingSystem;

        const pluralCategories = await page.evaluate(
          (code) => new Intl.PluralRules(code).resolvedOptions(),
          locale.code,
        );
        assert.equal(pluralCategories.locale.split('-')[0], locale.code.split('-')[0]);
        row.pluralCategories = pluralCategories.pluralCategories;
        await page.getByRole('button', { name: data.settingsPolish.more, exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        await dialog.getByText(data.settingsPolish.moreHint, { exact: true }).waitFor();
        await dialog.getByText(data.settingsPolish.customizeNav, { exact: true }).waitFor();
        await dialog.getByText(flat['settingsPolish.destination31'], { exact: true }).waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        await page.evaluate(() => document.fonts.ready);
        row.scriptFont = await page.evaluate(() => {
          const family = document.documentElement.style
            .getPropertyValue('--locale-font')
            .replace(/["']/g, '')
            .trim();
          return {
            family,
            loaded:
              !family ||
              [...document.fonts].some(
                (font) => font.family.replace(/["']/g, '') === family && font.status === 'loaded',
              ),
          };
        });
        assert.equal(row.scriptFont.loaded, true);
        if (['fa', 'sd', 'zh-Hant', 'hi', 'yo', 'dz'].includes(locale.code))
          await page.screenshot({ path: `${out}/more-${locale.code}.png` });
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await page.getByRole('button', { name: data.shell.openMenu, exact: true }).click();
        const drawer = page.getByRole('dialog');
        await drawer.waitFor();
        // Mobile deliberately has no heading above its first group; Practice is checked on desktop.
        for (const key of [
          'subtitle',
          'viewProfile',
          'search',
          'library',
          'progress',
          'appearance',
        ]) {
          await drawer.getByText(data.drawer[key], { exact: true }).first().waitFor();
        }
        assert.equal(
          await drawer.evaluate((element) => element.scrollWidth > element.clientWidth + 1),
          false,
        );
        row.drawerTargetResources = true;
        if (['ar', 'zh-Hant'].includes(locale.code))
          await page.screenshot({ path: `${out}/drawer-${locale.code}.png` });
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'hidden' });
        await page.setViewportSize({ width: 1280, height: 1000 });
        const rail = page.locator('.desktop-rail');
        await rail.waitFor();
        await rail.getByRole('button', { name: data.shell.newSession, exact: true }).waitFor();
        for (const key of ['practice', 'library', 'progress'])
          await rail.getByText(data.drawer[key], { exact: true }).waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        row.desktopSidebarTargetResources = true;
        await rail.getByText(data.profile.localMode, { exact: true }).waitFor();
        await rail.getByText(data.settingsPolish.onThisDevice, { exact: true }).waitFor();
        await page
          .locator('.home-editorial')
          .getByRole('button', { name: data.review.startReview, exact: true })
          .waitFor();
        const dueText = (
          await page.locator('.home-editorial aside .text-5xl').textContent()
        ).trim();
        const digits = await page.evaluate(
          (system) =>
            Array.from({ length: 10 }, (_, n) =>
              new Intl.NumberFormat('en', { numberingSystem: system, useGrouping: false }).format(
                n,
              ),
            ).join(''),
          numberingSystem,
        );
        const group = require('../../src/i18n/calendar-data.json')[locale.code].group;
        assert.ok(
          dueText.length > 0 &&
            [...dueText].every(
              (character) => digits.includes(character) || group.includes(character),
            ),
        );
        row.localStatusTargetResources = true;
        row.dueCountNativeDigits = true;

        if (['fa', 'zh-Hant'].includes(locale.code))
          await page.screenshot({ path: `${out}/sidebar-${locale.code}.png` });

        assert.deepEqual(errors, []);
        row.moreTargetResources = true;
        row.errors = errors;
        row.passed = true;
      } catch (error) {
        row.failure = error.message;
        row.errors = errors;
        row.url = page.url();
        console.error('FAIL', locale.code, error.message.split('\n')[0]);
      }
      rows.push(row);
      fs.writeFileSync(out + '/results.json', JSON.stringify(rows, null, 2));
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log('DONE', rows.filter((row) => row.passed).length, '/', rows.length);
  if (rows.some((row) => !row.passed)) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
