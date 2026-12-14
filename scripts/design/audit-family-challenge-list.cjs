const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs'),
  assert = require('node:assert/strict');
const out = 'docs/design/validation/family-challenge-list';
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
        await p.evaluate(() => {
          const key = 'versyflow-family-room',
            data = JSON.parse(localStorage.getItem(key));
          const c = data.state.challenges[0],
            name = c.participants[0];
          c.participants = [name, 'Une personne au nom particulièrement long'];
          c.progress = { [name]: 200, [c.participants[1]]: 0, Ghost: 999 };
          data.state.challenges.push(
            {
              ...c,
              id: 'audit-not-started',
              title: 'NOT STARTED FIXTURE',
              progress: { [name]: 0, [c.participants[1]]: 0, Ghost: 999 },
            },
            {
              ...c,
              id: 'audit-done',
              title: 'DONE FIXTURE',
              status: 'done',
              progress: { [name]: 2, [c.participants[1]]: 2 },
            },
          );
          localStorage.setItem(key, JSON.stringify(data));
        });
        const before = await p.evaluate(() => localStorage.getItem('versyflow-family-room'));
        await p.goto('http://127.0.0.1:3000/family/challenges');
        await p.getByText('50 %', { exact: true }).waitFor();
        assert.equal(await p.getByText('NOT STARTED FIXTURE', { exact: true }).count(), 0);
        assert.ok(
          !(await p.locator('.route-page').innerText()).includes('PRIVATE OTHER CHALLENGE'),
        );
        await p.screenshot({ path: `${out}/active-${locale}.png` });
        const tabs = {
          fr: ['Pas commencé', 'Terminés'],
          en: ['Not started', 'Completed'],
          ar: ['لم يبدأ', 'Completed'],
        }[locale];
        await p.getByRole('button', { name: tabs[0], exact: true }).click();
        await p.getByText('NOT STARTED FIXTURE', { exact: true }).waitFor();
        assert.ok(await p.getByText('0 %', { exact: true }).count());
        row.orphanIgnored = true;
        // The historical completed-tab label may fall back to English in Arabic.
        const doneButton = p.locator('.route-page button[aria-pressed]').last();
        await doneButton.click();
        await p.getByText('DONE FIXTURE', { exact: true }).waitFor();
        assert.ok(await p.getByText('100 %', { exact: true }).count());
        await p.screenshot({ path: `${out}/done-${locale}.png` });
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
        assert.equal(await p.evaluate(() => localStorage.getItem('versyflow-family-room')), before);
        row.boundedProgress = true;
        row.readOnly = true;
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
