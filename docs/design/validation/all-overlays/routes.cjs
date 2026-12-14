const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const out = 'docs/design/validation/all-overlays';
(async () => {
  const source = fs.readFileSync('src/main.tsx', 'utf8');
  const all = [...source.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
  const paths = [
    ...new Set([
      '/tabs/home',
      '/tabs/memorization',
      '/tabs/explore',
      '/tabs/progress',
      '/tabs/settings',
      ...all.filter(
        (p) =>
          p.startsWith('/') &&
          !p.includes(':') &&
          !['/', '/tabs', '/auth', '/splash', '/onboarding', '/dev'].includes(p) &&
          !p.startsWith('/auth/') &&
          !p.startsWith('/__dev/'),
      ),
    ]),
  ];
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  for (const width of [390, 1440])
    for (const mode of [width === 390 ? 'dark' : 'light']) {
      for (const route of paths.filter(
        (route) => !process.env.ROUTES || process.env.ROUTES.split(',').includes(route),
      )) {
        const p = await b.newPage({ viewport: { width, height: 900 } });
        let errors = [];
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
            'versyflow:appearance:settings': JSON.stringify({ themeMode: mode }),
          }))
            localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
        }, mode);
        errors = [];
        const r = { route, width, mode };
        try {
          await p.goto('http://127.0.0.1:3000' + route);
          await p
            .locator(width < 768 ? '.mobile-shell' : '.desktop-shell')
            .waitFor({ timeout: 10000 });
          await p.waitForTimeout(120);
          r.resolved = new URL(p.url()).pathname;
          r.horizontalOverflow = await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          );
          r.shell =
            (await p.locator(width < 768 ? '.mobile-shell' : '.desktop-shell').count()) === 1;
          if (width < 768) {
            await p.getByRole('button', { name: 'Plus', exact: true }).click({ timeout: 2500 });
            const d = p.getByRole('dialog');
            await d.waitFor({ timeout: 2500 });
            r.moreBounds = await d.evaluate((e) => {
              const r = e.getBoundingClientRect();
              return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
            });
            await p.keyboard.press('Escape');
            await d.waitFor({ state: 'hidden' });
            r.escape = (await p.getByRole('dialog').count()) === 0;
            await p.getByRole('button', { name: 'Plus', exact: true }).waitFor();
            await p
              .waitForFunction(
                () => document.activeElement?.getAttribute('aria-label') === 'Plus',
                {},
                { timeout: 1500 },
              )
              .catch(() => {});
            r.focusRestored = await p
              .getByRole('button', { name: 'Plus', exact: true })
              .evaluate((e) => e === document.activeElement);
          }
          r.errors = [...errors];
        } catch (e) {
          r.failure = e.message.split('\n')[0];
        }
        await p.close();
        results.push(r);
        if (r.failure || r.horizontalOverflow || r.errors?.length)
          console.log('ISSUE', JSON.stringify(r));
      }
      console.log('finished', width, mode, paths.length);
      fs.writeFileSync(
        out + (process.env.ROUTES ? '/rechecks.json' : '/routes.json'),
        JSON.stringify({ paths: paths.length, results }, null, 2),
      );
    }
  await b.close();
  console.log('DONE', results.length, 'route/viewport/theme cases');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
