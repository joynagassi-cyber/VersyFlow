import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const baseArg = process.argv.indexOf('--base');
const BASE = baseArg >= 0 ? process.argv[baseArg + 1] : 'http://127.0.0.1:12005';
const OUT = new URL('.', import.meta.url).pathname;
const SHOTS = join(OUT, 'screenshots');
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

function seed({ theme, prefix, appearance }) {
  const put = (key, value) => localStorage.setItem(key, value);
  put('versyflow:data-mode', 'mock');
  put(`${prefix}versyflow:ui:language`, 'fr');
  put(`${prefix}versyflow:bible:translation`, 'lsg');
  put(
    `${prefix}versyflow-settings-storage`,
    JSON.stringify({
      uiLanguage: 'fr',
      bibleTranslation: 'lsg',
      bibleVersionType: 'classical',
      onboardingCompleted: false,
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
    await context.addInitScript(seed, { theme, prefix: PREFIX, appearance: APPEARANCE(theme) });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
    });

    await page.goto(`${BASE}/onboarding/welcome`, { waitUntil: 'networkidle' });
    const pause = page.getByRole('button', { name: 'Mettre en pause' }).first();
    await pause.waitFor({ timeout: 10000 });
    const sceneBefore = await page.locator('.wfs').getAttribute('data-scene');
    const captionBefore = (await page.locator('.wfs-cap').first().innerText()).trim();

    await pause.click();
    const paused = page.getByRole('button', { name: 'Reprendre' }).first();
    await paused.waitFor({ timeout: 3000 });
    const pressed = await paused.getAttribute('aria-pressed');
    await page.waitForTimeout(5000);
    const scenePaused = await page.locator('.wfs').getAttribute('data-scene');
    const captionPaused = (await page.locator('.wfs-cap').first().innerText()).trim();

    await paused.click();
    await page.getByRole('button', { name: 'Mettre en pause' }).first().waitFor({ timeout: 3000 });
    await page.waitForTimeout(6000);
    const sceneResumed = await page.locator('.wfs').getAttribute('data-scene');
    const captionResumed = (await page.locator('.wfs-cap').first().innerText()).trim();

    const problems = [];
    if (pressed !== 'true') problems.push(`aria-pressed=${pressed}`);
    if (scenePaused !== sceneBefore)
      problems.push(`scène a bougé en pause: ${sceneBefore}->${scenePaused}`);
    if (captionPaused !== captionBefore) problems.push('légende a bougé en pause');
    if (sceneResumed === scenePaused) problems.push(`scène n’a pas repris: ${scenePaused}`);
    if (captionResumed === captionPaused) problems.push('légende n’a pas repris');
    const hasSkip = (await page.getByRole('button', { name: 'Passer' }).count()) > 0;
    if (!hasSkip) problems.push('Passer absent');
    const hasEntry =
      (await page
        .getByRole('link', { name: /Préparer mon espace|J’ai déjà un espace|J'ai déjà un espace/ })
        .count()) > 0;
    if (!hasEntry) problems.push('entrée absente');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) problems.push(`overflow=${overflow}px`);

    const capture = (width === 390 && theme === 'light') || (width === 1440 && theme === 'dark');
    let screenshot = null;
    if (capture) {
      screenshot = join(SHOTS, `${width}-${theme}-welcome-pause.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
    }

    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
    results.push({
      width,
      theme,
      ok: problems.length === 0 && errors.length === 0,
      sceneBefore,
      scenePaused,
      sceneResumed,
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
    `${status} ${result.width}px ${result.theme} :: scène ${result.sceneBefore}→${result.scenePaused}→${result.sceneResumed}` +
      (result.problems.length ? ` :: ${result.problems.join(', ')}` : '') +
      (result.errors.length ? ` :: ${result.errors.join(' | ')}` : ''),
  );
}
console.log(`\n${summary.passed}/${summary.total} combinaisons onboarding conformes`);
process.exit(failures.length > 0 ? 1 : 0);
