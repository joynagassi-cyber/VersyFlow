// Cross-script typography, RTL, dark/light, narrow/desktop; static mock :3000.
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const out = process.env.LAYOUT_OUTPUT || 'docs/design/validation/world-script-layouts';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await pw.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: true,
  });
  const results = [];
  try {
    for (const locale of process.env.LAYOUT_LOCALES?.split(',') ?? [
      'ar',
      'fa',
      'sd',
      'zh-Hant',
      'hi',
      'dz',
      'yo',
      'ru',
    ])
      for (const mode of ['light', 'dark'])
        for (const width of [320, 1280]) {
          const context = await browser.newContext({
            locale,
            viewport: { width, height: 1000 },
            colorScheme: mode,
            reducedMotion: 'reduce',
          });
          await context.addInitScript(
            ({ locale, mode }) => {
              for (const [key, value] of Object.entries({
                'versyflow-settings-storage': JSON.stringify({
                  uiLanguage: locale,
                  bibleTranslation: 'lsg',
                  onboardingCompleted: true,
                }),
                'versyflow:onboarding:completed': 'true',
                'versyflow:ui:language': locale,
                'versyflow:appearance:settings': JSON.stringify({ themeMode: mode }),
              }))
                localStorage.setItem('versyflow:mock-scope:v1:' + key, value);
            },
            { locale, mode },
          );
          const page = await context.newPage(),
            errors = [];
          page.on('pageerror', (error) => errors.push(error.message));
          // Enter through the real mock sign-in flow. Global onboarding storage alone
          // does not establish an account-scoped session for protected reader routes.
          await page.goto('http://127.0.0.1:3000/auth/login');
          await page.locator('input[type="email"]').fill(`script-layout-${locale}@example.test`);
          await page.locator('input[type="password"]').fill('synthetic-layout-audit-only');
          await page.locator('button[type="submit"]').click();
          await page.waitForURL('**/tabs/home');

          for (const route of ['/tabs/home', '/bible/chapter/joh/3']) {
            const row = { locale, mode, width, route };
            try {
              await page.goto('http://127.0.0.1:3000' + route);
              await page.waitForFunction(
                () =>
                  !document.querySelector('.route-loading-layer') && document.querySelector('h1'),
              );
              if (route.includes('chapter')) await page.waitForURL('**/bible/explorer/joh/3');
              if (route.includes('chapter'))
                await page.locator('.verse-flow:visible').first().waitFor();
              else await page.locator('.home-editorial').waitFor();
              await page.evaluate(() => document.fonts.ready);
              const state = await page.evaluate(() => ({
                lang: document.documentElement.lang,
                mode: document.documentElement.dataset.theme,
                overflow: document.documentElement.scrollWidth > innerWidth + 1,
              }));
              assert.equal(state.lang, locale);
              assert.equal(state.mode, mode);
              assert.equal(state.overflow, false);
              if (route.includes('chapter')) {
                const metrics = await page
                  .locator('.verse-flow:visible')
                  .first()
                  .evaluate((element) => {
                    const style = getComputedStyle(element),
                      canvas = document.createElement('canvas'),
                      ctx = canvas.getContext('2d');
                    const phrase = 'Au commencement était la Parole';
                    const font = (family) =>
                      `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${family}`;
                    ctx.font = font(style.fontFamily);
                    const withScript = ctx.measureText(phrase).width;
                    ctx.font = font(style.fontFamily.replace(/"VersyFlow Noto[^\"]+",?\s*/g, ''));
                    const withoutScript = ctx.measureText(phrase).width;
                    return { family: style.fontFamily, withScript, withoutScript };
                  });
                assert.ok(metrics.withScript > 0);
                assert.ok(
                  Math.abs(metrics.withScript - metrics.withoutScript) < 0.1,
                  'Script fallback changed Latin Bible typography',
                );
                row.latinTypography = metrics;
              }
              assert.deepEqual(errors, []);
              row.passed = true;
              if (
                route.includes('chapter') &&
                width === 320 &&
                mode === 'dark' &&
                ['ar', 'dz'].includes(locale)
              )
                await page.screenshot({ path: `${out}/reader-${locale}-${mode}-${width}.png` });
            } catch (error) {
              row.failure = error.message.split('\n')[0];
              row.errors = [...errors];
              await page.screenshot({ path: `${out}/failure-${locale}-${mode}-${width}.png` });
              console.error('FAIL', locale, mode, width, route, row.failure);
            }
            results.push(row);
            fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
          }
          await context.close();
        }
  } finally {
    await browser.close();
  }
  console.log('DONE', results.filter((row) => row.passed).length, '/', results.length);
  if (results.some((row) => !row.passed)) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
