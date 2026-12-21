import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const baseArg = process.argv.indexOf('--base');
const BASE = baseArg >= 0 ? process.argv[baseArg + 1] : 'http://127.0.0.1:12006';
const OUT = new URL('.', import.meta.url).pathname;
const SHOTS = join(OUT, 'screenshots');
const ACCOUNT = 'usr_demo0000000000000000000000000';
const PREFIX = 'versyflow:mock-scope:v1:';

const APPEARANCE = (theme) => ({
  themeMode: theme,
  accent: 'lara-red',
  presetId: 'lara-red',
  backgroundType: 'none',
  gradientId: null,
  uiFontId: 'system',
  colorThemeId: null,
  fontSize: 16,
  showVerseNumbers: true,
  reminderFrequency: 1,
  reminderEnabled: false,
  sessionGoal: 3,
  focusMode: false,
  reducedTransparency: false,
  highContrast: false,
  reminderTime: '09:00',
  bibleFontFamily: 'source-serif-4',
  bibleFontSize: 19,
  bibleLineHeight: 1.75,
  bibleLetterSpacing: 0.01,
  bibleLineLength: 42,
});

function seed({ theme, account, prefix, appearance }) {
  const put = (key, value) => localStorage.setItem(key, value);
  put('versyflow:data-mode', 'mock');
  put(`${prefix}versyflow:onboarding:completed`, 'true');
  put(`${prefix}versyflow:ui:language`, 'fr');
  put(`${prefix}versyflow:bible:translation`, 'lsg');
  put(
    `${prefix}versyflow-settings-storage`,
    JSON.stringify({
      uiLanguage: 'fr',
      bibleTranslation: 'lsg',
      bibleVersionType: 'classical',
      onboardingCompleted: true,
    }),
  );
  put(
    `${prefix}versyflow:onboarding:completed:v2:${account}`,
    JSON.stringify({ version: 2, accountId: account }),
  );
  put(
    `${prefix}versyflow-profile-storage`,
    JSON.stringify({
      state: {
        activeProfileId: 'prof_demo',
        profiles: [
          {
            id: 'prof_demo',
            accountId: account,
            displayName: 'Ami de la Parole',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            status: 'active',
          },
        ],
      },
      version: 0,
    }),
  );
  put(`${prefix}versyflow:appearance:settings`, JSON.stringify(appearance));
}

mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const results = [];

for (const width of [390, 1440]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 844 : 900 },
      reducedMotion: 'reduce',
    });
    await context.addInitScript(seed, {
      theme,
      account: ACCOUNT,
      prefix: PREFIX,
      appearance: APPEARANCE(theme),
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
    });

    await page.goto(`${BASE}/settings/appearance`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /Thème et apparence/ }).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Texte' }).first().click();
    const sliders = page.locator('input[type="range"]');
    await sliders.first().waitFor({ timeout: 5000 });
    const count = await sliders.count();
    const visibleValues = (await page.locator('.appearance-slider-value').allInnerTexts()).map(
      (value) => value.trim(),
    );
    const accessibleValues = [];
    for (let index = 0; index < count; index += 1) {
      accessibleValues.push(
        (await sliders.nth(index).getAttribute('aria-valuetext'))?.trim() ?? null,
      );
    }

    const problems = [];
    if (count < 2) problems.push(`curseurs=${count}`);
    if (count !== visibleValues.length) problems.push(`valeurs visibles=${visibleValues.length}`);
    accessibleValues.forEach((value, index) => {
      if (!value) problems.push(`curseur ${index + 1} sans aria-valuetext`);
      else if (value !== visibleValues[index])
        problems.push(`curseur ${index + 1}: ${value} ≠ ${visibleValues[index]}`);
    });
    if (!accessibleValues.some((value) => value && /px|em|ch/.test(value))) {
      problems.push('aucune unité dans les valeurs annoncées');
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) problems.push(`overflow=${overflow}px`);

    const capture = (width === 390 && theme === 'light') || (width === 1440 && theme === 'dark');
    let screenshot = null;
    if (capture) {
      screenshot = join(SHOTS, `${width}-${theme}-appearance-sliders.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
    }

    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
    results.push({
      width,
      theme,
      ok: problems.length === 0 && errors.length === 0,
      count,
      visibleValues,
      accessibleValues,
      problems,
      errors,
      overflow,
      screenshot,
    });
    await context.close();
  }
}

await browser.close();
const failures = results.filter((result) => !result.ok);
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  total: results.length,
  passed: results.length - failures.length,
  failed: failures.length,
  results,
};
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
for (const result of results) {
  const status = result.ok ? 'PASS' : 'FAIL';
  console.log(
    `${status} ${result.width}px ${result.theme} :: ${result.accessibleValues.join(' | ')}` +
      (result.problems.length ? ` :: ${result.problems.join(', ')}` : '') +
      (result.errors.length ? ` :: ${result.errors.join(' | ')}` : ''),
  );
}
console.log(`\n${summary.passed}/${summary.total} combinaisons réglages conformes`);
process.exit(failures.length > 0 ? 1 : 0);
