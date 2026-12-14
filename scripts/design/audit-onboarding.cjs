const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const assert = require('node:assert/strict');
const out = 'docs/design/validation/onboarding-states';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await pw.launch({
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
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        locale,
        reducedMotion: 'reduce',
      });
      // Seed preferences once, never replay initialization over saved progress on reload.
      await context.addInitScript(
        ({ locale, mode }) => {
          const key = 'versyflow:mock-scope:v1:versyflow-settings-storage';
          if (!localStorage.getItem(key)) {
            localStorage.setItem(
              key,
              JSON.stringify({
                uiLanguage: locale,
                bibleTranslation: 'lsg',
                onboardingCompleted: false,
              }),
            );
            localStorage.setItem('versyflow:mock-scope:v1:versyflow:ui:language', locale);
            localStorage.setItem(
              'versyflow:mock-scope:v1:versyflow:appearance:settings',
              JSON.stringify({ themeMode: mode }),
            );
          }
        },
        { locale, mode },
      );
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const row = { locale, width, mode, steps: [] };
      const inspect = async (name) => {
        await p.locator('h1').first().waitFor();
        const state = await p.evaluate(() => ({
          path: location.pathname,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          dir: document.documentElement.dir,
          h1: [...document.querySelectorAll('h1')].filter(
            (e) => e.getBoundingClientRect().height > 0,
          ).length,
        }));
        assert.equal(state.overflow, false, name);
        assert.equal(state.h1, 1, name);
        row.steps.push({ name, ...state });
        await p.screenshot({ path: `${out}/${locale}-${name}.png` });
      };
      const next = async (path) => {
        await p.locator('footer button').last().click();
        await p.waitForURL('**' + path);
      };
      try {
        await p.goto('http://127.0.0.1:3000/onboarding/welcome');
        await inspect('welcome');
        await p.goto('http://127.0.0.1:3000/auth/signup');
        const email = `audit-onboarding-${locale}@example.test`;
        await p.locator('input[type="email"]').fill(email);
        await p.locator('input[type="password"]').fill('fictitious-audit-only');
        await p.locator('button[type="submit"]').click();
        await p.waitForURL('**/onboarding/language-select');
        await inspect('language');
        await p.locator('#setup-language-search').fill('zz-unmatched');
        await p.getByRole('status').waitFor();
        row.emptySearch = true;
        await p.locator('#setup-language-search').fill('');
        await next('/onboarding/translation-select');
        await inspect('translation');
        assert.ok(await p.locator('input[name="setup-bible"]:checked').count());
        await next('/onboarding/journey/profile');
        await inspect('profile');
        const input = p.locator('#setup-profile-name');
        if (await input.count()) {
          await input.fill(' ');
          await p.locator('footer button').last().click();
          await p.getByRole('alert').waitFor();
          row.invalidName = true;
          await input.fill(locale === 'ar' ? 'اسم ملف للتدقيق' : 'Profil de vérification');
        } else row.invalidName = 'not applicable: existing active profile';
        await next('/onboarding/session-config');
        await inspect('session');
        await p.locator('input[name="setup-session-goal"][value="3"]').check();
        await p.goto('http://127.0.0.1:3000/');
        await p.waitForURL('**/onboarding/session-config');
        row.resume = true;
        assert.ok(await p.locator('input[name="setup-session-goal"][value="3"]').isChecked());
        await p.goto('http://127.0.0.1:3000/onboarding/fsrs-introduction');
        await inspect('fsrs');
        await next('/onboarding/reminder-config');
        await inspect('reminder');
        assert.equal(await p.locator('#onboarding-reminder-time').isDisabled(), true);
        row.disabledReminderExplained = !!(await p.locator('#reminder-enable-hint').count());
        await p.locator('input[type="checkbox"]').check();
        assert.equal(await p.locator('#onboarding-reminder-time').isDisabled(), false);
        await p.locator('input[type="checkbox"]').uncheck();
        await next('/onboarding/journey/success');
        await inspect('ready');
        // A rejected durable write must not pretend onboarding succeeded.
        await p.evaluate(() => {
          const original = Storage.prototype.setItem;
          window.__restoreAuditStorage = () => {
            Storage.prototype.setItem = original;
          };
          Storage.prototype.setItem = function (k, v) {
            if (k.includes('onboarding:completed:v2:'))
              throw new DOMException('Audit write denied', 'QuotaExceededError');
            return original.call(this, k, v);
          };
        });
        await p.locator('footer button').last().click();
        await p.getByRole('alert').waitFor();
        assert.ok(p.url().includes('/journey/success'));
        row.completionWriteFailure = true;
        await p.evaluate(() => window.__restoreAuditStorage());
        await next('/tabs/home');
        await p.goto('http://127.0.0.1:3000/');
        await p.waitForURL('**/tabs/home');
        row.completionSurvivesReload = true;
        await p.goto('http://127.0.0.1:3000/auth/login');
        await p.locator('input[type="email"]').fill(email);
        await p.locator('input[type="password"]').fill('fictitious-audit-only');
        await p.locator('button[type="submit"]').click();
        await p.waitForURL('**/tabs/home');
        row.returningLoginSkipsSetup = true;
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
    await browser.close();
  }
  console.log('DONE', results.filter((r) => r.passed).length, '/', results.length);
  if (results.some((r) => !r.passed)) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
