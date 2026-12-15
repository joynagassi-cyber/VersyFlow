import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { overview, navigate, retry } = vi.hoisted(() => ({
  overview: vi.fn(),
  navigate: vi.fn(),
  retry: vi.fn(),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: unknown) =>
      typeof options === 'object' ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));
vi.mock('@/hooks/useHomeOverview', () => ({ useHomeOverview: overview }));
import HomeScreen from '../../app/(tabs)/index';
import { WeekCalendar } from '@/components/home/WeekCalendar';
const record = {
  id: 'v1',
  bookId: 'gen',
  chapterNumber: 3,
  verseNumber: 17,
  translationId: 'lsg',
  bibleVerseReference: 'Genèse 3:17',
  bibleVerseText: 'Texte exact',
  createdAt: 1,
};
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  overview.mockReturnValue({
    status: 'ready',
    records: [record],
    due: [],
    logs: [],
    activeProfile: { displayName: 'Marie' },
    retry,
  });
});
describe('nouvel accueil — maquette sans données fictives', () => {
  it('ouvre le bon atelier et donne accès à l’ancien accueil déplacé', () => {
    render(<HomeScreen />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'homeDesign.practicePassage' }));
    expect(navigate).toHaveBeenCalledWith(
      '/memorization/workspace?bookId=gen&chapter=3&verse=17&translationId=lsg',
    );
    fireEvent.click(screen.getByRole('button', { name: 'shell.memorization' }));
    expect(navigate).toHaveBeenCalledWith('/tabs/memorization');
  });
  it('offre un vrai état de premier usage et une entrée dans la Bible', () => {
    overview.mockReturnValue({
      status: 'ready',
      records: [],
      due: [],
      logs: [],
      retry,
    });
    render(<HomeScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'editorial.choosePassage' }));
    expect(navigate).toHaveBeenCalledWith('/bible/explorer');
    expect(screen.getByText('homeDesign.upToDate')).toBeTruthy();
  });
  it('ne montre ni chiffres ni message vide durant le chargement', () => {
    overview.mockReturnValue({
      status: 'loading',
      records: [],
      due: [],
      logs: [],
      retry,
    });
    const { container } = render(<HomeScreen />);
    const status = screen.getByRole('status');
    const busy = container.querySelector('[aria-busy="true"]');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.hasAttribute('aria-busy')).toBe(false);
    expect(status.parentElement).toBe(busy?.parentElement);
    expect(screen.queryByText('homeDesign.upToDate')).toBeNull();
  });
  it('ne confond pas un échec de stockage avec un calendrier vide', () => {
    overview.mockReturnValue({
      status: 'error',
      records: [],
      due: [],
      logs: [],
      retry,
    });
    render(<HomeScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.queryByRole('list')).toBeNull();
  });
  it('priorise une révision due même si un autre passage est plus récent', () => {
    overview.mockReturnValue({
      status: 'ready',
      records: [record],
      due: [{ ...record, verseNumber: 15, bibleVerseText: 'Due verse' }],
      logs: [],
      retry,
    });
    render(<HomeScreen />);
    expect(screen.getByText('Due verse')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'homeDesign.practicePassage' }));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('verse=15&'));
  });
  it('calendrier : semaine du lundi au dimanche, décompte par membre sans fausse révision', () => {
    const now = new Date(2026, 10, 25, 12);
    const at = now.getTime();
    render(
      <WeekCalendar
        family
        now={now}
        events={[
          { at, actor: 'Marie' },
          { at, actor: 'Marie' },
          { at, actor: 'Jean' },
        ]}
      />,
    );
    const days = screen.getAllByRole('listitem');
    expect(days).toHaveLength(7);
    const today = days.find((day) => day.getAttribute('aria-current') === 'date')!;
    expect(today.getAttribute('aria-label')).toContain('"count":2');
    expect(days[0].textContent).toContain('23');
    expect(days[6].textContent).toContain('29');
  });
});
