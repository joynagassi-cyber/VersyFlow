import { describe, expect, it } from 'vitest';
import { createInstance } from 'i18next';
import { flattenNamespaces } from '@/i18n/flatten-resources';
import { en } from '@/i18n/locales/en';
import { fr } from '@/i18n/locales/fr';
import { ar } from '@/i18n/locales/ar';
import { ko } from '@/i18n/locales/ko';

describe('runtime translation resources', () => {
  it('preserves arbitrary nesting but excludes undeclared namespaces and non-text leaves', () => {
    expect(
      flattenNamespaces(
        {
          settings: {
            backup: { title: 'Backup' },
            count: 1,
            choices: ['a'],
            none: null,
          },
          private: { key: 'excluded' },
        },
        ['settings'],
      ),
    ).toEqual({ 'settings.backup.title': 'Backup' });
  });
  it('loads the actual nested backup and verse toolbar resources instead of French code defaults', () => {
    const resources = flattenNamespaces(en, ['settings']);
    expect(resources['settings.backupScreen.title']).toBeTruthy();
    expect(resources['settings.verseBar.copy']).toBeTruthy();
    expect(resources['settings.verseBar.note']).toBeTruthy();
  });
  it('renders French counts without an unresolved plural variable', async () => {
    const instance = createInstance();
    await instance.init({
      lng: 'fr',
      keySeparator: false,
      resources: {
        fr: { translation: flattenNamespaces(fr, ['settings', 'onboarding']) },
      },
    });
    expect(instance.t('settings.langCount', { count: 1 })).toBe('1 langue');
    expect(instance.t('settings.langCount', { count: 3 })).toBe('3 langues');
    expect(instance.t('settings.translationChapters', { count: 2 })).toBe(
      '2 chapitres',
    );
    expect(instance.t('onboarding.langVersionsCount', { count: 1 })).toBe(
      '1 version',
    );
  });
  it('provides every setup key in Arabic without silently falling back to English', () => {
    const english = flattenNamespaces(en, ['setup']);
    const arabic = flattenNamespaces(ar, ['setup']);
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(english).sort());
    expect(arabic['setup.step']).toContain('{{current}}');
    expect(arabic['setup.step']).toContain('{{total}}');
  });
  it('interpolates the recommended mode in Korean', async () => {
    const instance = createInstance();
    await instance.init({
      lng: 'ko',
      keySeparator: false,
      resources: { ko: { translation: flattenNamespaces(ko, ['workspace']) } },
    });
    const rendered = instance.t('workspace.revealRecommendation', {
      next: 'MODE',
    });
    expect(rendered).toContain('MODE');
    expect(rendered).not.toContain('{next}');
  });
});
