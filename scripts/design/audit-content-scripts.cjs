// Synthetic typography-only records imported through the real mock backup UI.
// These fixtures are explicitly NOT Scripture translations or production data.
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const out = 'docs/design/validation/content-scripts';
const fixtures = [
  {
    script: 'ar',
    text: 'هذا نص لاختبار الخط فقط، وليس اقتباسًا من الكتاب المقدس.',
    family: 'VersyFlow Noto Sans Arabic',
    direction: 'rtl',
  },
  {
    script: 'ja',
    text: 'これは書体の表示を確認するためのテストです。聖書の引用ではありません。',
    family: 'VersyFlow Noto Sans JP',
    direction: 'ltr',
  },
  {
    script: 'hi',
    text: 'यह केवल फ़ॉन्ट जाँच का पाठ है, बाइबल का उद्धरण नहीं।',
    family: 'VersyFlow Noto Sans Devanagari',
    direction: 'ltr',
  },
  {
    script: 'dz',
    text: 'འདི་ཡི་གུའི་བཟོ་རྣམ་བརྟག་དཔྱད་ཀྱི་ཚིག་ཡིན།',
    family: 'VersyFlow Noto Serif Tibetan',
    direction: 'ltr',
  },
];
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await pw.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: true,
  });
  const results = [];
  try {
    for (const [locale, mode] of [
      ['fr', 'light'],
      ['en', 'dark'],
    ])
      for (const fixture of fixtures) {
        const context = await browser.newContext({
          viewport: { width: 390, height: 1000 },
          reducedMotion: 'reduce',
          colorScheme: mode,
        });
        await context.addInitScript(
          ({ locale, mode }) => {
            for (const [key, value] of Object.entries({
              'versyflow-settings-storage': JSON.stringify({
                uiLanguage: locale,
                bibleTranslation: 'lsg',
                onboardingCompleted: true,
              }),
              'versyflow:onboarding:completed': 'true',
              'versyflow:ui:language': locale,
              'versyflow:appearance:settings': JSON.stringify({ themeMode: mode }),
            }))
              localStorage.setItem('versyflow:mock-scope:v1:' + key, value);
          },
          { locale, mode },
        );
        const page = await context.newPage(),
          errors = [],
          row = {
            locale,
            mode,
            script: fixture.script,
            fixture: 'Synthetic font test, NOT Scripture',
          };
        page.on('pageerror', (error) => errors.push(error.message));
        page.setDefaultTimeout(15000);
        try {
          await page.goto('http://127.0.0.1:3000/auth/login');
          await page
            .locator('input[type="email"]')
            .fill(`content-font-${locale}-${fixture.script}@example.test`);
          await page.locator('input[type="password"]').fill('synthetic-font-audit-only');
          await page.locator('button[type="submit"]').click();
          await page.waitForURL('**/tabs/home');
          await page.goto('http://127.0.0.1:3000/settings/backup');
          const seed = {
            bookId: 'joh',
            chapterNumber: 3,
            verseNumber: 16,
            translationId: 'typography-audit',
            bibleVerseReference: '[Typography audit fixture — NOT Scripture]',
            bibleVerseText: fixture.text,
            status: 'new',
            fsrsState: {
              stability: 1,
              difficulty: 5,
              recallProbability: 0.9,
              lastInterval: 0,
              nextInterval: 1,
              elapsedDays: 0,
              repetitions: 0,
              requestedRetention: 0.9,
            },
            favorite: false,
            tags: [],
            createdAt: Date.now(),
            lastReviewedAt: null,
            nextReviewAt: 1,
            reviewCount: 0,
            totalReviewMinutes: 0,
            wordPerformance: [],
          };
          await page.locator('input[type="file"]').setInputFiles({
            name: 'typography-fixture.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify([seed])),
          });
          const dialog = page.getByRole('dialog');
          await dialog.waitFor();
          await dialog
            .getByRole('button', { name: locale === 'fr' ? 'Confirmer' : 'Confirm', exact: true })
            .click();
          await dialog.waitFor({ state: 'hidden' });
          await page.goto('http://127.0.0.1:3000/tabs/home');
          const quote = page.locator('blockquote').filter({ hasText: fixture.text });
          await quote.waitFor();
          await page.waitForFunction(
            (family) =>
              [...document.fonts].some(
                (font) => font.family.replace(/["']/g, '') === family && font.status === 'loaded',
              ),
            fixture.family,
          );
          const state = await quote.evaluate((element) => ({
            family: getComputedStyle(element).fontFamily,
            direction: getComputedStyle(element).direction,
            lang: document.documentElement.lang,
            rootFont: document.documentElement.style.getPropertyValue('--locale-font'),
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
          }));
          assert.equal(state.lang, locale);
          assert.equal(state.rootFont, '');
          assert.ok(state.family.includes(fixture.family));
          assert.equal(state.direction, fixture.direction);
          assert.equal(state.overflow, false);
          assert.deepEqual(errors, []);
          row.passed = true;
          row.state = state;
          if (locale === 'fr' && ['ja', 'ar'].includes(fixture.script))
            await page.screenshot({ path: `${out}/${locale}-${fixture.script}.png` });
        } catch (error) {
          row.failure = error.message;
          row.errors = errors;
          console.error('FAIL', locale, fixture.script, error.message.split('\n')[0]);
        }
        results.push(row);
        fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
        await context.close();
      }
  } finally {
    await browser.close();
  }
  console.log('DONE', results.filter((row) => row.passed).length, '/', results.length);
  if (results.some((row) => !row.passed)) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
