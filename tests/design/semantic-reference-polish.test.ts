import { describe, expect, it } from 'vitest';
import { formatVerseKey, normalizeVerseKey } from '@/hooks/useSemanticTags';
import { fr } from '@/i18n/locales/fr';
import { en } from '@/i18n/locales/en';
describe('références publiques, pas codes internes', () => {
  it.each([
    ['php:4:13', 'phil:4:13', 'Philippiens 4:13'],
    ['jos:1:9', 'jos:1:9', 'Josué 1:9'],
    ['isa:40:31', 'isa:40:31', 'Ésaïe 40:31'],
  ])(
    'formate %s et conserve la clé canonique pour le texte',
    (key, canonical, name) => {
      expect(normalizeVerseKey(key)).toBe(canonical);
      expect(formatVerseKey(key, 'fr')).toBe(name);
    },
  );
  it('les libellés génériques ne contiennent plus de placeholder non interpolable', () => {
    expect(fr.semantic.verses).toBe('Versets');
    expect(en.semantic.verses).toBe('Verses');
  });
});
