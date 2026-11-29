import { describe, expect, it } from 'vitest';
import { flattenNamespaces } from '../../../src/i18n/flatten-resources';

describe('contextual translation reuse', () => {
  it('reuses target-language labels for exact duplicate concepts', () => {
    const flat = flattenNamespaces(
      {
        bible: { continuous: 'قراءة متواصلة' },
        progress: { mastered: 'متقنة' },
        settings: { dark: 'داكن', backup: 'نسخة احتياطية' },
        nav: { explore: 'الكتاب المقدس' },
      },
      ['bible', 'progress', 'settings', 'nav'],
    );
    expect(flat['bible.continuousMode']).toBe('قراءة متواصلة');
    expect(flat['bible.continuousReading']).toBe('قراءة متواصلة');
    expect(flat['progress.masteredSingle']).toBe('متقنة');
    expect(flat['settings.darkOnly']).toBe('داكن');
    expect(flat['settings.backupScreen.title']).toBe('نسخة احتياطية');
    expect(flat['nav.bible']).toBe('الكتاب المقدس');
  });
  it('never replaces an explicit translation or escapes selected namespaces', () => {
    const flat = flattenNamespaces(
      {
        bible: { continuous: 'Continu', continuousMode: 'Lecture continue' },
        settings: { dark: 'Sombre' },
      },
      ['bible'],
    );
    expect(flat['bible.continuousMode']).toBe('Lecture continue');
    expect(flat['settings.darkOnly']).toBeUndefined();
    expect(flat['nav.bible']).toBeUndefined();
  });
  it('does not create fallback text when the source label is missing', () => {
    expect(flattenNamespaces({}, ['bible', 'settings', 'nav'])).toEqual({});
  });
});
