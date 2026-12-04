import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const locale = vi.hoisted(() => ({ language: 'fr' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: locale.language },
  }),
}));

import { ModeSwitcher } from '@/components/memorization/ModeSwitcher';

afterEach(cleanup);

describe('reference mode label', () => {
  it('keeps navigation space while hiding it for the mobile keyboard', () => {
    locale.language = 'fr';
    const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
    render(<><ModeSwitcher active="reference" onChange={vi.fn()} /><textarea aria-label="Saisie" /></>);
    const nav = screen.getByRole('navigation');
    fireEvent.focusIn(screen.getByRole('textbox'));
    expect(nav).toHaveAttribute('data-keyboard-open', 'true');
    expect(nav).toHaveClass('max-md:invisible');
    expect(nav).not.toHaveClass('max-md:hidden');
    fireEvent.focusOut(screen.getByRole('textbox'));
    expect(nav).toHaveAttribute('data-keyboard-open', 'false');
    width.mockRestore();
  });

  it.each([
    ['fr', 'Référence'],
    ['en', 'Reference'],
    ['es', 'Reference'],
  ])('renders the %s UI copy instead of an untranslated key', (language, label) => {
    locale.language = language;
    const onChange = vi.fn();
    render(<ModeSwitcher active="reveal" onChange={onChange} />);
    const button = screen.getByRole('button', { name: label });
    expect(button).toHaveAttribute('aria-keyshortcuts', '4');
    fireEvent.click(button);
    expect(onChange).toHaveBeenCalledWith('reference');
    expect(screen.queryByText('journey.mode_reference')).toBeNull();
  });
});
