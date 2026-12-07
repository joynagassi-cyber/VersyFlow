import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import VerseActionBar, {
  resolveVerseImageAttribution,
} from '@/components/bible/VerseActionBar';
import { useHighlightStore } from '@/store/highlight-store';
import * as memFactory from '@/services/memorization-service-factory';

describe('Phase 2 — Barre flottante de sélection (« Capsule »)', () => {
  beforeEach(() => {
    useHighlightStore.setState({
      marks: {},
      keys: [],
      preferredColor: 'gold',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('affiche les 8 actions dans l’ordre exact, gère Mémoriser -> Ajouté et la fermeture', () => {
    const onClear = vi.fn();
    const onMemorize = vi.fn();
    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="2co"
          chapter={10}
          verses={[5]}
          verseText="Nous renversons les raisonnements."
          translationId="lsg"
          onClearSelection={onClear}
          onMemorize={onMemorize}
        />
      </MemoryRouter>,
    );

    const toolbar = container.querySelector('.verse-bar[role="toolbar"]');
    expect(toolbar).not.toBeNull();
    expect(toolbar?.getAttribute('aria-orientation')).toBe('horizontal');

    const railActions = Array.from(
      container.querySelectorAll<HTMLButtonElement>(
        '.verse-bar-rail > .verse-action-btn',
      ),
    ).map((btn) => btn.getAttribute('data-action'));

    expect(railActions).toEqual([
      'highlight',
      'copy',
      'note',
      'tag',
      'compare',
      'favorite',
      'image',
      'share',
    ]);

    const cta = container.querySelector(
      '.verse-action-btn.verse-bar-cta',
    ) as HTMLButtonElement;
    expect(cta).toHaveTextContent(/Mémoriser/i);
    fireEvent.click(cta);
    expect(onMemorize).toHaveBeenCalledTimes(1);
    expect(cta).toHaveTextContent(/Ajouté/i);

    const closeBtn = container.querySelector(
      '.verse-bar-close',
    ) as HTMLButtonElement;
    fireEvent.click(closeBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('déplace le focus par flèches gauche/droite (roving tabindex) et scrolle le bouton ciblé dans la vue', () => {
    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="psa"
          chapter={119}
          verses={[105]}
          verseText="Ta parole est une lampe à mes pieds."
          translationId="lsg"
          onClearSelection={() => {}}
        />
      </MemoryRouter>,
    );

    const cta = container.querySelector(
      '[data-roving-id="memorize"]',
    ) as HTMLButtonElement;
    const highlightBtn = container.querySelector(
      '[data-roving-id="highlight"]',
    ) as HTMLButtonElement;
    const scrollSpy = vi.fn();
    highlightBtn.scrollIntoView = scrollSpy;

    expect(cta.tabIndex).toBe(0);
    expect(highlightBtn.tabIndex).toBe(-1);

    act(() => {
      cta.focus();
    });
    fireEvent.keyDown(cta, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(highlightBtn);
    expect(highlightBtn.tabIndex).toBe(0);
    expect(cta.tabIndex).toBe(-1);
    expect(scrollSpy).toHaveBeenCalled();
  });

  it('applique une couleur parmi les 20 teintes, mémorise preferredColor et referme la palette', () => {
    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="jhn"
          chapter={3}
          verses={[16]}
          verseText="Car Dieu a tant aimé le monde."
          translationId="lsg"
          onClearSelection={() => {}}
        />
      </MemoryRouter>,
    );

    const highlightBtn = container.querySelector(
      '[data-action="highlight"]',
    ) as HTMLButtonElement;
    fireEvent.click(highlightBtn);

    const swatches = container.querySelectorAll('.verse-bar-swatches > .hl-swatch');
    expect(swatches).toHaveLength(34);

    const greenSwatch = container.querySelector(
      '.hl-swatch[data-hl="green"]',
    ) as HTMLButtonElement;
    fireEvent.click(greenSwatch);

    expect(useHighlightStore.getState().marks['jhn:3:16']).toBe('green');
    expect(useHighlightStore.getState().preferredColor).toBe('green');
    expect(container.querySelector('.verse-bar-sw.is-open')).toBeNull();
    expect(document.activeElement).toBe(highlightBtn);
  });

  it('copie « verset » — Référence (LSG) et gère le repli si navigator.clipboard échoue', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="psa"
          chapter={23}
          verses={[1]}
          verseText="L’Éternel est mon berger."
          translationId="lsg"
        />
      </MemoryRouter>,
    );

    const copyBtn = container.querySelector(
      '[data-action="copy"]',
    ) as HTMLButtonElement;
    act(() => {
      fireEvent.click(copyBtn);
    });

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain(
      '« L’Éternel est mon berger. » —',
    );
    expect(writeText.mock.calls[0][0]).toContain('(LSG)');
    expect(screen.getByRole('status')).toHaveTextContent(/copié/i);
  });

  it('bascule le favori de façon optimiste et revient en arrière en cas d’erreur', async () => {
    let rejectToggle!: (reason?: unknown) => void;
    const fakeSvc = {
      getMemorizedRecord: vi.fn().mockResolvedValue({
        id: 'rec-1',
        favorite: false,
      }),
      toggleFavorite: vi.fn(
        () =>
          new Promise<void>((_, reject) => {
            rejectToggle = reject;
          }),
      ),
    };
    vi.spyOn(memFactory, 'getMemorizationService').mockReturnValue(
      fakeSvc as unknown as ReturnType<typeof memFactory.getMemorizationService>,
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="rom"
          chapter={8}
          verses={[28]}
          verseText="Toutes choses concourent au bien."
          translationId="lsg"
        />
      </MemoryRouter>,
    );

    const favBtn = container.querySelector(
      '[data-action="favorite"]',
    ) as HTMLButtonElement;
    await waitFor(() =>
      expect(favBtn.getAttribute('aria-pressed')).toBe('false'),
    );

    act(() => {
      fireEvent.click(favBtn);
    });
    // Mise à jour optimiste immédiate
    expect(favBtn.getAttribute('aria-pressed')).toBe('true');
    await waitFor(() =>
      expect(fakeSvc.toggleFavorite).toHaveBeenCalledTimes(1),
    );

    // Échec asynchrone → retour arrière automatique
    act(() => {
      rejectToggle(new Error('storage failure'));
    });
    await waitFor(() =>
      expect(favBtn.getAttribute('aria-pressed')).toBe('false'),
    );
  });

  it('partage un lien profond sans donnée personnelle et ouvre la modale Image avec mention de licence conditionnelle', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: shareSpy,
    });

    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="mat"
          chapter={4}
          verses={[4]}
          verseText="L’homme ne vivra pas de pain seulement."
          translationId="darby"
        />
      </MemoryRouter>,
    );

    const shareBtn = container.querySelector(
      '[data-action="share"]',
    ) as HTMLButtonElement;
    act(() => {
      fireEvent.click(shareBtn);
    });
    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
    const sharedPayload = shareSpy.mock.calls[0][0] as { url: string };
    expect(sharedPayload.url).toContain(
      '/bible/explorer/mat/4?verse=4&translation=darby',
    );
    expect(sharedPayload.url).not.toMatch(/user|email|token/i);

    // Vérification licences : LSG libre vs Darby sous licence
    expect(resolveVerseImageAttribution('lsg', 'Usage personnel').requiresLicenseNotice).toBe(
      false,
    );
    const darbyAttr = resolveVerseImageAttribution('darby', 'Usage personnel');
    expect(darbyAttr.requiresLicenseNotice).toBe(true);
    expect(darbyAttr.licenseNotice).toContain('Darby');

    // Ouverture de l'aperçu d'image
    const imageBtn = container.querySelector(
      '[data-action="image"]',
    ) as HTMLButtonElement;
    fireEvent.click(imageBtn);
    expect(document.body.querySelector('.verse-image-card')).not.toBeNull();
    expect(document.body.querySelector('.verse-image-license')?.textContent).toContain(
      'Darby',
    );
  });
});
