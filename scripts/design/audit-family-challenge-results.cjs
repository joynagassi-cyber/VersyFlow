const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
const out = 'docs/design/validation/family-challenge-results';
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
        const dict = {
          fr: {
            heading: 'Classement local · points calculés',
            note: 'Ces points sont calculés sur cet appareil',
            bad: 'Badge d’équipe',
          },
          en: {
            heading: 'Local ranking · calculated points',
            note: 'These points are calculated on this device',
            bad: 'Team badge',
          },
          ar: {
            heading: 'الترتيب المحلي · نقاط محسوبة',
            note: 'تُحسب هذه النقاط على هذا الجهاز',
            bad: 'شارة الفريق',
          },
        }[locale];
        await p.evaluate(() => {
          const k = 'versyflow-family-room',
            data = JSON.parse(localStorage.getItem(k));
          const c = data.state.challenges[0];
          c.progress[c.participants[0]] = 1;
          localStorage.setItem(k, JSON.stringify(data));
        });
        const snapshot = () => p.evaluate(() => localStorage.getItem('versyflow-family-room'));
        for (const status of ['active', 'done']) {
          if (status === 'done')
            await p.evaluate(() => {
              const k = 'versyflow-family-room',
                data = JSON.parse(localStorage.getItem(k));
              const c = data.state.challenges[0];
              c.status = 'done';
              c.progress[c.participants[0]] = 2;
              localStorage.setItem(k, JSON.stringify(data));
            });
          const before = await snapshot();
          await p.goto('http://127.0.0.1:3000/family/challenges/audit-challenge-a/results');
          await p.getByText(dict.heading, { exact: true }).waitFor();
          await p.locator('.route-loading-layer').waitFor({ state: 'hidden' });
          assert.ok(await p.getByText(dict.note, { exact: false }).count());
          assert.equal(await p.getByText(dict.bad, { exact: true }).count(), 0);
          const list = p.locator('.route-page li');
          assert.equal(await list.count(), 1);
          assert.ok((await list.innerText()).includes(status === 'active' ? '25' : '50'));
          assert.equal(await snapshot(), before);
          assert.equal(
            await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
            false,
          );
          await p.screenshot({ path: `${out}/${status}-${locale}.png` });
          await p.reload();
          await p.getByText(dict.heading, { exact: true }).waitFor();
          assert.equal(await snapshot(), before);
          row[status + 'NoCreditOnRead'] = true;
        }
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
