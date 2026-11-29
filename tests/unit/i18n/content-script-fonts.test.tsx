import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { textScriptLocales } from '@/i18n/text-script-fonts';
import { useScriptTextFonts } from '@/hooks/useScriptTextFonts';
import { preloadScriptFont } from '@/i18n/script-fonts';
vi.mock('@/i18n/script-fonts', () => ({
  preloadScriptFont: vi.fn().mockResolvedValue(undefined),
  scriptFontFor: (locale: string) => ({ family: `Test Script ${locale}` }),
}));
afterEach(() => {
  vi.clearAllMocks();
  document.documentElement.style.removeProperty('--locale-font');
});

describe('content scripts are independent of interface language', () => {
  it.each([
    ['مرحباً', 'ar'],
    ['שלום', 'he'],
    ['हिन्दी', 'hi'],
    ['বাংলা', 'bn'],
    ['தமிழ்', 'ta'],
    ['తెలుగు', 'te'],
    ['മലയാളം', 'ml'],
    ['සිංහල', 'si'],
    ['አማርኛ', 'am'],
    ['ខ្មែរ', 'km'],
    ['ລາວ', 'lo'],
    ['မြန်မာ', 'my'],
    ['ไทย', 'th'],
    ['རྫོང་ཁ', 'dz'],
    ['日本語のテスト', 'ja'],
    ['한국어', 'ko'],
  ])(
    'detects the necessary script for %s without inventing a language identity',
    (text, fontLocale) => {
      expect(textScriptLocales(text)).toContain(fontLocale);
    },
  );
  it('keeps Latin editorial typefaces and avoids unnecessary font loads', () => {
    expect(textScriptLocales('Au commencement était la Parole. 123')).toEqual(
      [],
    );
    const { result } = renderHook(() =>
      useScriptTextFonts('A Latin quotation.'),
    );
    expect(result.current).toEqual({});
    expect(preloadScriptFont).not.toHaveBeenCalled();
  });
  it('uses an explicit corpus hint for ambiguous Han, independently of UI', () => {
    expect(textScriptLocales('聖經', 'zh-TW')).toEqual(['zh-Hant']);
    expect(textScriptLocales('圣经')).toEqual(['zh']);
    expect(textScriptLocales('漢字', 'ja')).toEqual(['ja']);
  });
  it('loads multiple scripts and preserves the UI fallback for inline controls', async () => {
    document.documentElement.style.setProperty(
      '--locale-font',
      'Original UI font',
    );
    const { result, rerender } = renderHook(
      ({ text }) => useScriptTextFonts(text),
      { initialProps: { text: 'مرحبا 日本語です' } },
    );
    await waitFor(() => expect(preloadScriptFont).toHaveBeenCalledWith('ar'));
    expect(preloadScriptFont).toHaveBeenCalledWith('ja');
    expect(result.current).toEqual({
      '--locale-font':
        '"Test Script ja", "Test Script ar", var(--ui-script-font, "VersyFlow Script Fallback")',
    });
    expect(
      document.documentElement.style.getPropertyValue('--locale-font'),
    ).toBe('Original UI font');
    rerender({ text: 'Latin text again.' });
    expect(result.current).toEqual({});
    expect(
      document.documentElement.style.getPropertyValue('--locale-font'),
    ).toBe('Original UI font');
  });
  it('does not allow a slow previous load to overwrite the new text font', async () => {
    let finish: () => void = () => {};
    vi.mocked(preloadScriptFont).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result, rerender } = renderHook(
      ({ text }) => useScriptTextFonts(text),
      { initialProps: { text: 'مرحبا' } },
    );
    rerender({ text: '日本語です' });
    finish();
    await waitFor(() =>
      expect(result.current).toEqual({
        '--locale-font':
          '"Test Script ja", var(--ui-script-font, "VersyFlow Script Fallback")',
      }),
    );
  });
});
