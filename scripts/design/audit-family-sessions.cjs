const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  vm = require('node:vm'),
  ts = require('typescript'),
  assert = require('node:assert/strict');
const out = 'docs/design/validation/family-sessions';
fs.mkdirSync(out, { recursive: true });
function readLocale(code) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(`src/i18n/locales/${code}.ts`, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { exports },
  );
  return exports[code];
}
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
        const k = 'versyflow:mock-scope:v1:';
        if (!localStorage.getItem(k + 'versyflow-settings-storage')) {
          localStorage.setItem(
            k + 'versyflow-settings-storage',
            JSON.stringify({
              uiLanguage: locale,
              bibleTranslation: 'lsg',
              onboardingCompleted: true,
            }),
          );
          localStorage.setItem(k + 'versyflow:ui:language', locale);
        }
      }, locale);
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const row = { locale, width };
      try {
        await p.goto('http://127.0.0.1:3000/auth/login');
        await p.locator('input[type="email"]').fill(`audit-session-${locale}@example.test`);
        await p.locator('input[type="password"]').fill('fictitious-audit-only');
        await p.locator('button[type="submit"]').click();
        await p.waitForURL('**/tabs/home');
        await p.waitForFunction(() => localStorage.getItem('versyflow:mock:db:v1'));
        await p.evaluate(() => {
          const db = JSON.parse(localStorage.getItem('versyflow:mock:db:v1'));
          const owner = db.activeUserId;
          const profile = db.collections.learner_profiles.find((p) => p.accountId === owner);
          if (!profile) throw Error('No fixture profile');
          const name = profile.displayName;
          const family = db.collections.families.find((f) => f.ownerId === owner);
          if (!family) throw Error('No seeded family');
          localStorage.setItem(
            'versyflow-family-sync-storage',
            JSON.stringify({
              state: {
                activeFamilyId: family.id,
                families: [family],
                memberships: [],
                lastSyncAt: Date.now(),
              },
              version: 0,
            }),
          );
          localStorage.setItem(
            'versyflow-profile-storage',
            JSON.stringify({
              state: { activeProfileId: profile.id, profiles: [profile] },
              version: 0,
            }),
          );
          const challenge = {
            id: 'audit-challenge-a',
            familyId: family.id,
            title: 'Un défi au titre long qui reste lisible sur un écran étroit',
            kind: 'passage',
            unit: 'verses',
            passage: 'Jean 3:16',
            target: 2,
            durationDays: 7,
            createdAt: 1,
            participants: [name],
            progress: { [name]: 0 },
            status: 'active',
          };
          const session = {
            id: 'audit-session-a',
            familyId: family.id,
            passage: 'Jean 3:16 — séance locale avec un intitulé très long',
            mode: 'flashcard',
            createdAt: 1,
            startedAt: Date.now(),
            endedAt: null,
            participants: [{ name, state: 'online' }],
            cards: { [name]: { known: 2, total: 3 } },
            pending: 0,
          };
          localStorage.setItem(
            'versyflow-family-room',
            JSON.stringify({
              state: {
                challenges: [
                  challenge,
                  {
                    ...challenge,
                    id: 'audit-other-challenge',
                    familyId: 'other-family',
                    title: 'PRIVATE OTHER CHALLENGE',
                  },
                ],
                sessions: [
                  session,
                  {
                    ...session,
                    id: 'audit-other-session',
                    familyId: 'other-family',
                    passage: 'PRIVATE OTHER SESSION',
                  },
                ],
                activities: [],
                settings: {},
              },
              version: 0,
            }),
          );
        });
        const fp = readLocale(locale).familyPlus;
        await p.goto('http://127.0.0.1:3000/family/session/live?sessionId=audit-session-a');
        const missed = p.getByRole('button', { name: fp.notKnown, exact: true });
        await missed.waitFor({ timeout: 10000 });
        await missed.click();
        await p.waitForFunction(
          () =>
            Object.values(
              JSON.parse(localStorage.getItem('versyflow-family-room')).state.sessions[0].cards,
            )[0].total === 4,
        );
        await p.reload();
        await missed.waitFor();
        assert.ok(await p.getByText(/2\s*\/\s*4|٢\s*\/\s*٤/).count());
        assert.equal(await p.getByText(fp.live, { exact: true }).count(), 0);
        row.countersResume = true;
        await p.screenshot({ path: `${out}/live-${locale}.png` });
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        await p.goto('http://127.0.0.1:3000/family/challenges/audit-challenge-a');
        const done = p.getByRole('button', { name: fp.markDone, exact: true });
        await done.waitFor();
        assert.ok(await done.isDisabled());
        const advance = p.getByRole('button', { name: fp.advance, exact: true });
        await advance.click();
        await advance.click();
        assert.equal(await done.isEnabled(), true);
        await done.click();
        await p.waitForURL('**/results');
        row.challengeGate = true;
        await p.screenshot({ path: `${out}/challenge-${locale}.png` });
        await p.goto('http://127.0.0.1:3000/family/session/summary?sessionId=audit-session-a');
        await p.locator('.route-page h1').waitFor();
        await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
        await p.screenshot({ path: `${out}/summary-${locale}.png` });
        row.summaryInspected = true;
        for (const route of [
          '/family/challenges/audit-other-challenge',
          '/family/challenges/audit-other-challenge/results',
          '/family/session/live?sessionId=audit-other-session',
          '/family/session/summary?sessionId=audit-other-session',
        ]) {
          await p.goto('http://127.0.0.1:3000' + route);
          await p.locator('.route-page h1').waitFor();
          await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
          const text = await p.locator('.route-page').innerText();
          assert.ok(!text.includes('PRIVATE OTHER'));
        }
        row.foreignRoutesHidden = 4;
        row.errors = errors;
        assert.deepEqual(errors, []);
        row.passed = true;
      } catch (e) {
        row.failure = e.message;
        row.url = p.url();
        row.body = (await p.locator('body').innerText()).slice(0, 2000);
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
