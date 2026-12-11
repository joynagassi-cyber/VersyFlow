const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
const out = 'docs/design/validation/family-forms';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await pw.launch({
    headless: true,
    executablePath: await chromium.executablePath(),
    args: chromium.args,
  });
  const results = [];
  try {
    for (const [locale, width] of [
      ['fr', 390],
      ['en', 1440],
      ['ar', 320],
    ]) {
      const context = await b.newContext({
        viewport: { width, height: 1000 },
        reducedMotion: 'reduce',
      });
      await context.addInitScript((locale) => {
        const prefix = 'versyflow:mock-scope:v1:';
        if (!localStorage.getItem(prefix + 'versyflow-settings-storage')) {
          localStorage.setItem(
            prefix + 'versyflow-settings-storage',
            JSON.stringify({
              uiLanguage: locale,
              bibleTranslation: 'lsg',
              onboardingCompleted: true,
            }),
          );
          localStorage.setItem(prefix + 'versyflow:ui:language', locale);
        }
      }, locale);
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const row = { locale, width };
      try {
        await p.goto('http://127.0.0.1:3000/auth/login');
        await p.locator('input[type="email"]').fill(`audit-forms-${locale}@example.test`);
        await p.locator('input[type="password"]').fill('fictitious-audit-only');
        await p.locator('button[type="submit"]').click();
        await p.waitForURL('**/tabs/home');
        await p.evaluate(() => {
          const db = JSON.parse(localStorage.getItem('versyflow:mock:db:v1'));
          const family = db.collections.families.find((f) => f.ownerId === db.activeUserId);
          if (!family) throw Error('Missing seeded family');
          localStorage.setItem(
            'versyflow-family-sync-storage',
            JSON.stringify({
              version: 0,
              state: {
                families: [family],
                activeFamilyId: family.id,
                memberships: [],
                lastSyncAt: Date.now(),
              },
            }),
          );
        });
        const deny = async () =>
          p.evaluate(() => {
            const original = Storage.prototype.setItem;
            window.__restoreAuditWrite = () => (Storage.prototype.setItem = original);
            Storage.prototype.setItem = function (k, v) {
              if (k.includes('versyflow-family-room'))
                throw new DOMException('Audit disk full', 'QuotaExceededError');
              return original.call(this, k, v);
            };
          });
        const snapshot = () => p.evaluate(() => localStorage.getItem('versyflow-family-room'));
        await p.goto('http://127.0.0.1:3000/family/challenges/new');
        const title = p.locator('.route-page form input').first();
        await title.waitFor();
        await title.fill(
          locale === 'ar'
            ? 'تحدٍّ محلي بعنوان طويل لفحص العرض'
            : 'Un défi local au titre long pour tester le formulaire',
        );
        const submit = p.locator('.route-page button[type="submit"]');
        await submit.waitFor();
        await p.waitForFunction(
          () => !document.querySelector('.route-page button[type="submit"]')?.disabled,
        );
        const targets = await p
          .locator('form button,form input')
          .evaluateAll((elements) =>
            elements
              .filter((e) => e.getBoundingClientRect().height > 0)
              .map((e) => e.getBoundingClientRect().height),
          );
        assert.ok(targets.every((h) => h >= 47.5));
        row.touchTargets48 = true;
        const before = await snapshot();
        await deny();
        await submit.click();
        await p.getByRole('alert').waitFor();
        assert.equal(await snapshot(), before);
        assert.ok(p.url().endsWith('/new'));
        assert.ok((await title.inputValue()).length > 0);
        await p.screenshot({ path: `${out}/challenge-write-error-${locale}.png` });
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        await p.evaluate(() => window.__restoreAuditWrite());
        await title.press('Enter');
        await p.waitForURL(/\/family\/challenges\/(?!new)[^/]+$/);
        const after = JSON.parse(await snapshot()).state;
        const old = before ? JSON.parse(before).state.challenges.length : 0;
        assert.equal(after.challenges.length, old + 1);
        row.challengeWriteRetry = true;
        row.keyboardSubmit = true;
        await p.goto('http://127.0.0.1:3000/family/session/prepare');
        const passage = p.locator('.route-page form input').first();
        await passage.waitFor();
        await passage.fill('Jean 3:16 — local audit');
        await p.waitForFunction(
          () => !document.querySelector('.route-page button[type="submit"]')?.disabled,
        );
        const previous = await snapshot();
        await deny();
        await submit.click();
        await p.getByRole('alert').waitFor();
        assert.equal(await snapshot(), previous);
        assert.ok((await passage.inputValue()).includes('Jean'));
        await p.screenshot({ path: `${out}/session-write-error-${locale}.png` });
        await p.evaluate(() => window.__restoreAuditWrite());
        await passage.press('Enter');
        await p.waitForURL(/\/family\/session\/live\?sessionId=/);
        const saved = JSON.parse(await snapshot()).state;
        assert.equal(saved.sessions.length, JSON.parse(previous).state.sessions.length + 1);
        assert.ok(saved.sessions[0].startedAt);
        assert.ok(saved.sessions[0].participants.length);
        assert.ok(saved.sessions[0].participants.every((p) => p.state === 'offline'));
        row.sessionWriteRetry = true;
        row.errors = errors;
        assert.deepEqual(errors, []);
        row.passed = true;
      } catch (e) {
        row.failure = e.message;
        row.url = p.url();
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
