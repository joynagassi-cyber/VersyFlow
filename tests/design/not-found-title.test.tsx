import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotFound from '../../app/+not-found';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key),
  }),
}));

afterEach(() => {
  cleanup();
  document.title = 'VersyFlow — Mémorisation de versets bibliques';
});

describe('page 404', () => {
  it('porte un titre de document explicite et une reprise', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: "Cette page n'existe pas" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Retour a l'accueil" })).toHaveAttribute(
      'href',
      '/tabs/home',
    );
    expect(document.title).toBe("Cette page n'existe pas — VersyFlow");
  });
});
