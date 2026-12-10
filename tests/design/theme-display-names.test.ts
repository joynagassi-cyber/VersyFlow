/**
 * Noms des thèmes — contrat de l'écran Apparence.
 *
 * Les catalogues importés portent les libellés de leur source (« ShaderGradient
 * 93 Twilight Blue », « Neon Pink Black »…) : trop longs pour une vignette et
 * sans unité entre familles. L'application affiche les noms courts de
 * `src/theme/display-names.ts`. Ces tests garantissent qu'aucun identifiant du
 * catalogue n'est oublié, que chaque nom tient en deux mots, et qu'aucun nom
 * n'est utilisé deux fois dans une même famille — un doublon rendrait deux
 * thèmes indiscernables au choix.
 */
import { describe, expect, it } from 'vitest';
import {
  CATEGORY_NAMES,
  GRADIENT_NAMES,
  MAX_WORDS,
  PRESET_NAMES,
  THEME_NAMES,
  pickLocalizedName,
} from '@/theme/display-names';
import { THEME_CATEGORIES, ALL_THEMES, themeDisplayName } from '@/theme/theme-catalog';
import { MESH_GRADIENTS, gradientDisplayName } from '@/theme/gradients';
import { PRESET_CATALOG, presetDisplayName } from '@/theme/preset-catalog';
import { categoryDisplayName } from '@/theme/theme-catalog';
import { fr } from '@/i18n/locales/fr';
import { en } from '@/i18n/locales/en';

const words = (name: string) => name.trim().split(/\s+/).filter(Boolean).length;

const families: Array<{
  label: string;
  entries: Array<{ id: string; fr: string; en: string }>;
}> = [
  {
    label: 'fonds image',
    entries: ALL_THEMES.map((t) => ({
      id: t.id,
      fr: themeDisplayName(t, 'fr'),
      en: themeDisplayName(t, 'en'),
    })),
  },
  {
    label: 'dégradés',
    entries: MESH_GRADIENTS.map((g) => ({
      id: g.id,
      fr: gradientDisplayName(g, 'fr'),
      en: gradientDisplayName(g, 'en'),
    })),
  },
  {
    label: 'couleurs',
    entries: PRESET_CATALOG.map((p) => ({
      id: p.id,
      fr: presetDisplayName(p, 'fr'),
      en: presetDisplayName(p, 'en'),
    })),
  },
];

describe('noms de thèmes', () => {
  it('nomme chaque entrée du catalogue, sans laisser un identifiant brut', () => {
    for (const family of families) {
      for (const entry of family.entries) {
        expect(entry.fr, `${family.label} ${entry.id} (fr)`).not.toBe('');
        expect(entry.en, `${family.label} ${entry.id} (en)`).not.toBe('');
        expect(entry.fr).not.toMatch(/^(mesh|gri|arc|lum|pho)-/);
      }
    }
  });

  it('tient en un ou deux mots, dans les deux langues', () => {
    for (const family of families) {
      for (const entry of family.entries) {
        expect(words(entry.fr), `${family.label} ${entry.id} fr = « ${entry.fr} »`).toBeLessThanOrEqual(
          MAX_WORDS,
        );
        expect(words(entry.en), `${family.label} ${entry.id} en = « ${entry.en} »`).toBeLessThanOrEqual(
          MAX_WORDS,
        );
      }
    }
  });

  it('donne à chaque famille des noms distincts', () => {
    for (const family of families) {
      for (const language of ['fr', 'en'] as const) {
        const names = family.entries.map((entry) => entry[language].toLowerCase());
        const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
        expect(new Set(duplicates), `${family.label} (${language})`).toEqual(new Set());
      }
    }
  });

  it('couvre exactement les identifiants des catalogues', () => {
    expect(Object.keys(THEME_NAMES).sort()).toEqual(ALL_THEMES.map((t) => t.id).sort());
    expect(Object.keys(GRADIENT_NAMES).sort()).toEqual(MESH_GRADIENTS.map((g) => g.id).sort());
    expect(Object.keys(PRESET_NAMES).sort()).toEqual(PRESET_CATALOG.map((p) => p.id).sort());
    expect(Object.keys(CATEGORY_NAMES).sort()).toEqual(THEME_CATEGORIES.map((c) => c.id).sort());
  });

  it('retombe sur le libellé du catalogue quand un identifiant est inconnu', () => {
    expect(pickLocalizedName(undefined, 'fr')).toBeUndefined();
    expect(themeDisplayName({ id: 'inconnu', name: 'Nom source' }, 'en')).toBe('Nom source');
    expect(presetDisplayName({ id: 'inconnu', label: 'Source label' }, 'fr')).toBe('Source label');
  });

  it('reste indépendant de la casse de la langue', () => {
    const silk = themeDisplayName({ id: 'gri-onde-soie', name: 'Onde de soie' }, 'EN');
    expect(silk).toBe('Silk');
  });
});

describe('cohérence avec les traductions', () => {
  /**
   * L'écran Apparence lit d'abord `appearanceEditor.theme_<id>` /
   * `cat_<id>` dans la locale, et retombe sur `display-names.ts`. Les deux
   * couches doivent dire la même chose en `fr` et en `en` : sans ce garde-fou,
   * renommer un thème dans `display-names.ts` laisserait l'ancien nom dans
   * l'interface française.
   */
  const editor = (locale: typeof fr) =>
    (locale as unknown as { appearanceEditor: Record<string, string> })
      .appearanceEditor;

  it('les noms FR/EN du sélecteur correspondent aux noms courts', () => {
    for (const [language, locale] of [
      ['fr', fr],
      ['en', en],
    ] as const) {
      const strings = editor(locale);
      for (const entry of ALL_THEMES) {
        const declared = strings[`theme_${entry.id}`];
        if (declared === undefined) continue;
        expect(
          declared,
          `appearanceEditor.theme_${entry.id} (${language})`,
        ).toBe(themeDisplayName(entry, language));
      }
      for (const category of THEME_CATEGORIES) {
        const declared = strings[`cat_${category.id}`];
        if (declared === undefined) continue;
        expect(declared, `appearanceEditor.cat_${category.id} (${language})`).toBe(
          categoryDisplayName(category, language),
        );
      }
    }
  });
});
