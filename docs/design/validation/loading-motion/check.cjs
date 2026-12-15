const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const out = 'docs/design/validation/loading-motion';

async function launchBrowser() {
  const executablePath = await chromium.executablePath();
  const libraryPath = path.join(path.dirname(executablePath), 'al2023', 'lib');
  if (fs.existsSync(libraryPath)) {
    process.env.LD_LIBRARY_PATH = [
      libraryPath,
      ...(process.env.LD_LIBRARY_PATH || '')
        .split(':')
        .filter((entry) => entry && entry !== libraryPath),
    ].join(':');
  }
  return pw.launch({ headless: true, executablePath, args: chromium.args });
}

(async () => {
  const results = [];
  for (const [width, reduced] of [
    [390, false],
    [1440, false],
    [390, true],
  ]) {
    const b = await launchBrowser();
    const p = await b.newPage({
      viewport: { width, height: 1000 },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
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
      window.__motionMetrics = { frames: [], shifts: [], animations: [] };
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        if (this.matches?.('.route-loading-layer,.route-page,.route-view'))
          window.__motionMetrics.animations.push({
            target: this.className,
            duration: options?.duration,
            at: performance.now(),
          });
        return animate.call(this, keyframes, options);
      };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries())
            if (!e.hadRecentInput) window.__motionMetrics.shifts.push(e.value);
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {}
      setInterval(() => {
        const el = document.querySelector('.route-loading-layer');
        if (el)
          window.__motionMetrics.frames.push({
            at: performance.now(),
            opacity: Number(getComputedStyle(el).opacity),
            shapes: el.querySelectorAll('.measured-skeleton-shape').length,
          });
      }, 16);
    });
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route(
      /(?:\/assets\/notes-[^/]+\.js(?:\?|$)|\/app\/notes\.tsx(?:\?|$))/,
      async (route) => {
        await gate;
        await route.continue();
      },
    );
    await p.goto('http://127.0.0.1:3000/notes', { waitUntil: 'domcontentloaded' });
    const loading = p.locator('.route-loading-layer');
    await loading.waitFor();
    await p.locator('[data-skeleton-route="/notes"]').waitFor();
    assert.equal(await p.locator(width < 768 ? '.mobile-tabs' : '.desktop-rail').count(), 1);
    await p.waitForFunction(
      () =>
        Number(getComputedStyle(document.querySelector('.route-loading-layer')).opacity) >= 0.99,
    );
    const skeleton = await p.locator('[data-skeleton-route]').evaluate((e) => ({
      route: e.dataset.skeletonRoute,
      sampled: e.dataset.skeletonViewport,
      height: e.firstElementChild.nextElementSibling.getBoundingClientRect().height,
      shapes: e.querySelectorAll('.measured-skeleton-shape').length,
      surfaces: e.querySelectorAll('.measured-skeleton-surface').length,
    }));
    await p.screenshot({
      path: `${out}/notes-skeleton-${width}-${reduced ? 'reduced' : 'motion'}.png`,
      animations: 'disabled',
      timeout: 15000,
    });
    release();
    await loading.waitFor({ state: 'hidden', timeout: 10000 });
    await p.waitForTimeout(500);
    const timing = await p.evaluate(() => window.__motionMetrics);
    const frames = timing.frames;
    const first = frames[0],
      peak = frames.find((f) => f.opacity >= 0.999),
      last = frames.at(-1);
    const measured = {
      nativeAnimations: timing.animations,
      presenceMs: last.at - first.at,
      entryMs: peak ? peak.at - first.at : null,
      cls: timing.shifts.reduce((a, b) => a + b, 0),
    };
    assert.ok(measured.presenceMs >= 390);
    if (!reduced) {
      assert.ok(timing.animations.length >= 2);
      assert.ok(timing.animations.every((a) => a.duration === 400));
    } else assert.equal(timing.animations.length, 0);
    if (!reduced)
      assert.ok(measured.entryMs >= 300 && measured.entryMs <= 550, JSON.stringify(measured));
    else assert.ok(measured.entryMs < 100, JSON.stringify(measured));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await p.screenshot({
      path: `${out}/notes-ready-${width}-${reduced ? 'reduced' : 'motion'}.png`,
      animations: 'disabled',
      timeout: 15000,
    });
    if (width < 768) {
      await p.getByRole('button', { name: 'Plus', exact: true }).click();
      await p.getByRole('dialog').getByRole('button', { name: 'Réglages', exact: true }).click();
      await p.waitForURL('**/tabs/settings');
      await p.locator('.settings-tabs').waitFor();
      await p.waitForTimeout(450);
      assert.equal(await p.locator('.route-view').count(), 1);
    }
    assert.deepEqual(errors, []);
    results.push({ width, reduced, skeleton, measured, errors });
    await b.close();
  }
  fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2) + '\n');
  console.log('PASS measured loader/page transitions', JSON.stringify(results));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
