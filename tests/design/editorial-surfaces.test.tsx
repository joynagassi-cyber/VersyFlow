import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Card } from '@/components/ui/card';
import FullScreenPage from '@/components/layout/FullScreenPage';
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));
afterEach(cleanup);
describe('surfaces éditoriales partagées', () => {
  it('le composant Card n’impose plus de verre ni de grosse ombre', () => {
    const { container } = render(<Card>Contenu</Card>);
    expect(container.firstElementChild?.className).toContain('rounded-sm');
    expect(container.firstElementChild?.className).toContain('shadow-none');
    expect(container.firstElementChild?.className).not.toContain('glass');
  });
  it('la coquille borne la hauteur à la fenêtre et laisse le contenu rétrécir pour défiler', () => {
    const { container } = render(<FullScreenPage title="Genèse">Chapitre 50</FullScreenPage>);
    expect(container.querySelector('.ion-page')?.className).toContain('!h-dvh');
    expect(container.querySelector('.ion-page')?.className).toContain('!flex-col');
    expect(container.querySelector('.app-canvas')?.className).toContain(
      'min-h-0 flex-1 overflow-y-auto',
    );
    expect(container.querySelector('.app-canvas')?.className).not.toContain('h-full');
  });
  it('les surfaces historiques et les en-têtes partagent le nouveau matériau sans capsule', () => {
    const css = readFileSync('src/styles/globals.css', 'utf8');
    expect(css).toContain('.g1 { @apply rounded-none; background: transparent; }');
    expect(css).toContain('.g2 { @apply rounded-sm; }');
    expect(css).toMatch(/\.full-screen-header \{[^}]*rounded-none[^}]*shadow-none/);
    expect(css).toMatch(/\.g1,\.g2,\.g3 \{[^}]*box-shadow: none/);
  });
});
