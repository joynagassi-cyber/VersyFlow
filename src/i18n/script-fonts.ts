import { normalizeLocaleCode } from '@/domains/i18n/config';

/** Self-hosted script coverage, loaded on demand; Latin theme fonts stay first. */
export const SCRIPT_FONTS: Record<
  string,
  { family: string; sample: string; load: () => Promise<unknown> }
> = {
  zh: {
    family: 'VersyFlow Noto Sans SC',
    sample: '首页更多圣经',
    load: () => import('./fonts/noto-sans-sc.css'),
  },
  'zh-Hant': {
    family: 'VersyFlow Noto Sans TC',
    sample: '首頁更多聖經',
    load: () => import('./fonts/noto-sans-tc.css'),
  },
  ja: {
    family: 'VersyFlow Noto Sans JP',
    sample: 'ホーム聖書',
    load: () => import('./fonts/noto-sans-jp.css'),
  },
  ko: {
    family: 'VersyFlow Noto Sans KR',
    sample: '홈 성경',
    load: () => import('./fonts/noto-sans-kr.css'),
  },
  ar: {
    family: 'VersyFlow Noto Sans Arabic',
    sample: 'العربية',
    load: () => import('./fonts/noto-sans-arabic.css'),
  },
  he: {
    family: 'VersyFlow Noto Sans Hebrew',
    sample: 'עברית',
    load: () => import('./fonts/noto-sans-hebrew.css'),
  },
  hi: {
    family: 'VersyFlow Noto Sans Devanagari',
    sample: 'हिन्दी',
    load: () => import('./fonts/noto-sans-devanagari.css'),
  },
  bn: {
    family: 'VersyFlow Noto Sans Bengali',
    sample: 'বাংলা',
    load: () => import('./fonts/noto-sans-bengali.css'),
  },
  ta: {
    family: 'VersyFlow Noto Sans Tamil',
    sample: 'தமிழ்',
    load: () => import('./fonts/noto-sans-tamil.css'),
  },
  te: {
    family: 'VersyFlow Noto Sans Telugu',
    sample: 'తెలుగు',
    load: () => import('./fonts/noto-sans-telugu.css'),
  },
  ml: {
    family: 'VersyFlow Noto Sans Malayalam',
    sample: 'മലയാളം',
    load: () => import('./fonts/noto-sans-malayalam.css'),
  },
  si: {
    family: 'VersyFlow Noto Sans Sinhala',
    sample: 'සිංහල',
    load: () => import('./fonts/noto-sans-sinhala.css'),
  },
  am: {
    family: 'VersyFlow Noto Sans Ethiopic',
    sample: 'አማርኛ',
    load: () => import('./fonts/noto-sans-ethiopic.css'),
  },
  km: {
    family: 'VersyFlow Noto Sans Khmer',
    sample: 'ខ្មែរ',
    load: () => import('./fonts/noto-sans-khmer.css'),
  },
  lo: {
    family: 'VersyFlow Noto Sans Lao',
    sample: 'ລາວ',
    load: () => import('./fonts/noto-sans-lao.css'),
  },
  my: {
    family: 'VersyFlow Noto Sans Myanmar',
    sample: 'မြန်မာ',
    load: () => import('./fonts/noto-sans-myanmar.css'),
  },
  th: {
    family: 'VersyFlow Noto Sans Thai',
    sample: 'ไทย',
    load: () => import('./fonts/noto-sans-thai.css'),
  },
  dz: {
    family: 'VersyFlow Noto Serif Tibetan',
    sample: 'རྫོང་ཁ',
    load: () => import('./fonts/noto-serif-tibetan.css'),
  },
};

export function scriptFontFor(locale: string) {
  const code = normalizeLocaleCode(locale);
  return SCRIPT_FONTS[
    (
      { fa: 'ar', ur: 'ar', ps: 'ar', sd: 'ar', ne: 'hi' } as Record<
        string,
        string
      >
    )[code] ?? code
  ];
}

export async function loadScriptFont(locale: string): Promise<void> {
  if (typeof document === 'undefined') return;
  const font = scriptFontFor(locale);
  if (!font) {
    document.documentElement.style.removeProperty('--locale-font');
    document.documentElement.style.removeProperty('--ui-script-font');
    return;
  }
  // Set synchronously so a slow previous request cannot overwrite a new choice.
  document.documentElement.style.setProperty(
    '--locale-font',
    `"${font.family}"`,
  );
  document.documentElement.style.setProperty('--ui-script-font', `"${font.family}"`);
  await preloadScriptFont(locale);
}

/** Load a content script without changing the document's UI font or locale. */
export async function preloadScriptFont(locale: string): Promise<void> {
  const font = scriptFontFor(locale);
  if (!font || typeof document === 'undefined') return;
  await font.load();
  if (document.fonts?.load)
    await document.fonts.load(`16px "${font.family}"`, font.sample);
}
