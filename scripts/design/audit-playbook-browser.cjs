#!/usr/bin/env node
/**
 * Real-browser verification for the browser-dependent Playbook rules that
 * `scripts/audit-playbook.mjs` intentionally marks PARTIAL in static mode:
 *   - C02: 200% text zoom (`html { font-size: 200% }`) with zero horizontal overflow
 *   - H01: Keyboard-only Tab focus visibility + Escape dialog dismissal without focus trap
 *   - I02: Cumulative Layout Shift (CLS <= 0.10) measured via PerformanceObserver
 *   - J15: Responsive width sweep from 320 px to 1920 px with zero horizontal overflow
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;

const BASE_URL = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:3000';
const OUTPUT_PATH = path.resolve(
  process.cwd(),
  'docs/design/validation/playbook-browser-audit.json',
);

const PRIMARY_ROUTES = [
  '/tabs/home',
  '/bible/explorer/joh/3',
  '/tabs/memorization',
  '/tabs/progress',
  '/tabs/settings',
];

const VIEWPORT_WIDTHS = [320, 390, 768, 1024, 1440, 1920];

async function createSeededContext(
  browser,
  { width = 390, height = 844, locale = 'fr', mode = 'light' } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale,
    reducedMotion: 'reduce',
  });
  await context.addInitScript(
    (cfg) => {
      const entries = {
        'versyflow-settings-storage': JSON.stringify({
          uiLanguage: cfg.locale,
          bibleTranslation: 'lsg',
          onboardingCompleted: true,
        }),
        'versyflow:onboarding:completed': 'true',
        'versyflow:ui:language': cfg.locale,
        'versyflow:appearance:settings': JSON.stringify({ themeMode: cfg.mode }),
      };
      for (const [k, v] of Object.entries(entries)) {
        localStorage.setItem(`versyflow:mock-scope:v1:${k}`, v);
      }
      window.__vfCls = 0;
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) {
              window.__vfCls += entry.value;
            }
          }
        });
        obs.observe({ type: 'layout-shift', buffered: true });
      } catch {
        /* unsupported observer */
      }
    },
    { locale, mode },
  );
  return context;
}

async function signInMockIfNeeded(page) {
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);
  const demoBtn = page.locator('button:has-text("Sarah"), button[data-demo]').first();
  if (await demoBtn.count()) {
    await demoBtn.click();
    await page.waitForTimeout(300);
  }
}

async function main() {
  const executablePath = await chromium.executablePath();
  const browser = await pw.launch({
    headless: true,
    executablePath,
    args: chromium.args,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: ['/tmp/al2023/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
    },
  });

  const failures = [];
  const c02Zoom200 = [];
  const i02Cls = [];
  const j15Viewports = [];
  let h01Keyboard = null;

  try {
    // 1. C02 (200% font-size zoom at 390px and 1280px) + I02 (CLS <= 0.10)
    for (const width of [390, 1280]) {
      const ctx = await createSeededContext(browser, {
        width,
        height: 900,
        locale: 'fr',
        mode: 'light',
      });
      const page = await ctx.newPage();
      await signInMockIfNeeded(page);

      for (const route of PRIMARY_ROUTES) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(
          () =>
            document.querySelector('main, h1') && !document.querySelector('.route-loading-layer'),
          null,
          { timeout: 12000 },
        );
        await page.waitForTimeout(350);

        if (width === 390) {
          const cls = await page.evaluate(() => Number((window.__vfCls || 0).toFixed(4)));
          const passCls = cls <= 0.1;
          i02Cls.push({ route, cls, pass: passCls });
          if (!passCls) failures.push(`I02 CLS > 0.10 on ${route}: ${cls}`);
        }

        const zoomCheck = await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
          const scrollWidth = document.documentElement.scrollWidth;
          const innerWidth = window.innerWidth;
          const overflowPx = Math.max(0, scrollWidth - innerWidth);
          document.documentElement.style.fontSize = '';
          return { scrollWidth, innerWidth, overflowPx, pass: overflowPx <= 1 };
        });
        c02Zoom200.push({ route, width, ...zoomCheck });
        if (!zoomCheck.pass) {
          failures.push(
            `C02 200% zoom overflow on ${route} @${width}px: +${zoomCheck.overflowPx}px`,
          );
        }
      }
      await ctx.close();
    }

    // 2. J15: 320px .. 1920px responsive sweep across primary routes
    for (const width of VIEWPORT_WIDTHS) {
      const ctx = await createSeededContext(browser, {
        width,
        height: 900,
        locale: width === 320 ? 'ar' : 'fr',
        mode: width >= 1440 ? 'dark' : 'light',
      });
      const page = await ctx.newPage();
      await signInMockIfNeeded(page);

      for (const route of PRIMARY_ROUTES) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(
          () =>
            document.querySelector('main, h1') && !document.querySelector('.route-loading-layer'),
          null,
          { timeout: 12000 },
        );
        await page.waitForTimeout(200);
        const res = await page.evaluate(() => {
          const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
          return {
            resolved: location.pathname + location.search,
            overflowPx,
            pass: overflowPx <= 1,
          };
        });
        j15Viewports.push({ width, route, ...res });
        if (!res.pass) {
          failures.push(`J15 overflow on ${route} @${width}px: +${res.overflowPx}px`);
        }
      }
      await ctx.close();
    }

    // 3. H01: Keyboard Tab focus ring visibility + Escape closes mobile drawer with zero trap
    {
      const ctx = await createSeededContext(browser, {
        width: 390,
        height: 844,
        locale: 'fr',
        mode: 'dark',
      });
      const page = await ctx.newPage();
      await signInMockIfNeeded(page);
      await page.goto(`${BASE_URL}/tabs/home`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(
        () => document.querySelector('main, h1') && !document.querySelector('.route-loading-layer'),
        null,
        { timeout: 12000 },
      );

      const focusedSequence = [];
      for (let step = 0; step < 8; step += 1) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const cs = getComputedStyle(el);
          const hasVisibleFocus =
            (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
            cs.boxShadow !== 'none' ||
            el.classList.contains('skip-link');
          return {
            tag: el.tagName.toLowerCase(),
            text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
            hasVisibleFocus,
          };
        });
        if (info) focusedSequence.push(info);
      }

      // Open the mobile "More" / menu drawer via keyboard and dismiss via Escape
      const moreBtn = page.locator('nav button, button[aria-haspopup="dialog"]').last();
      let dialogOpenedAndDismissed = false;
      if (await moreBtn.count()) {
        await moreBtn.focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(250);
        const dialogOpen = (await page.locator('[role="dialog"]').count()) > 0;
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        const dialogClosed = (await page.locator('[role="dialog"]').count()) === 0;
        dialogOpenedAndDismissed = dialogOpen && dialogClosed;
      }

      const distinctFocused = new Set(focusedSequence.map((x) => `${x.tag}:${x.text}`)).size;
      const allVisibleFocus =
        focusedSequence.length >= 4 && focusedSequence.every((x) => x.hasVisibleFocus);
      const passH01 = distinctFocused >= 4 && allVisibleFocus && dialogOpenedAndDismissed;

      h01Keyboard = {
        steps: focusedSequence.length,
        distinctFocused,
        allVisibleFocus,
        dialogOpenedAndDismissed,
        sample: focusedSequence.slice(0, 5),
        pass: passH01,
      };
      if (!passH01) {
        failures.push(`H01 keyboard check failed: ${JSON.stringify(h01Keyboard)}`);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  const report = {
    date: '2026-11-29',
    scope:
      'Emulated Chromium verification for C02 (200% font zoom), H01 (keyboard focus & Escape dismissal), I02 (CLS <= 0.10), and J15 (320..1920px responsive sweep). Physical iOS/Android hardware (D02, D03, J01, J05) and legal review (K01) remain external.',
    failureCount: failures.length,
    failures,
    checks: {
      C02_zoom200: {
        cases: c02Zoom200.length,
        passed: c02Zoom200.filter((x) => x.pass).length,
        results: c02Zoom200,
      },
      H01_keyboard: h01Keyboard,
      I02_cls: {
        cases: i02Cls.length,
        passed: i02Cls.filter((x) => x.pass).length,
        results: i02Cls,
      },
      J15_viewports: {
        cases: j15Viewports.length,
        passed: j15Viewports.filter((x) => x.pass).length,
        widths: VIEWPORT_WIDTHS,
      },
    },
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify(
      {
        failureCount: report.failureCount,
        C02: `${report.checks.C02_zoom200.passed}/${report.checks.C02_zoom200.cases}`,
        H01: report.checks.H01_keyboard?.pass ?? false,
        I02: `${report.checks.I02_cls.passed}/${report.checks.I02_cls.cases}`,
        J15: `${report.checks.J15_viewports.passed}/${report.checks.J15_viewports.cases}`,
      },
      null,
      2,
    ),
  );
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
