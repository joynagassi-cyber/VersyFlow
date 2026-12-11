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
  const report = [];
  for (const mode of ['light', 'dark'])
    for (const glass of [false, true])
      for (const width of [390, 767, 768, 893, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 } });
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
              }),
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + key, value);
          },
          { mode, glass },
        );
        await page.goto('http://127.0.0.1:3002/tabs/settings');
        await page
          .locator('.settings-tabs')
          .getByRole('button', { name: 'Paramètres', exact: true })
          .click();
        const values = await page.evaluate(() => {
          const rect = (e) => {
            const r = e.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom };
          };
          const pixel = (color) => {
            const c = document.createElement('canvas');
            c.width = c.height = 1;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const luminance = (rgb) =>
            rgb
              .map((v) => {
                v /= 255;
                return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
              })
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
          const contrast = (a, b) => {
            const x = luminance(a),
              y = luminance(b);
            return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
          };
          const cards = [...document.querySelectorAll('.settings-group-card')];
          const checks = cards.map((e) => {
            const s = getComputedStyle(e);
            const secondary = e.querySelector('.text-text-secondary,.text-text-muted');
            return {
              border: s.borderTopWidth,
              shadow: s.boxShadow,
              radius: s.borderTopLeftRadius,
              contrast: secondary
                ? contrast(pixel(getComputedStyle(secondary).color), pixel(s.backgroundColor))
                : null,
            };
          });
          const nav = document.querySelector('.mobile-tabs'),
            panel = document.querySelector('.desktop-inset'),
            rail = document.querySelector('.desktop-rail');
          const scroller = document.querySelector('.settings-premium');
          scroller.scrollTop = scroller.scrollHeight;
          const last = [...scroller.querySelectorAll('button')].at(-1);
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            bodyScroll: document.scrollingElement.scrollHeight > innerHeight,
            cards: checks,
            nav: nav && rect(nav),
            buttons: nav && [...nav.querySelectorAll('button')].map(rect),
            last: rect(last),
            panel: panel && {
              ...rect(panel),
              border: getComputedStyle(panel).borderTopWidth,
              radius: getComputedStyle(panel).borderTopLeftRadius,
            },
            rail: rail && {
              bg: getComputedStyle(rail).backgroundColor,
              border: getComputedStyle(rail).borderRightWidth,
              shadow: getComputedStyle(rail).boxShadow,
            },
            settings: rail && rect(rail.querySelector('.rail-settings')),
          };
        });
        assert.equal(values.overflow, false);
        assert.equal(values.bodyScroll, false);
        for (const card of values.cards) {
          assert.equal(card.border, '0px');
          assert.equal(card.shadow, 'none');
          assert.equal(card.radius, '14px');
          if (card.contrast) assert.ok(card.contrast >= 4.5, JSON.stringify(card));
        }
        if (width < 768) {
          assert.equal(values.panel, null);
          assert.ok(values.nav);
          for (const b of values.buttons) {
            assert.ok(b.width >= 48);
            assert.ok(b.height >= 48);
          }
          assert.ok(values.last.bottom < values.nav.y);
          assert.equal(values.nav.x, 16);
          assert.equal(values.nav.bottom, 976);
        } else {
          assert.ok(values.panel);
          assert.equal(values.nav, null);
          assert.equal(values.panel.border, '1px');
          assert.equal(values.panel.radius, '16px');
          assert.equal(values.panel.y, 10);
          assert.equal(values.rail.border, '0px');
          assert.equal(values.rail.shadow, 'none');
          assert.ok(values.settings.y > 800);
          await page.keyboard.press('Tab');
          for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
          assert.ok(
            await page.evaluate(
              () =>
                document.activeElement instanceof HTMLButtonElement ||
                document.activeElement instanceof HTMLAnchorElement,
            ),
          );
          await page
            .locator('.desktop-rail')
            .getByRole('button', { name: 'Replier la navigation', exact: true })
            .focus();
          await page.keyboard.press('Enter');
          assert.equal(await page.locator('.desktop-rail').getAttribute('data-collapsed'), 'true');
          await page.keyboard.press('Enter');
        }
        report.push({ mode, glass, width, ...values });
        await page.close();
      }
  fs.writeFileSync(
    'docs/design/validation/inset-after/verification.json',
    JSON.stringify(report, null, 2),
  );
  console.log(
    'PASS 20 combinations: breakpoint / shell scroll / card borders+shadows / secondary contrast >=4.5 / nav targets+clearance / keyboard+collapse',
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
