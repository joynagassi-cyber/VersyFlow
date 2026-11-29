/** Generate geometry from rendered pages, not guessed card counts.
 * No text, names, images, URLs or form values are saved; only numeric rectangles.
 * Run against a stable mock build: LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/design/capture-skeleton-layouts.cjs
 */
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
(async () => {
  const main = fs.readFileSync('src/main.tsx', 'utf8');
  const paths = [
    ...new Set([
      '/tabs/home',
      '/tabs/memorization',
      '/tabs/progress',
      '/tabs/settings',
      '/tabs/settings?tab=params',
      '/tabs/settings?tab=profile',
      '/bible/explorer/joh',
      '/bible/explorer/joh/3',
      ...[...main.matchAll(/path="([^"]+)"/g)]
        .map((m) => m[1])
        .filter(
          (p) =>
            p.startsWith('/') &&
            !p.includes(':') &&
            ![
              '/',
              '/tabs',
              '/auth',
              '/splash',
              '/onboarding',
              '/dev',
              '/profile',
            ].includes(p) &&
            !p.startsWith('/auth/') &&
            !p.startsWith('/__dev/'),
        ),
    ]),
  ];
  const previous =
    process.env.CAPTURE_PATHS && fs.existsSync('src/design/route-layouts.json')
      ? JSON.parse(fs.readFileSync('src/design/route-layouts.json', 'utf8'))
      : { layouts: {}, failures: [] };
  const data = {
    ...previous,
    version: 1,
    viewportHeight: 1000,
    locale: 'fr',
    dataMode: 'mock',
    appearance: 'defaults',
    generatedAt: new Date().toISOString(),
  };
  for (const viewport of process.env.CAPTURE_WIDTHS
    ? process.env.CAPTURE_WIDTHS.split(',').map(Number)
    : [320, 390, 768, 1440]) {
    const b = await pw.launch({
      headless: true,
      executablePath: await chromium.executablePath(),
      args: chromium.args,
    });
    const context = await b.newContext({
      viewport: { width: viewport, height: 1000 },
      reducedMotion: 'reduce',
    });
    for (const path of paths.filter(
      (p) =>
        !process.env.CAPTURE_PATHS ||
        process.env.CAPTURE_PATHS.split(',').includes(p),
    )) {
      const p = await context.newPage();
      await p.addInitScript(() => {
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
      try {
        await p.goto('http://127.0.0.1:3000' + path);
        await p.locator('.route-page').last().waitFor({ timeout: 10000 });
        await p.waitForFunction(
          () => {
            const r = document.querySelector('.route-page');
            return (
              r &&
              r.textContent.trim().length > 0 &&
              !r.querySelector('.skeleton,[aria-busy="true"]')
            );
          },
          {},
          { timeout: 6000 },
        );
        await p
          .locator('.route-loading-layer')
          .waitFor({ state: 'hidden', timeout: 6000 });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(60);
        const result = await p
          .locator('.route-page')
          .last()
          .evaluate((root) => {
            const origin = root.getBoundingClientRect();
            const shapes = [],
              surfaces = [];
            const round = (n) => Math.round(n);
            const add = (target, r, radius = 3) => {
              if (
                r.width < 3 ||
                r.height < 3 ||
                r.right <= origin.left ||
                r.left >= origin.right ||
                r.top < origin.top - 2
              )
                return;
              target.push([
                round(r.left - origin.left),
                round(r.top - origin.top),
                round(Math.min(r.width, origin.right - r.left)),
                round(r.height),
                round(Math.min(radius, 24)),
              ]);
            };
            const hidden = (e) =>
              !e.getClientRects().length ||
              getComputedStyle(e).visibility === 'hidden' ||
              getComputedStyle(e).display === 'none' ||
              e.closest('.sr-only,[hidden],.route-loading-layer');
            for (const e of root.querySelectorAll(
              'input,textarea,select,button,img,svg,canvas,[role="progressbar"]',
            )) {
              if (
                hidden(e) ||
                (e.closest('svg') && e.tagName.toLowerCase() !== 'svg')
              )
                continue;
              const r = e.getBoundingClientRect();
              if (e.tagName === 'BUTTON') {
                if (r.height < 180)
                  add(
                    surfaces,
                    r,
                    parseFloat(getComputedStyle(e).borderRadius) || 8,
                  );
              } else
                add(
                  shapes,
                  r,
                  parseFloat(getComputedStyle(e).borderRadius) || 4,
                );
            }
            for (const e of root.querySelectorAll('section,article,div,li')) {
              if (hidden(e) || e.closest('button')) continue;
              const s = getComputedStyle(e),
                r = e.getBoundingClientRect(),
                rad = parseFloat(s.borderRadius);
              if (
                rad >= 8 &&
                r.height >= 48 &&
                r.height < origin.height * 1.3 &&
                r.width > 60
              )
                add(surfaces, r, rad);
            }
            const walker = document.createTreeWalker(
              root,
              NodeFilter.SHOW_TEXT,
            );
            while (walker.nextNode()) {
              const node = walker.currentNode,
                e = node.parentElement;
              if (
                !node.textContent.trim() ||
                !e ||
                hidden(e) ||
                e.closest('svg,button option,script,style')
              )
                continue;
              const range = document.createRange();
              range.selectNodeContents(node);
              for (const r of range.getClientRects()) add(shapes, r, 3);
            }
            const height = Math.max(
              origin.height,
              ...shapes.map((s) => s[1] + s[3]),
            );
            return {
              width: round(origin.width),
              height: round(height),
              shapes: shapes.slice(0, 1000),
              surfaces: surfaces.slice(0, 160),
            };
          });
        data.layouts[path] ??= {};
        data.layouts[path][viewport] = result;
        data.failures = data.failures.filter(
          (f) => f.path !== path || f.viewport !== viewport,
        );
      } catch (e) {
        data.failures.push({ path, viewport, error: e.message.split('\n')[0] });
      } finally {
        await p.close();
      }
    }
    await b.close();
    console.log(
      'captured',
      viewport,
      Object.keys(data.layouts).length,
      'routes',
      'failures',
      data.failures.length,
    );
    fs.writeFileSync('src/design/route-layouts.json', JSON.stringify(data));
  }
  console.log(
    'DONE',
    paths.length,
    'routes',
    data.failures.length,
    'unmeasured states',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
