const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
(async () => {
  const { declaredRoutePaths } = await import('./route-inventory.mjs');
  const source = fs.readFileSync('src/main.tsx', 'utf8');
  const paths = [
    ...new Set(
      declaredRoutePaths(source)
        .filter(
          (p) =>
            !['/', '/tabs', '/auth', '/onboarding', '/splash'].includes(p) &&
            !p.startsWith('/__dev') &&
            !p.startsWith('/dev'),
        )
        .map((p) =>
          p
            .replace(':bookId', 'joh')
            .replace(':chapterNumber', '3')
            .replace(':accountId', 'audit-missing')
            .replace(':challengeId', 'audit-missing')
            .replace(':step', '1')
            .replace(/:[^/]+/g, 'audit-missing'),
        )
        .concat([
          '/tabs/settings?tab=profile',
          '/tabs/settings?tab=params',
          '/comparison/translation?bookId=joh&chapter=3&verse=16',
        ]),
    ),
  ];
  const out = process.env.MATRIX_OUTPUT || 'docs/design/validation/audit-multilingual';
  fs.mkdirSync(out, { recursive: true });
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  try {
    for (const variant of [
      { width: 390, locale: 'fr', mode: 'light' },
      { width: 1440, locale: 'en', mode: 'dark' },
      { width: 320, locale: 'ar', mode: 'dark' },
    ]) {
      const context = await b.newContext({
        viewport: { width: variant.width, height: 900 },
        locale: variant.locale,
        reducedMotion: 'reduce',
      });
      await context.addInitScript((v) => {
        for (const [k, value] of Object.entries({
          'versyflow-settings-storage': JSON.stringify({
            uiLanguage: v.locale,
            bibleTranslation: 'lsg',
            onboardingCompleted: true,
          }),
          'versyflow:onboarding:completed': 'true',
          'versyflow:ui:language': v.locale,
          'versyflow:appearance:settings': JSON.stringify({ themeMode: v.mode }),
        }))
          localStorage.setItem('versyflow:mock-scope:v1:' + k, value);
      }, variant);
      for (const path of paths.filter(
        (p) => !process.env.MATRIX_PATHS || process.env.MATRIX_PATHS.split(',').includes(p),
      )) {
        const p = await context.newPage();
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        const row = { path, ...variant };
        try {
          await p.goto('http://127.0.0.1:3000' + path, { waitUntil: 'domcontentloaded' });
          await p.waitForFunction(
            () =>
              document.querySelector('main,h1,[role="dialog"]') &&
              !document.querySelector('.route-loading-layer'),
            null,
            { timeout: 12000 },
          );
          await p.waitForTimeout(150);
          Object.assign(
            row,
            await p.evaluate(() => ({
              resolved: location.pathname + location.search,
              dir: document.documentElement.dir,
              lang: document.documentElement.lang,
              overflow: document.documentElement.scrollWidth > innerWidth + 1,
              nativeSelects: document.querySelectorAll('select').length,
              headings: [...document.querySelectorAll('h1')].filter(
                (e) => e.getBoundingClientRect().height > 0 && !e.closest('[aria-hidden="true"]'),
              ).length,
              bodyChars: document.body.innerText.trim().length,
              untranslated: [
                ...new Set(
                  document.body.innerText.match(
                    /\b(?:comparison|settings|common|family|setup|stats)\.[A-Za-z][\w.]+\b/g,
                  ) || [],
                ),
              ],
            })),
          );
          row.errors = errors;
          if (row.overflow || errors.length || row.untranslated.length)
            await p.screenshot({ path: `${out}/${variant.locale}-${results.length}.png` });
        } catch (e) {
          row.failure = e.message.split('\n')[0];
          row.errors = errors;
        }
        await p.close();
        results.push(row);
      }
      await context.close();
      fs.writeFileSync(
        out + (process.env.MATRIX_PATHS ? '/rechecks.json' : '/results.json'),
        JSON.stringify({ paths: paths.length, results }, null, 2),
      );
      console.log('finished', variant, results.length, 'cases');
    }
  } finally {
    await b.close();
  }
  const issues = results.filter(
    (r) => r.failure || r.overflow || r.errors?.length || r.untranslated?.length,
  );
  fs.writeFileSync(
    out + (process.env.MATRIX_PATHS ? '/rechecks-summary.json' : '/summary.json'),
    JSON.stringify(
      {
        routes: paths.length,
        cases: results.length,
        issues,
        scope:
          'Initial mock render only; redirects are recorded, not counted as target screen coverage. Empty/error/offline/loading and mutations require separate scenarios.',
      },
      null,
      2,
    ),
  );
  console.log('DONE', results.length, 'cases', issues.length, 'issues');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
