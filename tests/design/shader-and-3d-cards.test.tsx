import { cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WelcomeScreen from '../../app/onboarding/welcome';
import MemorizationStartScreen from '../../app/memorization/start';
import { RecallFlipCard } from '@/components/memorization/RecallFlipCard';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeMask } from '@/components/memorization/ModeMask';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { ShaderCard, Tilt3DCard } from '@/components/ui/shader-card';
import { useAuthStore } from '@/store/auth-store';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === 'string' ? fallback : key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

vi.mock('@/components/layout/FullScreenPage', () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  FullScreenPage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

const mockGetChapter = vi.fn().mockResolvedValue({ verses: [] });
const mockReload = vi.fn();

vi.mock('@/hooks/useBibleData', () => ({
  useBibleData: () => ({
    status: 'ready',
    getChapter: mockGetChapter,
    reload: mockReload,
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkFiles(full, acc);
    else if (/\.(ts|tsx)$/.test(entry)) acc.push(full);
  }
  return acc;
}

describe('ShaderCard & Tilt3DCard — contrat React Bits Pro et périmètre strict', () => {
  it('configure les registres React Bits Pro et REACTBITS_LICENSE_KEY dans components.json', () => {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), 'components.json'), 'utf8'),
    ) as {
      registries?: Record<
        string,
        { url?: string; headers?: Record<string, string> }
      >;
    };
    expect(raw.registries?.['@reactbits-starter']?.url).toBe(
      'https://pro.reactbits.dev/r/starter/{name}.json',
    );
    expect(raw.registries?.['@reactbits-starter']?.headers?.Authorization).toBe(
      'Bearer ${REACTBITS_LICENSE_KEY}',
    );
    expect(raw.registries?.['@reactbits-pro']?.headers?.Authorization).toBe(
      'Bearer ${REACTBITS_LICENSE_KEY}',
    );
  });

  it('ne monte plus de ShaderCard sur l’accueil : la séquence animée le remplace', () => {
    useAuthStore.setState({ isAuthenticated: false, user: null });
    const { container } = render(
      <MemoryRouter>
        <WelcomeScreen />
      </MemoryRouter>,
    );

    expect(
      container.querySelectorAll('[data-3d-card="true"][data-shader-enabled="true"]'),
    ).toHaveLength(0);
    expect(container.querySelectorAll('[data-shader-flame="true"]')).toHaveLength(0);

    // Vérification statique : plus aucun écran n'active ShaderCard.
    const root = process.cwd();
    const allUiFiles = [
      ...walkFiles(join(root, 'app')),
      ...walkFiles(join(root, 'src/components')),
    ];
    const shaderImporters = allUiFiles
      .map((f) => ({
        rel: relative(root, f).split('\\').join('/'),
        content: readFileSync(f, 'utf8'),
      }))
      .filter(
        ({ rel, content }) =>
          rel !== 'src/components/ui/shader-card.tsx' &&
          /<ShaderCard\b/.test(content),
      )
      .map(({ rel }) => rel);

    expect(shaderImporters).toEqual([]);
  });

  it('supprime tout effet 3D sur Révéler, Masquer, Écrire, Cartes et la file de révision, et ne garde le 3D pur que sur la carte de session de révision', () => {
    const { container: startContainer } = render(
      <MemoryRouter>
        <MemorizationStartScreen />
      </MemoryRouter>,
    );
    expect(
      startContainer.querySelectorAll('[data-shader-flame="true"]'),
    ).toHaveLength(0);

    const { container: flipContainer } = render(
      <RecallFlipCard
        flipped={false}
        reference="Psaume 23:1"
        text="L’Éternel est mon berger."
        answerId="ans"
      />,
    );
    expect(flipContainer.querySelector('[data-3d-card="true"]')).toBeNull();
    expect(flipContainer.querySelector('[data-shader-flame="true"]')).toBeNull();

    const { container: revealContainer } = render(
      <ModeReveal
        text="L’Éternel est mon berger."
        referenceLabel="Psaume 23:1"
      />,
    );
    expect(revealContainer.querySelector('[data-3d-card="true"]')).toBeNull();
    expect(revealContainer.querySelector('[data-shader-flame="true"]')).toBeNull();

    const { container: maskContainer } = render(
      <ModeMask
        text="L’Éternel est mon berger."
        referenceLabel="Psaume 23:1"
      />,
    );
    expect(maskContainer.querySelector('[data-3d-card="true"]')).toBeNull();
    expect(maskContainer.querySelector('[data-shader-flame="true"]')).toBeNull();

    const { container: writeContainer } = render(
      <ModeWrite
        text="L’Éternel est mon berger."
        referenceLabel="Psaume 23:1"
        onRate={vi.fn()}
      />,
    );
    expect(writeContainer.querySelector('[data-3d-card="true"]')).toBeNull();
    expect(writeContainer.querySelector('[data-shader-flame="true"]')).toBeNull();

    // Sur la page de file de révision (queue.tsx), aucun effet 3D ni glow.
    // Dans "Commencer la révision" (session.tsx), seule la carte de révision elle-même a l'effet 3D pur (zéro glow curseur).
    const reviewQueueSrc = readFileSync(
      join(process.cwd(), 'app/review/queue.tsx'),
      'utf8',
    );
    const reviewSessionSrc = readFileSync(
      join(process.cwd(), 'app/review/session.tsx'),
      'utf8',
    );
    expect(reviewQueueSrc).not.toContain('Tilt3DCard');
    expect(reviewQueueSrc).not.toContain('ShaderCard');
    expect(reviewSessionSrc.match(/<Tilt3DCard\b/g)).toHaveLength(1);
    expect(reviewSessionSrc).not.toContain('<ShaderCard');
    expect(flipContainer.querySelector('.vf-3d-card-glare')).toBeNull();
  });

  it('anime l’inclinaison 3D au survol pointeur et stabilise la carte lors de la saisie clavier', () => {
    const rafQueue: FrameRequestCallback[] = [];
    let nextId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return nextId++;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { container } = render(
      <Tilt3DCard tiltStrength={8} parallax={1}>
        <input aria-label="test-input" type="text" />
      </Tilt3DCard>,
    );

    const card = container.querySelector('[data-3d-card="true"]') as HTMLElement;
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 100,
      width: 200,
      height: 100,
      toJSON: () => ({}),
    });

    fireEvent(
      card,
      Object.assign(new Event('pointermove', { bubbles: true }), {
        clientX: 180,
        clientY: 20,
      }),
    );
    for (let i = 0; i < 100 && rafQueue.length > 0; i++) {
      const next = rafQueue.shift();
      next?.(16);
    }

    expect(card.style.getPropertyValue('--vf-ry')).not.toBe('0.00deg');
    expect(card.style.getPropertyValue('--vf-rx')).not.toBe('0.00deg');

    // Focus dans un champ éditable : la carte revient à plat pour une saisie stable
    const input = container.querySelector('input') as HTMLInputElement;
    input.focus();
    fireEvent.focus(input);
    for (let i = 0; i < 100 && rafQueue.length > 0; i++) {
      const next = rafQueue.shift();
      next?.(32);
    }
    expect(card.style.getPropertyValue('--vf-ry')).toBe('0.00deg');
    expect(card.style.getPropertyValue('--vf-rx')).toBe('0.00deg');

    // ShaderCard supporte également le handle impératif replay()
    const refObj = { current: null as { replay: () => void } | null };
    render(
      <ShaderCard ref={refObj} blur={4}>
        <span> Demo </span>
      </ShaderCard>,
    );
    expect(typeof refObj.current?.replay).toBe('function');
    refObj.current?.replay();
  });
});
