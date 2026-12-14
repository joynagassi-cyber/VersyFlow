import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Module CJS sans déclaration de types : l'import ESM exigerait un .d.ts dédié pour un cast identique.
const { auditRepository } = require('../../../scripts/i18n/audit-language-residue.cjs') as {
  auditRepository: (rootDir?: string) => {
    status: string;
    nativeReviewed: boolean;
    localesAudited: number;
    hardErrorCount: number;
    errors: {
      enFrenchLeaks: unknown[];
      frenchLeaks: unknown[];
      englishLeaks: unknown[];
      nonLatinAsciiLeaks: unknown[];
      corruptions: unknown[];
      unclassifiedJsxLiterals: unknown[];
    };
    contextualClassification: {
      invariantMatches: number;
      verifiedCognateMatches: number;
      latinScriptEnglishIdenticalLocalesCount: number;
      knownLegacyWarnings: { locale: string; severity: string }[];
    };
  };
};

describe('contextual language residue and corruption audit', () => {
  it('verifies zero French, English, or non-Latin ASCII leaks, corruptions, and hardcoded JSX text in the live repository', () => {
    const report = auditRepository(process.cwd());
    expect(report.localesAudited).toBe(45);
    expect(report.nativeReviewed).toBe(false);
    expect(report.errors.enFrenchLeaks).toEqual([]);
    expect(report.errors.frenchLeaks).toEqual([]);
    expect(report.errors.englishLeaks).toEqual([]);
    expect(report.errors.nonLatinAsciiLeaks).toEqual([]);
    expect(report.errors.corruptions).toEqual([]);
    expect(report.errors.unclassifiedJsxLiterals).toEqual([]);
    expect(report.hardErrorCount).toBe(0);
    expect(report.status).toBe('clean-pending-native-review');
    expect(report.contextualClassification.invariantMatches).toBeGreaterThan(400);
    expect(report.contextualClassification.verifiedCognateMatches).toBeGreaterThan(150);
    expect(report.contextualClassification.latinScriptEnglishIdenticalLocalesCount).toBe(0);
    expect(report.contextualClassification.knownLegacyWarnings).toEqual([]);
  }, 30_000);

  it('catches French leaks, repetition degenerations, non-Latin ASCII leaks, and hardcoded JSX text while allowing true cognates', () => {
    const root = mkdtempSync(join(tmpdir(), 'vf-residue-audit-'));
    try {
      mkdirSync(join(root, 'src/i18n/locales'), { recursive: true });
      mkdirSync(join(root, 'src/domains/i18n'), { recursive: true });
      mkdirSync(join(root, 'app'), { recursive: true });
      writeFileSync(
        join(root, 'src/domains/i18n/config.ts'),
        "export const SUPPORTED_LANGUAGES = [{ code: 'en' }, { code: 'fr' }, { code: 'de' }, { code: 'ru' }, { code: 'tw' }];",
      );
      writeFileSync(
        join(root, 'src/i18n/i18next-init.ts'),
        "const NAMESPACES = ['common'] as const;",
      );
      writeFileSync(
        join(root, 'src/i18n/flatten-resources.ts'),
        readFileSync('src/i18n/flatten-resources.ts', 'utf8'),
      );
      writeFileSync(
        join(root, 'src/i18n/locales/en.ts'),
        "export const en = { common: { appName: 'VersyFlow', profil: 'Profile', saved: 'Saved' } };",
      );
      writeFileSync(
        join(root, 'src/i18n/locales/fr.ts'),
        "export const fr = { common: { appName: 'VersyFlow', profil: 'Profil', saved: 'Enregistré' } };",
      );
      // German 'Profil' is a true cognate (allowed), whereas 'Enregistré' is a French leak (error)
      writeFileSync(
        join(root, 'src/i18n/locales/de.ts'),
        "export const de = { common: { appName: 'VersyFlow', profil: 'Profil', saved: 'Enregistré' } };",
      );
      // Russian 'Saved' is a non-Latin pure-ASCII leak (error)
      writeFileSync(
        join(root, 'src/i18n/locales/ru.ts'),
        "export const ru = { common: { appName: 'VersyFlow', profil: 'Профиль', saved: 'Saved' } };",
      );
      // Twi 'mʼmʼmʼmʼmwina' is a repetition degeneration and 'Kukumbukira' is a Chichewa leak (2 errors)
      writeFileSync(
        join(root, 'src/i18n/locales/tw.ts'),
        "export const tw = { common: { appName: 'VersyFlow', profil: 'Kukumbukira', saved: 'mʼmʼmʼmʼmʼmwina' } };",
      );
      writeFileSync(
        join(root, 'app/Screen.tsx'),
        'export function Screen() { return <div>Untranslated button</div>; }',
      );

      const report = auditRepository(root);
      expect(report.status).toBe('residue-errors-detected');
      expect(report.errors.frenchLeaks).toHaveLength(1);
      expect(report.errors.englishLeaks).toHaveLength(1);
      expect(report.errors.nonLatinAsciiLeaks).toHaveLength(1);
      expect(report.errors.corruptions).toHaveLength(2);
      expect(report.errors.unclassifiedJsxLiterals).toHaveLength(1);
      expect(report.contextualClassification.verifiedCognateMatches).toBe(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 30_000);
});
