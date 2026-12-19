#!/usr/bin/env node
/**
 * Preuve navigateur — chaque méthode de mémorisation ouvre la surface qui
 * l'exécute. Build mock servi sur --base, matrice 390/1440 × clair/sombre.
 *
 * Usage :
 *   npm run build
 *   npm run preview -- --host 0.0.0.0 --port 12000
 *   node validation/memorization-methods/check.mjs
 */

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.argv.includes('--base')
  ? process.argv[process.argv.indexOf('--base') + 1]
  : 'http://127.0.0.1:12000';
const OUT = 'validation/memorization-methods';
const SHOTS = join(OUT, 'screenshots');
const ACCOUNT = 'usr_demo0000000000000000000000000';
const PREFIX = 'versyflow:mock-scope:v1:';

const METHODS = [
  {
    label: 'Masquage progressif',
    slug: 'progressive-masking',
    path: '/memorization/workspace',
    mode: 'mask',
    tab: 'Masquer',
    marker: /MOTS MASQUÉS/i,
    action: /Vérifier/i,
  },
  {
    label: 'Révélation par blocs',
    slug: 'incremental-reveal',
    path: '/memorization/workspace',
    mode: 'reveal',
    tab: 'Révéler',
    marker: /Révéler/i,
    action: /Révéler/i,
  },
  {
    label: 'Rappel actif',
    slug: 'active-recall',
    path: '/memorization/session',
    strategy: 'active-recall',
    marker: /Afficher le texte/i,
    action: /Afficher le texte/i,
  },
  {
    label: 'Cartes',
    slug: 'flashcard',
    path: '/memorization/workspace',
    mode: 'cards',
    tab: 'Cartes',
    marker: /Touchez pour retourner|Carte du passage/i,
    action: /Touchez pour retourner/i,
  },
  {
    label: 'Écriture',
    slug: 'recall-writing',
    path: '/memorization/workspace',
    mode: 'write',
    tab: 'Écrire',
    marker: /RAPPEL PAR ÉCRITURE/i,
    action: /Vérifier/i,
  },
  {
    label: 'Masquage adaptatif',
    slug: 'smart-masking',
    path: '/memorization/workspace',
    mode: 'mask',
    tab: 'Masquer',
    marker: /MOTS MASQUÉS/i,
    action: /Vérifier/i,
  },
];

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
  const put = (k, v) => localStorage.setItem(k, v);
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

async function selectMethod(page, label) {
  const radio = page.getByRole('radio', { name: new RegExp(label, 'i') }).first();
  if ((await radio.count()) > 0) {
    await radio.check();
    return;
  }
  await page
    .locator('label')
    .filter({ hasText: label })
    .first()
    .locator('input[type="radio"]')
    .check();
}

async function runOne(page, method, width, theme) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
  });

  const start = `${BASE}/memorization/start?bookId=mar&chapter=7&verse=1`;
  await page.goto(start, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Choisir une méthode' }).waitFor({ timeout: 10000 });
  await selectMethod(page, method.label);
  await page.getByRole('button', { name: /Commencer/i }).click();
  await page.waitForURL((url) => url.pathname === method.path, { timeout: 10000 });
  await page.getByText(method.marker).first().waitFor({ state: 'visible', timeout: 10000 });
  await page.getByText(method.action).first().waitFor({ state: 'visible', timeout: 10000 });

  const url = new URL(page.url());
  const problems = [];
  if (url.pathname !== method.path) problems.push(`path=${url.pathname}`);
  if (method.mode && url.searchParams.get('mode') !== method.mode)
    problems.push(`mode=${url.searchParams.get('mode')}`);
  if (method.strategy && url.searchParams.get('strategy') !== method.strategy)
    problems.push(`strategy=${url.searchParams.get('strategy')}`);
  if (url.searchParams.get('bookId') !== 'mar') problems.push('bookId');
  if (url.searchParams.get('chapter') !== '7') problems.push('chapter');
  if (method.path.includes('workspace')) {
    if (url.searchParams.get('verses') !== '1') problems.push('verses');
    if (url.searchParams.get('translationId') !== 'lsg') problems.push('translationId');
    if (url.searchParams.get('method') !== method.slug)
      problems.push(`method=${url.searchParams.get('method')}`);
    const methodLabel = await page
      .locator('[data-method-label]')
      .first()
      .getAttribute('data-method-label');
    if (methodLabel !== method.label) problems.push(`label=${methodLabel}`);
  } else {
    if (url.searchParams.get('verseStart') !== '1') problems.push('verseStart');
    if (url.searchParams.get('verseEnd') !== '1') problems.push('verseEnd');
  }

  if (method.tab) {
    const activeTab = page
      .locator('nav[aria-label] button[aria-pressed="true"]')
      .filter({ hasText: method.tab });
    if ((await activeTab.count()) === 0) problems.push(`activeTab=${method.tab}`);
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 1) problems.push(`overflow=${overflow}px`);

  const capture = (width === 390 && theme === 'light') || (width === 1440 && theme === 'dark');
  let screenshot = null;
  if (capture) {
    screenshot = join(SHOTS, `${width}-${theme}-${method.slug}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
  }

  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  const ok = problems.length === 0 && errors.length === 0;
  return {
    width,
    theme,
    method: method.slug,
    ok,
    url: page.url(),
    problems,
    errors,
    overflow,
    screenshot,
  };
}

async function runCardsReload(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
  });
  const start = `${BASE}/memorization/start?bookId=mar&chapter=7&verse=1`;
  await page.goto(start, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Choisir une méthode' }).waitFor({ timeout: 10000 });
  await selectMethod(page, 'Cartes');
  await page.getByRole('button', { name: /Commencer/i }).click();
  await page.waitForURL((url) => url.pathname === '/memorization/workspace', { timeout: 10000 });
  await page
    .getByText(/Touchez pour retourner/i)
    .first()
    .click();
  await page.getByRole('button', { name: 'Bon' }).click();
  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: 'networkidle' });
  await page
    .getByText(/Carte du passage|Touchez pour retourner/i)
    .first()
    .waitFor({
      state: 'visible',
      timeout: 10000,
    });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  return { ok: errors.length === 0 && overflow <= 1, errors, overflow, url: page.url() };
}

async function runOldLink(page, method) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
  });
  const oldUrl = `${BASE}/memorization/session?strategy=${method.slug}&bookId=mar&chapter=7&verseStart=1&verseEnd=1`;
  const expectedPath =
    method.slug === 'active-recall' ? '/memorization/session' : '/memorization/workspace';
  await page.goto(oldUrl, { waitUntil: 'networkidle' });
  await page.waitForURL((url) => url.pathname === expectedPath, { timeout: 10000 });
  await page.getByText(method.marker).first().waitFor({ state: 'visible', timeout: 10000 });
  const url = new URL(page.url());
  const problems = [];
  if (url.pathname !== expectedPath) problems.push(`path=${url.pathname}`);
  if (method.slug === 'active-recall') {
    if (url.searchParams.get('strategy') !== 'active-recall')
      problems.push(`strategy=${url.searchParams.get('strategy')}`);
  } else {
    if (url.searchParams.get('mode') !== method.mode)
      problems.push(`mode=${url.searchParams.get('mode')}`);
    if (url.searchParams.get('method') !== method.slug)
      problems.push(`method=${url.searchParams.get('method')}`);
    const label = await page
      .locator('[data-method-label]')
      .first()
      .getAttribute('data-method-label');
    if (label !== method.label) problems.push(`label=${label}`);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 1) problems.push(`overflow=${overflow}px`);
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  return {
    method: method.slug,
    ok: problems.length === 0 && errors.length === 0,
    url: page.url(),
    problems,
    errors,
    overflow,
  };
}

async function runCardsCompletion(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 160)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 160)}`);
  });
  const start = `${BASE}/memorization/start?bookId=mar&chapter=7&verse=1`;
  await page.goto(start, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Choisir une méthode' }).waitFor({ timeout: 10000 });
  await selectMethod(page, 'Cartes');
  await page.getByRole('button', { name: /Commencer/i }).click();
  await page.waitForURL((url) => url.pathname === '/memorization/workspace', { timeout: 10000 });
  await page
    .getByText(/Touchez pour retourner/i)
    .first()
    .click();
  await page.getByRole('button', { name: 'Bon' }).click();
  await page
    .getByText(/Passage terminé/i)
    .first()
    .waitFor({ state: 'visible', timeout: 10000 });
  await page
    .getByRole('button', { name: /Continuer/i })
    .last()
    .click();
  await page.waitForURL((url) => url.pathname === '/memorization/confirm', { timeout: 10000 });
  await page.getByText('Prochaine révision').waitFor({ state: 'visible', timeout: 10000 });
  const schedule = await page.locator('dd').first().innerText();
  const problems = [];
  if (!/Dans \d+ jours?/.test(schedule)) problems.push(`schedule=${schedule}`);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 1) problems.push(`overflow=${overflow}px`);
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  return {
    ok: problems.length === 0 && errors.length === 0,
    url: page.url(),
    schedule,
    problems,
    errors,
    overflow,
  };
}

mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const results = [];
let cardsReload = null;
let cardsCompletion = null;
const oldLinks = [];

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
    for (const method of METHODS) {
      results.push(await runOne(page, method, width, theme));
    }
    if (width === 390 && theme === 'light') {
      cardsCompletion = await runCardsCompletion(page);
      cardsReload = await runCardsReload(page);
      for (const method of METHODS) {
        oldLinks.push(await runOldLink(page, method));
      }
    }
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
  cardsCompletion,
  cardsReload,
  oldLinks,
  results,
};
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));

for (const result of results) {
  const status = result.ok ? 'PASS' : 'FAIL';
  console.log(
    `${status} ${result.width}px ${result.theme} ${result.method} :: ${result.url}` +
      (result.problems.length ? ` :: ${result.problems.join(', ')}` : '') +
      (result.errors.length ? ` :: ${result.errors.join(' | ')}` : ''),
  );
}
const oldFailures = oldLinks.filter((result) => !result.ok).length;
console.log(
  `\n${summary.passed}/${summary.total} méthodes conformes` +
    ` · anciens liens: ${oldLinks.length - oldFailures}/${oldLinks.length}` +
    (cardsCompletion ? ` · cartes/fin: ${cardsCompletion.ok ? 'PASS' : 'FAIL'}` : '') +
    (cardsReload ? ` · cartes/rechargement: ${cardsReload.ok ? 'PASS' : 'FAIL'}` : ''),
);
process.exit(
  failures.length > 0 ||
    oldFailures > 0 ||
    (cardsCompletion && !cardsCompletion.ok) ||
    (cardsReload && !cardsReload.ok)
    ? 1
    : 0,
);
