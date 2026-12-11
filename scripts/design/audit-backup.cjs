const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
const out = 'docs/design/validation/backup-states';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  try {
    for (const [locale, width, mode] of [
      ['fr', 390, 'light'],
      ['en', 1440, 'dark'],
      ['ar', 320, 'dark'],
    ]) {
      const context = await b.newContext({
        viewport: { width, height: 900 },
        acceptDownloads: true,
        reducedMotion: 'reduce',
      });
      await context.addInitScript(
        ({ locale, mode }) => {
          for (const [k, v] of Object.entries({
            'versyflow-settings-storage': JSON.stringify({
              uiLanguage: locale,
              bibleTranslation: 'lsg',
              onboardingCompleted: true,
            }),
            'versyflow:onboarding:completed': 'true',
            'versyflow:ui:language': locale,
            'versyflow:appearance:settings': JSON.stringify({ themeMode: mode }),
          }))
            localStorage.setItem('versyflow:mock-scope:v1:' + k, v);
        },
        { locale, mode },
      );
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const row = { locale, width, mode };
      try {
        await p.goto('http://127.0.0.1:3000/auth/login');
        await p.locator('input[type="email"]').fill(`audit-backup-${locale}@example.test`);
        await p.locator('input[type="password"]').fill('fictitious-audit-only');
        await p.locator('button[type="submit"]').click();
        await p.waitForURL('**/tabs/home');
        await p.goto('http://127.0.0.1:3000/settings/backup');
        await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
        const section = p.locator('.route-page section').first();
        const exportButton = section.getByRole('button').first();
        const getExport = async () => {
          const [dl] = await Promise.all([
            p.waitForEvent('download', { timeout: 10000 }),
            exportButton.click({ timeout: 10000 }),
          ]);
          return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
        };
        let before = await getExport();
        assert.equal(before.app, 'versyflow');
        if (before.records.length === 0) {
          row.startedEmpty = true;
          const seed = {
            bookId: 'joh',
            chapterNumber: 3,
            verseNumber: 16,
            translationId: 'lsg',
            bibleVerseReference: 'John 3:16',
            bibleVerseText: 'Local audit fixture',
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
            createdAt: 1,
            lastReviewedAt: null,
            nextReviewAt: null,
            reviewCount: 0,
            totalReviewMinutes: 0,
            wordPerformance: [],
          };
          await p.locator('input[type="file"]').setInputFiles({
            name: 'seed.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify([seed])),
          });
          await p
            .getByRole('dialog')
            .getByRole('button', {
              name: locale === 'fr' ? 'Confirmer' : locale === 'en' ? 'Confirm' : 'تأكيد',
              exact: true,
            })
            .click();
          await p.getByRole('dialog').waitFor({ state: 'hidden' });
          before = await getExport();
        }
        assert.ok(before.records.length > 0);
        row.initialCount = before.records.length;
        assert.equal(await p.getByRole('switch').count(), 0);
        const input = p.locator('input[type="file"]');
        await input.setInputFiles({
          name: 'invalid.json',
          mimeType: 'application/json',
          buffer: Buffer.from('{"wrong":true}'),
        });
        await p.getByRole('alert').waitFor();
        assert.equal(await p.getByRole('dialog').count(), 0);
        row.invalidRejected = true;
        const original = before.records[0];
        let verse = 35;
        while (
          before.records.some(
            (r) => r.bookId === 'joh' && r.chapterNumber === 3 && r.verseNumber === verse,
          )
        )
          verse--;
        const added = {
          ...original,
          bookId: 'joh',
          chapterNumber: 3,
          verseNumber: verse,
          endVerse: undefined,
          bibleVerseText: 'Local audit fixture',
          bibleVerseReference: `John 3:${verse}`,
          id: 'foreign',
          learnerProfileId: 'foreign',
        };
        const payload = {
          app: 'versyflow',
          version: 1,
          records: [{ ...original, bibleVerseText: 'SHOULD NOT REPLACE' }, added, added],
        };
        const file = {
          name: 'valid.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(payload)),
        };
        await input.setInputFiles(file);
        const d = p.getByRole('dialog');
        await d.waitFor();
        await p.screenshot({ path: `${out}/preview-${locale}.png` });
        await p.keyboard.press('Escape');
        await d.waitFor({ state: 'hidden' });
        assert.equal((await getExport()).records.length, before.records.length);
        row.cancelNoWrite = true;
        await input.setInputFiles(file);
        await d.waitFor();
        await d
          .getByRole('button', {
            name: locale === 'fr' ? 'Confirmer' : locale === 'en' ? 'Confirm' : 'تأكيد',
            exact: true,
          })
          .click();
        await d.waitFor({ state: 'hidden' });
        const after = await getExport();
        assert.equal(after.records.length, before.records.length + 1);
        const kept = after.records.find((r) => r.id === original.id);
        assert.equal(kept.bibleVerseText, original.bibleVerseText);
        assert.equal(kept.reviewCount, original.reviewCount);
        row.existingPreserved = true;
        row.added = 1;
        row.fileDuplicateSkipped = true;
        await input.setInputFiles(file);
        await d.waitFor();
        await d
          .getByRole('button', {
            name: locale === 'fr' ? 'Confirmer' : locale === 'en' ? 'Confirm' : 'تأكيد',
            exact: true,
          })
          .click();
        await d.waitFor({ state: 'hidden' });
        assert.equal((await getExport()).records.length, after.records.length);
        row.reimportIdempotent = true;
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        await p.screenshot({ path: `${out}/result-${locale}.png` });
        row.errors = errors;
        assert.deepEqual(errors, []);
        row.passed = true;
      } catch (e) {
        row.failure = e.message;
        console.error('ISSUE', locale, e.message.split('\n')[0]);
      }
      results.push(row);
      fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
      await context.close();
    }
  } finally {
    await b.close();
  }
  console.log('DONE', results.filter((r) => r.passed).length, '/', results.length);
  if (results.some((r) => !r.passed)) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
