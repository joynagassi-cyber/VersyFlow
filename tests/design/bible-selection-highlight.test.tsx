/**
 * Lecture biblique : sélection multiple et surlignage à couleur.
 *
 * Ce fichier verrouille quatre décisions prises en réaction à un rendu jugé
 * imparfait — chacune correspond à un défaut observable :
 *
 *  1. **Un appui sélectionne, un second désélectionne.** La sélection est un
 *     ENSEMBLE, pas un index unique : on peut surligner quatre versets d'un
 *     coup.
 *  2. **La sélection se voit par un trait fin pointillé, jamais par un fond.**
 *     Un fond entrait en collision avec le surlignage : un verset à la fois
 *     sélectionné et surligné ne montrait plus qu'une couleur.
 *  3. **Le surlignage a une couleur choisie**, pas une teinte imposée. Cinq
 *     pastilles ; la première est l'accent actif, donc celle qui s'applique
 *     par défaut.
 *  4. **Le lavis court sous tout le verset**, espaces compris, et reste fin :
 *     c'est un lavis, pas un bloc de couleur.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'src/styles/globals.css'), 'utf8');

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string | { count: number }) =>
      typeof fallback === 'string' ? fallback : fallback ? `${fallback.count} versets` : key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));
vi.mock('@/hooks/useSemanticTags', () => ({
  useChapterSemanticTags: () => ({ tags: null, loading: false }),
}));
vi.mock('@/components/bible/VerseActionBar', () => ({
  default: ({ verses }: { verses: number[] }) => (
    <output data-testid="bar">{verses.join(',')}</output>
  ),
}));

import {
  parseStoredHighlights,
  parseStoredHighlightData,
  useHighlightStore,
  HIGHLIGHT_COLOR_IDS,
  DEFAULT_HIGHLIGHT_COLOR,
} from '@/store/highlight-store';
import { formatSelectionReference } from '@/lib/verse-selection';
import { MemoryRouter } from 'react-router-dom';
import ContinuousBibleReader from '@/components/bible/ContinuousBibleReader';
import type { BibleChapterData } from '@/domains/bible/repository-local';
import type { SplitBibleIndex } from '@/domains/bible/split-index';

describe('magasin de surlignage', () => {
  beforeEach(() => {
    useHighlightStore.setState({ marks: {}, keys: [], details: {} });
  });

  it('relit l’ancien format (tableau) sans perdre un seul surlignage', () => {
    // v1 ne stockait qu'une liste de clés, sans couleur. La relire comme
    // « tout en accent » est la seule interprétation qui ne détruise rien.
    expect(parseStoredHighlights('["gen:1:1","gen:1:2"]')).toEqual({
      'gen:1:1': DEFAULT_HIGHLIGHT_COLOR,
      'gen:1:2': DEFAULT_HIGHLIGHT_COLOR,
    });
    expect(parseStoredHighlights(null)).toEqual({});
    expect(parseStoredHighlights('pas du json')).toEqual({});
  });

  it('relit le format versionné, migre les anciens identifiants et rabat une couleur inconnue sur la couleur par défaut', () => {
    expect(parseStoredHighlights('{"v":2,"marks":{"gen:1:1":"gold"}}')).toEqual({
      'gen:1:1': 'gold',
    });
    expect(parseStoredHighlights('{"v":2,"marks":{"gen:1:1":"lagoon","gen:1:2":"leaf"}}')).toEqual({
      'gen:1:1': 'teal',
      'gen:1:2': 'green',
    });
    expect(parseStoredHighlights('{"v":2,"marks":{"gen:1:1":"turquoise"}}')).toEqual({
      'gen:1:1': DEFAULT_HIGHLIGHT_COLOR,
    });
  });

  it('lit les métadonnées v3 et ne fabrique rien pour les formats antérieurs', () => {
    expect(parseStoredHighlightData('{"v":2,"marks":{"gen:1:1":"gold"}}').details).toEqual({});
    expect(
      parseStoredHighlightData(
        '{"v":3,"marks":{"gen:1:1":"gold"},"details":{"gen:1:1":{"createdAt":1700000000000,"translationId":"lsg"},"gen:1:2":{"createdAt":"yesterday","translationId":"bad id"}},"preferredColor":"blue"}',
      ),
    ).toEqual({
      marks: { 'gen:1:1': 'gold' },
      details: {
        'gen:1:1': { createdAt: 1700000000000, translationId: 'lsg' },
      },
      preferredColor: 'blue',
    });
  });

  it('horodate les nouveaux surlignages avec la traduction sélectionnée', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
    useHighlightStore.getState().mark(['gen:1:1'], 'green', 'lsg');

    expect(useHighlightStore.getState().details['gen:1:1']).toEqual({
      createdAt: 1700000000000,
      translationId: 'lsg',
    });
    useHighlightStore.getState().clear(['gen:1:1']);
    expect(useHighlightStore.getState().details['gen:1:1']).toBeUndefined();
    now.mockRestore();
  });

  it('applique une couleur à plusieurs versets d’un coup', () => {
    const { mark } = useHighlightStore.getState();
    mark(['gen:1:1', 'gen:1:2', 'gen:1:3'], 'green');
    const state = useHighlightStore.getState();
    expect(state.keys).toHaveLength(3);
    expect(state.marks['gen:1:2']).toBe('green');
    expect(state.colorOf('gen:1:3')).toBe('green');
  });

  it('la couleur par défaut est Gold, et l’ordre des 20 pastilles la met en tête', () => {
    expect(HIGHLIGHT_COLOR_IDS[0]).toBe('gold');
    expect(DEFAULT_HIGHLIGHT_COLOR).toBe('gold');
    useHighlightStore.getState().toggle('gen:1:9');
    expect(useHighlightStore.getState().marks['gen:1:9']).toBe('gold');
  });

  it('retire le surlignage de plusieurs versets', () => {
    useHighlightStore.getState().mark(['gen:1:1', 'gen:1:2'], 'blue');
    useHighlightStore.getState().clear(['gen:1:1', 'gen:1:2']);
    expect(useHighlightStore.getState().keys).toEqual([]);
  });
});

describe('référence d’une sélection multiple', () => {
  it('abrège une plage continue', () => {
    expect(formatSelectionReference('Genèse', 1, [3, 4, 5])).toBe('Genèse 1:3-5');
  });
  it('énumère les versets disjoints sans déborder', () => {
    expect(formatSelectionReference('Genèse', 1, [9, 3, 5])).toBe('Genèse 1:3.5.9');
  });
  it('garde la forme simple pour un seul verset', () => {
    expect(formatSelectionReference('Genèse', 1, [1])).toBe('Genèse 1:1');
  });
});

const index: SplitBibleIndex = {
  id: 'lsg',
  language: 'fr',
  name: 'Louis Segond (1910)',
  year: 1910,
  books: [
    {
      id: 'gen',
      name: { fr: 'Genèse' },
      testament: 'old',
      chapterCount: 1,
      chapterVerseCounts: [{ number: 3, verses: 4 }],
    },
  ],
};

const chapter: BibleChapterData = {
  number: 3,
  verses: [
    { number: 1, text: 'Premier verset' },
    { number: 2, text: 'Deuxième verset' },
    { number: 3, text: 'Troisième verset' },
    { number: 4, text: 'Quatrième verset' },
  ],
};

/** Le lecteur demande ses chapitres : ici, tout est déjà « lu ». */
async function getChapter(): Promise<BibleChapterData | null> {
  return chapter;
}

async function renderReader() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ContinuousBibleReader
          index={index}
          initialBookId="gen"
          initialChapter={3}
          translationId="lsg"
          getChapter={getChapter}
        />
      </MemoryRouter>,
    );
  });
  return { host, root };
}

describe('sélection multiple à l’écran', () => {
  it('quatre appuis sélectionnent quatre versets ; un second appui retire', async () => {
    useHighlightStore.setState({ marks: {}, keys: [], details: {} });
    const { host, root } = await renderReader();
    const verses = [...host.querySelectorAll<HTMLElement>('.manuscript-verse')];
    expect(verses).toHaveLength(4);

    for (const verse of verses) {
      await act(async () => verse.click());
    }
    expect(verses.every((v) => v.getAttribute('aria-pressed') === 'true')).toBe(true);
    // La barre reçoit la sélection entière, pas seulement le dernier appui.
    expect(host.querySelector('[data-testid="bar"]')?.textContent).toBe('1,2,3,4');

    // Second appui sur le deuxième : il sort de la sélection, les autres restent.
    await act(async () => verses[1].click());
    expect(verses[1].getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('[data-testid="bar"]')?.textContent).toBe('1,3,4');

    await act(async () => root.unmount());
    host.remove();
  });

  it('le chapitre reste dans l’en-tête, sans lettrine dans le texte', async () => {
    const { host, root } = await renderReader();
    const numeral = host.querySelector('.chapter-number');
    expect(numeral?.textContent).toBe('3');
    // Les numéros de versets restent des exposants dans le flux.
    expect(host.querySelectorAll('.verse-flow-number')).toHaveLength(4);
    expect(host.querySelector('.chapter-numeral')).toBeNull();
    await act(async () => root.unmount());
    host.remove();
  });
});

describe('contrat visuel — ce que le CSS doit garantir', () => {
  /** Corps d'une règle, avec repli sur une recherche par sélecteur exact. */
  const rule = (selector: string): string => {
    const start = css.indexOf(selector);
    expect(start, `sélecteur absent : ${selector}`).toBeGreaterThan(-1);
    const open = css.indexOf('{', start);
    return css.slice(open + 1, css.indexOf('}', open));
  };

  it('la sélection est un trait pointillé, sans fond', () => {
    const body = rule('.manuscript-verse.is-selected {');
    expect(body).toContain('dotted');
    expect(body).toContain('underline');
    // Le défaut d'origine : un fond qui masquait le surlignage.
    expect(body).not.toMatch(/background(-color)?\s*:/);
  });

  it('le surlignage suit le lavis transparent via data-hl, couvre l’interstice entre lignes et jamais une constante opaque', () => {
    const body = rule('.manuscript-verse[data-hl] .verse-highlight-text {');
    expect(body).toContain('var(--hl-wash');
    expect(body).toContain('var(--hl)');
    expect(body).not.toMatch(/--color-primary|#e6067a/);
    expect(body).not.toContain('linear-gradient');
    expect(body).toContain('box-decoration-break: clone');
    expect(body).toContain('var(--reading-line-height');
    expect(body).not.toContain('padding-block: 0.08em');
    expect(body).toContain('border-radius: 0');
  });

  it('relie sans vide deux versets consécutifs surlignés de la même couleur', async () => {
    useHighlightStore.setState({
      marks: { 'gen:3:1': 'yellow', 'gen:3:2': 'yellow', 'gen:3:4': 'cyan' },
      keys: ['gen:3:1', 'gen:3:2', 'gen:3:4'],
      details: {},
    });
    const { host, root } = await renderReader();
    const verses = [...host.querySelectorAll<HTMLElement>('.manuscript-verse')];
    expect(verses[0].getAttribute('data-hl-continues')).toBe('true');
    expect(verses[1].getAttribute('data-hl-continued')).toBe('true');
    expect(verses[1].querySelector('.verse-highlight-bridge')).not.toBeNull();
    expect(verses[1].classList.contains('ms-1')).toBe(false);
    expect(verses[3].getAttribute('data-hl-continued')).toBeNull();
    await act(async () => root.unmount());
    host.remove();
  });

  it('les trente-quatre couleurs de surlignage pastel lumineuses sont déclarées avec leurs lavis clairs et sombres', () => {
    expect(HIGHLIGHT_COLOR_IDS).toHaveLength(34);
    for (const id of HIGHLIGHT_COLOR_IDS) {
      expect(css, `pastille manquante : ${id}`).toContain(
        `[data-hl='${id}'] { --hl: var(--hl-${id}); --hl-wash: var(--hl-wash-${id});`,
      );
    }
    const swatches = rule('.verse-bar-swatches {');
    expect(swatches).toContain('overflow-x: auto');
    expect(swatches).toContain('flex-wrap: nowrap');
    expect(swatches).toContain('overscroll-behavior: contain');
  });

  it('le numéro de verset est un repère discret, pas un accent concurrent', () => {
    const body = rule('.verse-flow-number {');
    const size = Number(body.match(/font-size:\s*([\d.]+)em/)?.[1]);
    // Repère de lecture : lisible, mais soumis au texte et au surlignage.
    expect(size).toBeGreaterThanOrEqual(0.6);
    expect(size).toBeLessThanOrEqual(0.68);
    expect(body).toContain('color: var(--color-text-secondary');
  });

  it('la barre d’actions flottante tient dans une capsule unique à rail horizontal masqué aux bords', () => {
    const bar = rule('.verse-bar {');
    expect(bar).toContain('border-radius: 999px');
    expect(bar).toContain('backdrop-filter: blur(var(--glass-blur, 20px))');
    expect(bar).toContain('max-width: 100%');
    const rail = rule('.verse-bar-rail {');
    expect(rail).toContain('overflow-x: auto');
    expect(rail).toContain('mask-image: linear-gradient');
    const btn = rule('.verse-action-btn {');
    expect(btn).toContain('width: 40px');
    expect(btn).toContain('border-radius: 999px');
  });
});
