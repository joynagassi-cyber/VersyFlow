import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import {
  SCRIPT_FONTS,
  loadScriptFont,
  scriptFontFor,
} from '@/i18n/script-fonts';

describe('self-hosted world script coverage', () => {
  it.each([
    'zh',
    'zh-Hant',
    'ja',
    'ko',
    'ar',
    'he',
    'hi',
    'bn',
    'ta',
    'te',
    'ml',
    'si',
    'am',
    'km',
    'lo',
    'my',
    'th',
    'dz',
  ])('ships a font, loading sample and license for %s', (locale) => {
    const font = SCRIPT_FONTS[locale];
    expect(font.family).toContain('Noto');
    expect(font.sample.length).toBeGreaterThan(0);
    const packageName =
      locale === 'dz'
        ? 'noto-serif-tibetan'
        : font.family
            .replace('VersyFlow ', '')
            .toLowerCase()
            .replace(/ /g, '-');
    expect(existsSync(`node_modules/@fontsource/${packageName}/400.css`)).toBe(
      true,
    );
    expect(
      readFileSync(`public/font-licenses/${packageName}.txt`, 'utf8'),
    ).toContain('SIL Open Font License');
  });
  it.each(['fa-IR', 'ur', 'ps', 'sd'])('covers Arabic-script %s', (locale) => {
    expect(scriptFontFor(locale)).toBe(SCRIPT_FONTS.ar);
  });
  it('uses Traditional Chinese for Taiwan and Devanagari for Nepali', () => {
    expect(scriptFontFor('zh_TW')).toBe(SCRIPT_FONTS['zh-Hant']);
    expect(scriptFontFor('ne')).toBe(SCRIPT_FONTS.hi);
  });
  it('clears the locale fallback when returning to a Latin locale', async () => {
    document.documentElement.style.setProperty('--locale-font', 'old-font');
    await loadScriptFont('fr');
    expect(
      document.documentElement.style.getPropertyValue('--locale-font'),
    ).toBe('');
  });
});

describe('script faces preserve Latin editorial typography', () => {
  it('rebuilds deterministically from licensed font packages', async () => {
    const { execFileSync } = await import('node:child_process');
    expect(() =>
      execFileSync(process.execPath, [
        'scripts/i18n/build-script-fonts.cjs',
        '--check',
      ]),
    ).not.toThrow();
  });
  it('excludes Latin glyphs from every generated script face', () => {
    const manifest = JSON.parse(
      readFileSync('public/font-licenses/manifest.json', 'utf8'),
    ) as { package: string }[];
    for (const { package: packageName } of manifest) {
      const css = readFileSync(
        `src/i18n/fonts/${packageName.split('/')[1]}.css`,
        'utf8',
      );
      expect(css).toContain("font-family: 'VersyFlow Noto");
      expect(css).not.toContain("format('woff')");
      for (const match of css.matchAll(/unicode-range:\s*([^;]+);/g)) {
        for (const range of match[1].split(',')) {
          const [start, end = start] = range
            .slice(2)
            .split('-')
            .map((value) => parseInt(value, 16));
          expect(start).toBeGreaterThan(0x2ff);
          expect(end < 0x1d00 || start > 0x1eff).toBe(true);
        }
      }
    }
  });
});
