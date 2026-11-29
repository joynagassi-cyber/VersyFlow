import { describe, expect, it } from 'vitest';
import { formatLegacyInterpolation } from '../../../src/i18n/legacy-interpolation';
import i18next, { initI18next } from '../../../src/i18n/i18next-init';

describe('legacy catalogue interpolation', () => {
  it('resolves supplied single-brace variables, including localized integers', () => {
    expect(
      formatLegacyInterpolation('{count} book{plural}', { count: 2 }, 'en'),
    ).toBe('2 books');
    expect(
      formatLegacyInterpolation('کتاب‌ها: {count}{plural}', { count: 2 }, 'fa'),
    ).toBe('کتاب‌ها: ۲');
    expect(
      formatLegacyInterpolation(
        'Verset {current} / {total} — {reference}',
        { current: 2, total: 4, reference: 'Jean 3:16' },
        'fr',
      ),
    ).toBe('Verset 2 / 4 — Jean 3:16');
  });
  it('does not invent values or recursively interpret inserted text', () => {
    expect(formatLegacyInterpolation('{count} book{plural}', {}, 'en')).toBe(
      '{count} book{plural}',
    );
    expect(formatLegacyInterpolation('{word}', { word: '{count}' }, 'en')).toBe(
      '{count}',
    );
    expect(
      formatLegacyInterpolation('{{count}} {count}', { count: 2 }, 'en'),
    ).toBe('{{count}} 2');
    expect(
      formatLegacyInterpolation(
        '{word}',
        Object.create({ word: 'inherited' }) as Record<string, unknown>,
        'en',
      ),
    ).toBe('{word}');
  });
  it('runs in the actual i18next pipeline without breaking double-brace placeholders', async () => {
    await initI18next();
    expect(i18next.t('bible.bookCount', { lng: 'fa', count: 2 })).toBe(
      'تعداد کتاب‌ها: ۲',
    );
    const position = i18next.t('practicePolish.passagePosition', {
      lng: 'am',
      current: 2,
      total: 4,
    });
    expect(position).not.toMatch(/\{(?:current|total)\}/);
    const suffix = i18next.t('settings.dataHighlightsCount', {
      lng: 'en',
      count: 3,
    });
    expect(suffix).not.toMatch(/\{(?:count|plural)\}/);
  });
});
