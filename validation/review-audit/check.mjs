import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const baseArg = process.argv.indexOf('--base');
const BASE = baseArg >= 0 ? process.argv[baseArg + 1] : 'http://127.0.0.1:12001';
const OUT = new URL('.', import.meta.url).pathname;
const SHOTS = join(OUT, 'screenshots');
const ACCOUNT = 'usr_demo0000000000000000000000000';
const PREFIX = 'versyflow:mock-scope:v1:';
const RATING_LABELS = ['À revoir', 'Difficile', 'Bon', 'Facile'];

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

    await page.goto(`${BASE}/review/queue`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /Révisions du jour/i }).waitFor({ timeout: 10000 });
    const queueText = await page.locator('body').innerText();
    const queueCta = /Reprise douce|Commencer la révision/.test(queueText);
    const queueOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    await page.goto(`${BASE}/review/session?gentle=1&limit=1`, { waitUntil: 'networkidle' });
    const reveal = page.getByRole('button', { name: /révéler/i }).first();
    await reveal.waitFor({ timeout: 10000 });
    await reveal.click();
    await page
      .getByRole('button', { name: new RegExp(RATING_LABELS[0]) })
      .first()
      .waitFor({
        timeout: 5000,
      });

    const ratings = await page.getByRole('button').evaluateAll((buttons, labels) => {
      const clean = (value) => (value || '').replace(/\s+/g, ' ').trim();
      return labels.map((label) => {
        const button = buttons.find((candidate) => clean(candidate.innerText).startsWith(label));
        if (!button) return { label, found: false, text: '', hint: '', ariaLabel: '' };
        const text = clean(button.innerText);
        return {
          label,
          found: true,
          text,
          hint: text.slice(label.length).trim(),
          ariaLabel: button.getAttribute('aria-label') || '',
        };
      });
    }, RATING_LABELS);

    const sessionOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const problems = [];
    if (!queueCta) problems.push('queue CTA absent');
    if (queueOverflow > 1) problems.push(`queue overflow=${queueOverflow}px`);
    if (sessionOverflow > 1) problems.push(`session overflow=${sessionOverflow}px`);
    if (ratings.length !== 4) problems.push(`ratings=${ratings.length}`);
    for (const rating of ratings) {
      if (!rating.found) {
        problems.push(`notation absente: ${rating.label}`);
        continue;
      }
      if (!rating.hint) problems.push(`intervalle absent: ${rating.label}`);
      if (!rating.ariaLabel.includes(rating.label))
        problems.push(`nom sans libellé: ${rating.label}`);
      if (!rating.hint || !rating.ariaLabel.includes(rating.hint)) {
        problems.push(`nom sans intervalle: ${rating.label} (${rating.ariaLabel})`);
      }
      if (rating.ariaLabel === rating.label) problems.push(`nom = libellé seul: ${rating.label}`);
    }

    const capture = (width === 390 && theme === 'light') || (width === 1440 && theme === 'dark');
    let screenshot = null;
    if (capture) {
      screenshot = join(SHOTS, `${width}-${theme}-review-session.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
    }

    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
    results.push({
      width,
      theme,
      ok: problems.length === 0 && errors.length === 0,
      queueCta,
      ratings,
      problems,
      errors,
      queueOverflow,
      sessionOverflow,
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
    `${status} ${result.width}px ${result.theme} :: ${result.ratings.map((rating) => `${rating.label}=${rating.ariaLabel}`).join(' | ')}` +
      (result.problems.length ? ` :: ${result.problems.join(', ')}` : '') +
      (result.errors.length ? ` :: ${result.errors.join(' | ')}` : ''),
  );
}
console.log(`\n${summary.passed}/${summary.total} combinaisons révision conformes`);
process.exit(failures.length > 0 ? 1 : 0);
