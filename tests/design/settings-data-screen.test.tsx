import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { navigate, clear, highlightedState, collectionsState } = vi.hoisted(() => ({
  navigate: vi.fn(),
  clear: vi.fn(),
  highlightedState: {
    verses: [
      {
        key: 'joh:3:16',
        storageKey: 'jhn:3:16',
        color: 'gold',
        bookId: 'joh',
        chapter: 3,
        verse: 16,
        text: 'Car Dieu a tant aimé le monde.',
        translationId: 'lsg',
        createdAt: 1700000000000,
      },
    ],
    loading: false,
    total: 1,
    hasMore: false,
    showMore: vi.fn(),
  },
  collectionsState: {
    collections: [] as Array<{
      id: string;
      name: string;
      verses: string[];
      description: string;
      verseCount: number;
      lastUpdated: string;
      color: string;
      icon: 'book';
    }>,
    status: 'ready',
    refresh: vi.fn(),
  },
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/dev/DemoModePanel', () => ({ DemoModePanel: () => <div /> }));
vi.mock('@/hooks/useHighlightedVerses', () => ({
  useHighlightedVerses: () => highlightedState,
}));
vi.mock('@/hooks/useLocalCollections', () => ({
  useLocalCollections: () => collectionsState,
}));
vi.mock('@/hooks/useSemanticViews', () => ({
  useMyConcepts: () => ({ entries: [], loading: false, error: null, refresh: vi.fn() }),
}));
vi.mock('@/store/highlight-store', () => ({
  HIGHLIGHT_THEMES: [{ id: 'gold', labelKey: 'bible.highlightColors.gold' }],
  useHighlightStore: (selector: (state: { clear: typeof clear }) => unknown) => selector({ clear }),
}));

import SettingsDataScreen from '../../app/settings/data';

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  highlightedState.verses = [
    {
      key: 'joh:3:16',
      storageKey: 'jhn:3:16',
      color: 'gold',
      bookId: 'joh',
      chapter: 3,
      verse: 16,
      text: 'Car Dieu a tant aimé le monde.',
      translationId: 'lsg',
      createdAt: 1700000000000,
    },
  ];
  highlightedState.loading = false;
  highlightedState.total = 1;
  highlightedState.hasMore = false;
  collectionsState.collections = [];
  collectionsState.status = 'ready';
});

describe('SettingsDataScreen', () => {
  it('retire un surlignage depuis sa citation', () => {
    render(<SettingsDataScreen />);

    fireEvent.click(screen.getByRole('button', { name: /common\.remove/ }));

    expect(clear).toHaveBeenCalledWith(['jhn:3:16']);
  });

  it('liste les collections et ouvre la collection sélectionnée', () => {
    collectionsState.collections = [
      {
        id: 'c-prayer',
        name: 'Prière',
        verses: ['Jean 3:16'],
        description: '',
        verseCount: 1,
        lastUpdated: '',
        color: 'var(--color-primary)',
        icon: 'book',
      },
    ];
    render(<SettingsDataScreen />);

    fireEvent.click(screen.getByRole('button', { name: /Prière/ }));

    expect(navigate).toHaveBeenCalledWith('/collections?collection=c-prayer');
  });

  it('propose d’afficher le lot suivant sans masquer le total', () => {
    highlightedState.total = 61;
    highlightedState.hasMore = true;
    highlightedState.showMore = vi.fn();
    render(<SettingsDataScreen />);

    fireEvent.click(screen.getByRole('button', { name: /settingsPolish\.more/ }));

    expect(highlightedState.showMore).toHaveBeenCalledTimes(1);
  });
});
