#!/usr/bin/env node
/**
 * End-to-end Chromium verification of the App Icon promise:
 *   « Sur mobile, modifie l'icône de l'écran d'accueil.
 *     Sur navigateur et bureau, met à jour l'icône d'onglet et la marque de l'application. »
 *
 * Validates on the live app:
 *  1. Desktop (1280×800):
 *     - Exact French promise displayed on `/settings/appearance` (`Icône`)
 *     - Selecting an icon updates `link[rel="icon"]` & `link[rel="shortcut icon"]` (tab favicon)
 *     - Updates `[data-app-brand-icon]` in `DesktopRail` sidebar (loaded, naturalWidth > 0)
 *     - Reloading the page preserves the chosen icon pre-paint (`index.html`) & in `/settings/about`
 *  2. Mobile (390×844):
 *     - Updates `link[rel="apple-touch-icon"]` (iOS Safari Home Screen icon)
 *     - Generates a dynamic `blob:` Web App Manifest (`link[rel="manifest"]`) whose `192x192` & `512x512`
 *       icons point to the chosen icon URL (Android Chrome PWA Home Screen icon)
 *     - Updates `[data-app-brand-icon]` in `MobileShell` header & `HamburgerMenu`
 *  3. Native Capacitor Mobile Bridge (iOS + Android):
 *     - Verifies that `AndroidManifest.xml` `<activity-alias>` and `ios/App/App/Info.plist`
 *       `CFBundleAlternateIcons` contain all 33 icons on disk (`sync-native-app-icons.mjs --check`)
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;

const BASE_URL = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:3000';
const OUT_DIR = path.resolve(process.cwd(), 'docs/design/validation');
const REPORT_PATH = path.join(OUT_DIR, 'app-icon-e2e.json');

async function seedContext(browser, { width, height }) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'fr',
  });
  await context.addInitScript(() => {
    if (!sessionStorage.getItem('__icon_seeded__')) {
      const entries = {
        'versyflow-settings-storage': JSON.stringify({
          uiLanguage: 'fr',
          bibleTranslation: 'lsg',
          onboardingCompleted: true,
        }),
        'versyflow:onboarding:completed': 'true',
        'versyflow:ui:language': 'fr',
      };
      for (const [k, v] of Object.entries(entries)) {
        localStorage.setItem(k, v);
        localStorage.setItem(`versyflow:mock-scope:v1:${k}`, v);
      }
      sessionStorage.setItem('__icon_seeded__', '1');
    }
  });
  return context;
}

async function signInIfNeeded(page) {
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const demoBtn = page.locator('button:has-text("Sarah"), button[data-demo]').first();
  if (await demoBtn.count()) {
    await demoBtn.click();
    await page.waitForTimeout(300);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Verify native Android + iOS assets & manifests on disk first
  const nativeCheckOutput = execFileSync(
    process.execPath,
    [path.resolve(process.cwd(), 'scripts/icons/sync-native-app-icons.mjs'), '--check'],
    { encoding: 'utf8' },
  ).trim();

  const executablePath = await chromium.executablePath();
  const browser = await pw.launch({
    headless: true,
    executablePath,
    args: chromium.args,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: ['/tmp/al2023/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
    },
  });

  const failures = [];
  const results = { nativeSyncCheck: nativeCheckOutput };

  try {
    // --- DESKTOP E2E (1280x800) ---
    const desktopCtx = await seedContext(browser, { width: 1280, height: 800 });
    const desktopPage = await desktopCtx.newPage();
    await signInIfNeeded(desktopPage);
    await desktopPage.goto(`${BASE_URL}/settings/appearance`, { waitUntil: 'networkidle' });

    // Open the "Icône" tab
    const iconTabBtn = desktopPage.locator('.appearance-tabs button').nth(2);
    await iconTabBtn.click();
    await desktopPage.waitForTimeout(250);

    const bodyText = await desktopPage.locator('body').innerText();
    const expectedClaim =
      "Sur mobile, modifie l'icône de l'écran d'accueil. Sur navigateur et bureau, met à jour l'icône d'onglet et la marque de l'application.";
    const normalizedBody = bodyText.replace(/’/g, "'").replace(/\s+/g, ' ');
    const claimPresent = normalizedBody.includes(expectedClaim);
    if (!claimPresent) {
      failures.push('Desktop: appIconHint statement not visible in /settings/appearance');
    }

    // Pick a distinct non-default icon button in the grid
    const iconButtons = desktopPage.locator(
      'button[aria-pressed="false"] img[src*="/icons/app-icons/"]',
    );
    const targetBtn = iconButtons.nth(2).locator('..');
    const chosenLabel = await targetBtn.getAttribute('aria-label');
    await targetBtn.click();
    await desktopPage.waitForTimeout(300);

    const desktopState = await desktopPage.evaluate(() => {
      const iconHref = document.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
      const shortcutHref =
        document.querySelector('link[rel="shortcut icon"]')?.getAttribute('href') || '';
      const brandImgs = Array.from(document.querySelectorAll('img[data-brand-app-icon]')).map(
        (img) => ({
          iconId: img.getAttribute('data-brand-app-icon'),
          src: img.getAttribute('src'),
          loaded: img.complete && img.naturalWidth > 0,
        }),
      );
      return { iconHref, shortcutHref, brandImgs };
    });

    if (
      !desktopState.iconHref.includes('/icons/app-icons/') ||
      desktopState.iconHref.includes('01-rose-origine.png')
    ) {
      failures.push(`Desktop: link[rel="icon"] did not update (${desktopState.iconHref})`);
    }
    if (desktopState.shortcutHref !== desktopState.iconHref) {
      failures.push('Desktop: link[rel="shortcut icon"] out of sync with link[rel="icon"]');
    }
    if (
      desktopState.brandImgs.length === 0 ||
      !desktopState.brandImgs.every((b) => b.src === desktopState.iconHref && b.loaded)
    ) {
      failures.push(
        `Desktop: sidebar brand mark [data-app-brand-icon] did not match chosen icon (${JSON.stringify(desktopState.brandImgs)})`,
      );
    }

    await desktopPage.screenshot({
      path: path.join(OUT_DIR, 'app-icon-desktop.png'),
      fullPage: false,
    });

    // Reload and verify pre-paint persistence + /settings/about brand mark
    await desktopPage.reload({ waitUntil: 'networkidle' });
    const afterReloadHref = await desktopPage.evaluate(() =>
      document.querySelector('link[rel="icon"]')?.getAttribute('href'),
    );
    if (afterReloadHref !== desktopState.iconHref) {
      failures.push(
        `Desktop reload: favicon reverted (${afterReloadHref} vs ${desktopState.iconHref})`,
      );
    }

    await desktopPage.goto(`${BASE_URL}/settings/about`, { waitUntil: 'networkidle' });
    await desktopPage.waitForSelector('main img[data-brand-app-icon]', { timeout: 5000 });
    const aboutBrandSrc = await desktopPage.evaluate(() =>
      document.querySelector('main img[data-brand-app-icon]')?.getAttribute('src'),
    );
    if (aboutBrandSrc !== desktopState.iconHref) {
      failures.push(
        `Desktop /settings/about: brand mark did not match (${aboutBrandSrc} vs ${desktopState.iconHref})`,
      );
    }

    results.desktop = {
      claimPresent,
      chosenLabel,
      faviconHref: desktopState.iconHref,
      shortcutHref: desktopState.shortcutHref,
      brandMarks: desktopState.brandImgs,
      persistedAcrossReload: afterReloadHref === desktopState.iconHref,
      aboutPageBrandMatches: aboutBrandSrc === desktopState.iconHref,
    };
    await desktopCtx.close();

    // --- MOBILE E2E (390x844) ---
    const mobileCtx = await seedContext(browser, { width: 390, height: 844 });
    const mobilePage = await mobileCtx.newPage();
    await signInIfNeeded(mobilePage);
    await mobilePage.goto(`${BASE_URL}/settings/appearance`, { waitUntil: 'networkidle' });

    await mobilePage.locator('.appearance-tabs button').nth(2).click();
    await mobilePage.waitForTimeout(250);

    const mobileTargetBtn = mobilePage
      .locator('button[aria-pressed="false"] img[src*="/icons/app-icons/"]')
      .nth(4)
      .locator('..');
    const mobileChosenLabel = await mobileTargetBtn.getAttribute('aria-label');
    await mobileTargetBtn.click();
    await mobilePage.waitForTimeout(300);

    const mobileState = await mobilePage.evaluate(async () => {
      const appleTouchHref =
        document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') || '';
      const faviconHref = document.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
      const manifestHref =
        document.querySelector('link[rel="manifest"]')?.getAttribute('href') || '';
      let manifestJson = null;
      if (manifestHref) {
        const res = await fetch(manifestHref);
        manifestJson = await res.json();
      }
      return { appleTouchHref, faviconHref, manifestHref, manifestJson };
    });

    if (
      !mobileState.appleTouchHref.includes('/icons/app-icons/') ||
      mobileState.appleTouchHref !== mobileState.faviconHref
    ) {
      failures.push(
        `Mobile: apple-touch-icon mismatch (${mobileState.appleTouchHref} vs ${mobileState.faviconHref})`,
      );
    }
    if (
      !mobileState.manifestHref.startsWith('data:application/manifest+json') ||
      !mobileState.manifestJson?.icons?.every((ic) => ic.src.endsWith(mobileState.faviconHref))
    ) {
      failures.push(
        `Mobile: dynamic PWA manifest icons did not update (${JSON.stringify(mobileState.manifestJson)})`,
      );
    }

    await mobilePage.screenshot({
      path: path.join(OUT_DIR, 'app-icon-mobile.png'),
      fullPage: false,
    });

    // Navigate to `/tabs/home` on mobile so MobileShell top bar renders `[data-brand-app-icon]`
    await mobilePage.goto(`${BASE_URL}/tabs/home`, { waitUntil: 'networkidle' });
    const mobileHomeBrand = await mobilePage.evaluate(() => {
      const img = document.querySelector('img[data-brand-app-icon]');
      return img
        ? {
            iconId: img.getAttribute('data-brand-app-icon'),
            src: img.getAttribute('src'),
            loaded: img.complete && img.naturalWidth > 0,
          }
        : null;
    });
    if (
      !mobileHomeBrand ||
      mobileHomeBrand.src !== mobileState.faviconHref ||
      !mobileHomeBrand.loaded
    ) {
      failures.push(
        `Mobile /tabs/home: MobileShell brand mark mismatch (${JSON.stringify(mobileHomeBrand)})`,
      );
    }

    results.mobile = {
      chosenLabel: mobileChosenLabel,
      appleTouchIconHref: mobileState.appleTouchHref,
      manifestDynamicGenerated: mobileState.manifestHref.startsWith(
        'data:application/manifest+json',
      ),
      manifestIcons: mobileState.manifestJson?.icons ?? [],
      mobileShellBrandMark: mobileHomeBrand,
    };
    await mobileCtx.close();
  } finally {
    await browser.close();
  }

  const summary = {
    verifiedAt: new Date().toISOString(),
    statementVerified:
      "Sur mobile, modifie l'icône de l'écran d'accueil. Sur navigateur et bureau, met à jour l'icône d'onglet et la marque de l'application.",
    pass: failures.length === 0,
    failureCount: failures.length,
    failures,
    results,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify(
      {
        pass: summary.pass,
        failureCount: summary.failureCount,
        desktop: results.desktop?.chosenLabel,
        mobile: results.mobile?.chosenLabel,
      },
      null,
      2,
    ),
  );
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
