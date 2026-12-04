import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MemorizationRecord } from '@/domains/memorization/entities';

const locale = vi.hoisted(() => ({ language: 'fr' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { resolvedLanguage: locale.language } }),
}));
vi.mock('@/hooks/useActiveProfile', () => ({ useActiveProfile: () => ({ activeProfile: null }) }));
vi.mock('@/services/memorization-service-factory', () => ({ getMemorizationService: vi.fn() }));

import { HeatWordsPanel } from '@/components/memorization/HeatWordsPanel';

afterEach(cleanup);

describe('heat words copy', () => {
  it.each([
    ['fr', 'Mots à risque', 'Tous les mots affichés ont été masqués par vous.', 'masquage automatique'],
    ['en', 'At-risk words', 'You have hidden all the words in this list.', 'automatic masking'],
  ])('%s explains hidden words and limits the priority claim to automatic masking', (language, title, hidden, automatic) => {
    locale.language = language;
    const record = {
      id: 'record', fragileWordsAck: [1],
      wordPerformance: [{ wordIndex: 1, word: 'test', failedRecalls: 1, correctRecalls: 0, totalAttempts: 1 }],
    } as MemorizationRecord;
    render(<HeatWordsPanel record={record} />);
    fireEvent.click(screen.getByRole('button', { name: title }));
    expect(screen.getByText(hidden)).toBeTruthy();
    expect(screen.getByText(new RegExp(automatic))).toBeTruthy();
  });
});
