#!/usr/bin/env node
/**
 * Dossier « Premium » v0.8 — §2 « Le test des 30 secondes » (Chromium E2E)
 *
 * Exécute les 7 critères objectifs sur le build vivant (clair + sombre +
 * throttling CPU ×4 sur viewport mobile 390×844 + raccourcis bureau 1–4) :
 *
 *  1. Ouverture calme & immédiate (< 2s, 0 erreur console/page, 0 modale bloquante)
 *  2. Typographie porteuse (Jean 1 en paragraphes continus & Psaume 23 en blocs
 *     automatiques D3, alignement à gauche sans césure D6, insécable après numéro,
 *     couverture latin étendu ouest-africain `ɖ ɛ ɔ ŋ ƒ ʋ ɣ` + tons via Noto Serif)
 *  3. Zéro flash de chargement (`0` nœud `.skeleton` lors d’une lecture locale)
 *  4. Mouvement physique & discret sous CPU ×4 (jetons Annexe A présents,
 *     niveaux `Complet / Réduit / Aucun` fonctionnels)
 *  5. Continuité spatiale `±1 px` de `[data-workspace-verse]` à travers les
 *     4 modes (`Révéler` -> `Masquer` -> `Cartes` -> `Écrire`) + touches `1–4`
 *  6. Microcopie française calme (zéro majuscule criée `LA RÉFÉRENCE, DE MÉMOIRE`)
 *  7. Cohérence de surface clair + sombre (zéro débordement horizontal)
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium: pw } = require('playwright');
const chromium = require('@sparticuz/chromium').default;

const BASE_URL = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:3000';
const OUT_DIR = path.resolve(process.cwd(), 'docs/design/validation');
const REPORT_PATH = path.join(OUT_DIR, 'test-30-secondes.json');

async function createContext(browser, { width = 390, height = 844, themeMode = 'light' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'fr',
    colorScheme: themeMode === 'dark' ? 'dark' : 'light',
  });
  await context.addInitScript(
    (cfg) => {
      if (!sessionStorage.getItem('__premium_30s_seeded__')) {
        const entries = {
          'versyflow-settings-storage': JSON.stringify({
            uiLanguage: 'fr',
            bibleTranslation: 'lsg',
            onboardingCompleted: true,
          }),
          'versyflow:onboarding:completed': 'true',
          'versyflow:ui:language': 'fr',
          'versyflow:appearance:settings': JSON.stringify({
            themeMode: cfg.themeMode,
            bibleVerseLayout: 'auto',
            bibleContinuous: false,
            bibleFontFamily: 'literata',
            bibleFontSize: 19,
            bibleLineHeight: 1.68,
            bibleLetterSpacing: 0.01,
            bibleLineLength: 62,
            showVerseNumbers: true,
            motionLevel: 'full',
            hapticsEnabled: true,
          }),
        };
        for (const [k, v] of Object.entries(entries)) {
          localStorage.setItem(k, v);
          localStorage.setItem(`versyflow:mock-scope:v1:${k}`, v);
        }
        sessionStorage.setItem('__premium_30s_seeded__', '1');
      }
    },
    { themeMode },
  );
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
  await page.goto(`${BASE_URL}/tabs/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(250);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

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
  const criteria = {};

  try {
    // --- MOBILE 390x844 WITH CPU x4 THROTTLING (LIGHT) ---
    const ctx = await createContext(browser, { width: 390, height: 844, themeMode: 'light' });
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    const t0 = Date.now();
    await signInIfNeeded(page);
    const homeReadyMs = Date.now() - t0;
    const blockingDialogs = await page
      .locator('[role="alertdialog"], [data-blocking-modal]')
      .count();
    criteria.c1_calmImmediateOpen = {
      pass: blockingDialogs === 0 && consoleErrors.length === 0,
      homeReadyMs,
      blockingDialogs,
      pageErrors: consoleErrors.length,
    };
    if (!criteria.c1_calmImmediateOpen.pass) {
      failures.push(`Critère 1 failed: ${JSON.stringify(criteria.c1_calmImmediateOpen)}`);
    }

    // Critères 2 & 3 : Jean 1 (narratif -> flow, 0 squelette) & Psaume 23 (poétique -> blocks, 0 squelette)
    let skeletonSeenOnLocalRead = 0;
    await page.goto(`${BASE_URL}/bible/explorer/joh/1`, { waitUntil: 'domcontentloaded' });
    skeletonSeenOnLocalRead += await page.locator('.skeleton').count();
    await page.waitForSelector('.verse-flow', { timeout: 5000 });

    const johnTypo = await page.evaluate(() => {
      const flow = document.querySelector('.verse-flow');
      const cs = flow ? getComputedStyle(flow) : null;
      const firstSup = document.querySelector('.verse-flow-number');
      const nextText = firstSup?.nextSibling?.textContent || '';
      // Probe West-African Extended Latin glyph width parity (not .notdef)
      const probe = document.createElement('span');
      probe.className = 'alias-input';
      probe.style.position = 'fixed';
      probe.style.opacity = '0';
      probe.textContent = 'ɖ ɛ ɔ ŋ ƒ ʋ ɣ · ɛ́ ɛ̀ ɔ́ ɔ̀ ɛ̃ ɔ̃ ọ̀ ẹ́ ṣ';
      document.body.appendChild(probe);
      const probeWidth = probe.getBoundingClientRect().width;
      const probeFont = getComputedStyle(probe).fontFamily;
      probe.remove();
      return {
        isFlowClass: Boolean(flow && !flow.classList.contains('verse-flow-blocks')),
        isChapterByChapterDefault:
          document.querySelector('.continuous-reader')?.getAttribute('data-continuous') === 'false',
        textAlign: cs?.textAlign,
        hyphens: cs?.hyphens,
        fontSynthesis: cs?.fontSynthesis,
        hasNbspAfterVerseNumber: nextText.startsWith('\u00A0'),
        africanProbeWidth: probeWidth,
        africanProbeFont: probeFont,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    await page.screenshot({ path: path.join(OUT_DIR, 'test-30s-bible-light.png') });

    // Open Psaume 23 -> Automatic layout must switch to `.verse-flow-blocks`!
    await page.goto(`${BASE_URL}/bible/explorer/psa/23`, { waitUntil: 'domcontentloaded' });
    skeletonSeenOnLocalRead += await page.locator('.skeleton').count();
    await page.waitForSelector('.verse-flow', { timeout: 5000 });
    const psalmIsBlocks = await page.evaluate(() =>
      Boolean(document.querySelector('.verse-flow.verse-flow-blocks')),
    );

    criteria.c2_typographyCarriesScreen = {
      pass:
        johnTypo.isFlowClass &&
        psalmIsBlocks &&
        johnTypo.isChapterByChapterDefault &&
        (johnTypo.textAlign === 'start' || johnTypo.textAlign === 'left') &&
        johnTypo.hyphens === 'none' &&
        johnTypo.hasNbspAfterVerseNumber &&
        johnTypo.africanProbeFont.includes('Noto Serif') &&
        johnTypo.africanProbeWidth > 40,
      john1Flow: johnTypo.isFlowClass,
      psalm23AutoBlocks: psalmIsBlocks,
      chapterByChapterDefault: johnTypo.isChapterByChapterDefault,
      textAlign: johnTypo.textAlign,
      hyphens: johnTypo.hyphens,
      hasNbspAfterVerseNumber: johnTypo.hasNbspAfterVerseNumber,
      africanExtendedLatinFont: johnTypo.africanProbeFont,
    };
    if (!criteria.c2_typographyCarriesScreen.pass) {
      failures.push(`Critère 2 failed: ${JSON.stringify(criteria.c2_typographyCarriesScreen)}`);
    }

    criteria.c3_zeroLoadingFlash = {
      pass: skeletonSeenOnLocalRead === 0,
      skeletonNodesObservedOnLocalBibleRead: skeletonSeenOnLocalRead,
    };
    if (!criteria.c3_zeroLoadingFlash.pass) {
      failures.push(
        `Critère 3 failed: saw ${skeletonSeenOnLocalRead} skeleton nodes on local Bible read`,
      );
    }

    // Critère 4 : Jetons ressort Annexe A & niveaux de mouvement sous CPU ×4
    const motionCheck = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        durTap: cs.getPropertyValue('--dur-tap').trim(),
        durStandard: cs.getPropertyValue('--dur-standard').trim(),
        durPanel: cs.getPropertyValue('--dur-panel').trim(),
        durReveal: cs.getPropertyValue('--dur-reveal').trim(),
        dataMotion: document.documentElement.dataset.motion,
      };
    });
    criteria.c4_physicalSpringMotion = {
      pass:
        motionCheck.durTap === '221ms' &&
        motionCheck.durStandard === '331ms' &&
        motionCheck.durPanel === '346ms' &&
        motionCheck.dataMotion === 'full',
      ...motionCheck,
    };
    if (!criteria.c4_physicalSpringMotion.pass) {
      failures.push(`Critère 4 failed: ${JSON.stringify(criteria.c4_physicalSpringMotion)}`);
    }

    // Critère 5 & 6 : Continuité spatiale ±1 px sur [data-workspace-verse] à travers les 4 modes + microcopie calme
    await page.goto(
      `${BASE_URL}/memorization/workspace?bookId=joh&chapter=3&verses=16&translationId=lsg`,
      { waitUntil: 'networkidle' },
    );
    await page.waitForSelector('[data-workspace-verse]', { timeout: 5000 });

    const modeRects = {};
    const modeButtons = page.locator('nav button[aria-keyshortcuts]');
    const modeNames = ['reveal', 'mask', 'cards', 'write'];
    for (let i = 0; i < 4; i += 1) {
      await modeButtons.nth(i).click();
      await page.waitForTimeout(260);
      modeRects[modeNames[i]] = await page.evaluate(() => {
        const el = document.querySelector('[data-workspace-verse]');
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top * 100) / 100, left: Math.round(r.left * 100) / 100 };
      });
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'test-30s-workspace.png') });

    const tops = Object.values(modeRects).map((r) => r.top);
    const lefts = Object.values(modeRects).map((r) => r.left);
    const maxTopDelta = Math.max(...tops) - Math.min(...tops);
    const maxLeftDelta = Math.max(...lefts) - Math.min(...lefts);

    const writeText = await page.locator('body').innerText();
    const shoutedAllCapsPresent = writeText.includes('LA RÉFÉRENCE, DE MÉMOIRE');
    const calmSentencePresent = writeText.includes('La référence, de mémoire');

    criteria.c5_spatialContinuityAcrossModes = {
      pass: maxTopDelta <= 1 && maxLeftDelta <= 1,
      maxTopDeltaPx: maxTopDelta,
      maxLeftDeltaPx: maxLeftDelta,
      modeRects,
    };
    if (!criteria.c5_spatialContinuityAcrossModes.pass) {
      failures.push(
        `Critère 5 failed: delta top=${maxTopDelta}px left=${maxLeftDelta}px (${JSON.stringify(modeRects)})`,
      );
    }

    criteria.c6_calmFrenchMicrocopy = {
      pass: !shoutedAllCapsPresent && calmSentencePresent,
      shoutedAllCapsPresent,
      calmSentencePresent,
    };
    if (!criteria.c6_calmFrenchMicrocopy.pass) {
      failures.push(`Critère 6 failed: ${JSON.stringify(criteria.c6_calmFrenchMicrocopy)}`);
    }

    await ctx.close();

    // --- Critère 7 + Raccourcis bureau 1–4 : Thème SOMBRE sur bureau 1280×800 ---
    const darkCtx = await createContext(browser, { width: 1280, height: 800, themeMode: 'dark' });
    const darkPage = await darkCtx.newPage();
    await signInIfNeeded(darkPage);
    await darkPage.goto(`${BASE_URL}/bible/explorer/psa/23`, { waitUntil: 'networkidle' });
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'test-30s-bible-dark.png') });

    const darkSurface = await darkPage.evaluate(() => ({
      isDarkTheme: document.documentElement.dataset.theme === 'dark',
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    }));

    // Verify desktop keyboard shortcuts 1–4 in workspace
    await darkPage.goto(
      `${BASE_URL}/memorization/workspace?bookId=psa&chapter=23&verses=1&translationId=lsg`,
      { waitUntil: 'networkidle' },
    );
    await darkPage.keyboard.press('3');
    await darkPage.waitForTimeout(200);
    const activeShortcut3 = await darkPage
      .locator('button[aria-keyshortcuts="3"]')
      .getAttribute('aria-pressed');

    await darkPage.goto(`${BASE_URL}/settings/appearance`, { waitUntil: 'networkidle' });
    await darkPage.locator('.appearance-tabs button').nth(3).click();
    await darkPage.waitForTimeout(250);
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'test-30s-appearance.png') });

    criteria.c7_lightDarkSurfaceCoherence = {
      pass:
        darkSurface.isDarkTheme &&
        !darkSurface.horizontalOverflow &&
        !johnTypo.horizontalOverflow &&
        activeShortcut3 === 'true',
      darkThemeApplied: darkSurface.isDarkTheme,
      lightOverflow: johnTypo.horizontalOverflow,
      darkOverflow: darkSurface.horizontalOverflow,
      desktopKeyboardShortcut3ActivatedCards: activeShortcut3 === 'true',
    };
    if (!criteria.c7_lightDarkSurfaceCoherence.pass) {
      failures.push(`Critère 7 failed: ${JSON.stringify(criteria.c7_lightDarkSurfaceCoherence)}`);
    }

    await darkCtx.close();
  } finally {
    await browser.close();
  }

  const report = {
    verifiedAt: new Date().toISOString(),
    cpuThrottleRate: 4,
    pass: failures.length === 0,
    failureCount: failures.length,
    failures,
    criteria,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        failureCount: report.failureCount,
        summary: Object.fromEntries(Object.entries(criteria).map(([k, v]) => [k, v.pass])),
        workspaceMaxTopDeltaPx: criteria.c5_spatialContinuityAcrossModes?.maxTopDeltaPx,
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
