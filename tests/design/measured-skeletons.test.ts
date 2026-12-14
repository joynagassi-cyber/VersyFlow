import { describe, expect, it } from 'vitest';
import data from '@/design/route-layouts.json';
import { measuredLayoutFor, isMeasuredLayoutComplete } from '@/components/ui/MeasuredRouteSkeleton';
const layouts = data.layouts as Record<
  string,
  Record<
    string,
    { width: number; height: number; shapes: number[][]; surfaces: number[][] }
  >
>;
describe('géométrie des squelettes mesurés', () => {
  it('mesure chaque route aux quatre largeurs sans substituer le mobile au bureau', () => {
    expect(Object.keys(layouts).length).toBeGreaterThanOrEqual(78);
    for (const [path, variants] of Object.entries(layouts)) {
      expect(Object.keys(variants), path).toEqual([
        '320',
        '390',
        '768',
        '1440',
      ]);
      for (const width of [320, 390, 768, 1440])
        expect(
          measuredLayoutFor(path, width)?.sampled,
          `${path} @ ${width}`,
        ).toBe(width);
    }
  });
  it('ne stocke que des rectangles, jamais un nom ou une valeur de champ', () => {
    const invalid: string[] = [];
    for (const [path, variants] of Object.entries(layouts))
      for (const [width, layout] of Object.entries(variants)) {
        if (!(layout.width > 0 && layout.height > 0))
          invalid.push(`${path}@${width}: dimensions`);
        for (const [index, rect] of [
          ...layout.shapes,
          ...layout.surfaces,
        ].entries()) {
          if (
            rect.length !== 5 ||
            !rect.every(Number.isFinite) ||
            !(rect[2] > 0 && rect[3] > 0)
          )
            invalid.push(`${path}@${width}: rectangle ${index}`);
        }
      }
    // Same invariants, one assertion: avoid hundreds of thousands of expect
    // allocations competing with browser audits on constrained CI workers.
    expect(invalid).toEqual([]);
  });
  it('distingue une capture de page remplie d’une capture d’état vide', () => {
    // La capture ne sème pas de données : ces états ont été mesurés vides.
    for (const path of [
      '/memorization/session',
      '/memorization/workspace',
      '/semantic/concept',
      '/semantic/tree',
      '/family/members',
    ])
      expect(isMeasuredLayoutComplete(layouts[path]['390']), path).toBe(false);
    for (const path of ['/tabs/home', '/bible/explorer/joh/3', '/review/queue'])
      expect(isMeasuredLayoutComplete(layouts[path]['390']), path).toBe(true);
  });

  it('couvre les zones complètes des écrans longs plutôt que trois blocs', () => {
    for (const path of [
      '/tabs/home',
      '/tabs/settings?tab=profile',
      '/settings/appearance',
      '/semantic',
    ]) {
      const layout = layouts[path]['390'];
      expect(layout.height, path).toBeGreaterThan(700);
      expect(layout.shapes.length, path).toBeGreaterThan(15);
    }
  });
});
