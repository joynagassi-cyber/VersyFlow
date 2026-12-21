import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const baseArg = process.argv.indexOf('--base');
const BASE = baseArg >= 0 ? process.argv[baseArg + 1] : 'http://127.0.0.1:12004';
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

    await page.goto(`${BASE}/tabs/progress`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /Votre Progression/i }).waitFor({ timeout: 10000 });
    const demo = page.getByRole('button', { name: /Simuler 6 mois|Voir la démo/ }).first();
    await demo.waitFor({ timeout: 5000 });
    await demo.click();
    const cards = page.locator('article.progress-stat');
    await cards.nth(3).waitFor({ timeout: 5000 });
    const count = await cards.count();
    const cardText = (await cards.nth(3).innerText()).replace(/\s+/g, ' ').trim();
    const valueText = (await cards.nth(3).locator('strong').innerText())
      .replace(/\s+/g, ' ')
      .trim();
    const notice = (await page.locator('[role="status"]').allTextContents())
      .filter(Boolean)
      .join(' | ');
    const problems = [];
    if (count !== 4) problems.push(`cards=${count}`);
    if (!cardText.includes('Série')) problems.push(`libellé série absent: ${cardText}`);
    if (!valueText.includes('7')) problems.push(`valeur 7 absente: ${valueText}`);
    if (!valueText.includes('jours')) problems.push(`unité absente: ${valueText}`);
    if (!cardText.includes('jours')) problems.push(`tuile sans jours: ${cardText}`);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) problems.push(`overflow=${overflow}px`);

    const capture = (width === 390 && theme === 'light') || (width === 1440 && theme === 'dark');
    let screenshot = null;
    if (capture) {
      screenshot = join(SHOTS, `${width}-${theme}-progress-streak.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
    }

    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
    results.push({
      width,
      theme,
      ok: problems.length === 0 && errors.length === 0,
      cardText,
      valueText,
      notice,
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
    `${status} ${result.width}px ${result.theme} :: ${result.cardText} (valeur: ${result.valueText})` +
      (result.problems.length ? ` :: ${result.problems.join(', ')}` : '') +
      (result.errors.length ? ` :: ${result.errors.join(' | ')}` : ''),
  );
}
console.log(`\n${summary.passed}/${summary.total} combinaisons progression conformes`);
process.exit(failures.length > 0 ? 1 : 0);
