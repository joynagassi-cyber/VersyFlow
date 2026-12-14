const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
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
  await page.goto('http://127.0.0.1:3003/tabs/home', { timeout: 120000 });
  await page.locator('.home-passage-editorial').waitFor({ timeout: 120000 });
  await page.evaluate(async () => {
    window.qaStore = (await import('/src/store/appearance-store.ts')).useAppearanceStore;
    window.qaPresets = (await import('/src/theme/preset-catalog.ts')).PRESET_CATALOG;
    window.qaImages = (await import('/src/theme/theme-catalog.ts')).ALL_THEMES;
    window.qaGlass = (await import('/src/store/appearance-store.ts')).GLASS_PRESETS;
  });
  await page.addStyleTag({
    content: '*,*::before,*::after{transition:none!important;animation:none!important}',
  });
  const meta = await page.evaluate(() => ({
    presets: window.qaPresets.map((p) => p.id),
    images: window.qaImages.map((p) => p.id),
  }));
  const results = [];
  const cases = [];
  for (const preset of meta.presets)
    for (const mode of ['light', 'dark'])
      for (const material of ['none', 'net', 'equilibre', 'doux', 'opaque'])
        cases.push({ preset, mode, material });
  for (const image of meta.images)
    for (const mode of ['light', 'dark'])
      cases.push({ preset: 'blue-enterprise', mode, material: 'net', image });
  const measure = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    const rgba = (value) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].map((v, i) => (i === 3 ? v / 255 : v));
    };
    const blend = (front, back) =>
      front.slice(0, 3).map((v, i) => v * front[3] + back[i] * (1 - front[3]));
    const luminance = (c) =>
      c
        .map((v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        })
        .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => {
      const x = luminance(a),
        y = luminance(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const root = getComputedStyle(document.documentElement);
    const base = rgba(root.getPropertyValue('--bg'));
    const readings = [];
    for (const e of document.querySelectorAll(
      '.home-editorial .text-text-secondary,.home-passage-editorial h2,.home-passage-editorial p,.mobile-tabs .tab-label',
    )) {
      if (!e.textContent.trim() || !e.getBoundingClientRect().height) continue;
      let chain = [];
      let n = e;
      while (n && n !== document.documentElement) {
        chain.unshift(n);
        n = n.parentElement;
      }
      let bg = base.slice(0, 3),
        opacity = 1;
      for (const el of chain) {
        const s = getComputedStyle(el);
        bg = blend(rgba(s.backgroundColor), bg);
        opacity *= Number(s.opacity);
      }
      const s = getComputedStyle(e),
        fg = rgba(s.color);
      fg[3] *= opacity;
      readings.push({
        text: e.textContent.trim().slice(0, 44),
        ratio: ratio(blend(fg, bg), bg),
        color: s.color,
        bg,
      });
    }
    return {
      theme: document.documentElement.dataset.theme,
      min: Math.min(...readings.map((r) => r.ratio)),
      bad: readings.filter((r) => r.ratio < 4.5),
      overflow: document.documentElement.scrollWidth > innerWidth,
      cardRadius: getComputedStyle(document.querySelector('.home-passage-editorial')).borderRadius,
    };
  };
  for (const width of process.argv.includes('--pilot') ? [390] : [390, 893]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const entry of process.argv.includes('--pilot')
      ? cases.filter((e) => ['none', 'net'].includes(e.material) && !e.image)
      : cases) {
      await page.evaluate(async (entry) => {
        const g =
          entry.material === 'none' ? window.qaGlass.opaque : window.qaGlass[entry.material];
        window.qaStore.setState({
          presetId: entry.preset,
          themeMode: entry.mode,
          backgroundType: entry.image ? 'image' : entry.material === 'none' ? 'none' : 'gradient',
          gradientId: entry.image || entry.material === 'none' ? null : 'warm-flame',
          colorThemeId: entry.image || null,
          glassSettings: g,
          reducedTransparency: false,
          highContrast: false,
        });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }, entry);
      await page.locator('.home-passage-editorial').waitFor();
      const data = await page.evaluate(measure);
      results.push({ ...entry, width, ...data });
    }
    console.log(width, 'completed', cases.length);
  }
  fs.mkdirSync('docs/design/validation/navigation-profile', { recursive: true });
  fs.writeFileSync(
    'docs/design/validation/navigation-profile/theme-audit.json',
    JSON.stringify({ meta, results }, null, 2),
  );
  console.log(
    'cases',
    results.length,
    'bad',
    results.filter((r) => r.bad.length).length,
    'overflow',
    results.filter((r) => r.overflow).length,
  );
  console.log(JSON.stringify(results.filter((r) => r.bad.length).slice(0, 8), null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
