import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WelcomeStory } from '@/components/onboarding/WelcomeStory';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key),
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('récit d’accueil — la démonstration va jusqu’au cinquième mode', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('affiche « Écrire » après l’enchaînement automatique', () => {
    const { container } = render(
      <MemoryRouter>
        <WelcomeStory />
      </MemoryRouter>,
    );
    // Scène 3 à 17,6 s ; le cinquième mode 15 s plus tard.
    act(() => vi.advanceTimersByTime(17_600));
    act(() => vi.advanceTimersByTime(15_000));

    const write = screen.getByRole('button', { name: 'Écrire' });
    expect(write).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('.wfs')).toHaveAttribute('data-scene', '3');
  });

  it('garde la scène ouverte quand la personne choisit un mode', () => {
    render(
      <MemoryRouter>
        <WelcomeStory />
      </MemoryRouter>,
    );
    act(() => vi.advanceTimersByTime(17_600));
    act(() => screen.getByRole('button', { name: 'Cartes' }).click());

    act(() => vi.advanceTimersByTime(30_000));

    const cards = screen.getByRole('button', { name: 'Cartes' });
    expect(cards).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Écrire' })).not.toBeNull();
  });

  it('met le récit en pause et le reprend au même endroit', () => {
    const { container } = render(
      <MemoryRouter>
        <WelcomeStory />
      </MemoryRouter>,
    );
    act(() => vi.advanceTimersByTime(1_000));
    const pause = screen.getByRole('button', { name: 'Mettre en pause' });
    act(() => pause.click());
    expect(pause).toHaveAttribute('aria-pressed', 'true');
    const caption = container.querySelector('.wfs-cap')?.textContent;

    act(() => vi.advanceTimersByTime(10_000));
    expect(container.querySelector('.wfs')).toHaveAttribute('data-scene', '0');
    expect(container.querySelector('.wfs-cap')?.textContent).toBe(caption);

    act(() => screen.getByRole('button', { name: 'Reprendre' }).click());
    act(() => vi.advanceTimersByTime(4_200));
    expect(container.querySelector('.wfs')).toHaveAttribute('data-scene', '1');
  });
});
