import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '@/i18n/i18next-init';
import { formatLegacyInterpolation } from '@/i18n/legacy-interpolation';
import { BottomTabs } from '@/components/navigation/BottomTabs';
import { useUiStore } from '@/store/ui-store';
import { DEFAULT_MOBILE_PATHS } from '@/domains/navigation/catalog';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { TranslationMenu } from '@/components/memorization/TranslationMenu';
import VerseActionBar from '@/components/bible/VerseActionBar';
import {
  filterUnsplashBackgrounds,
  parseDirectUnsplashUrl,
} from '@/components/bible/verse-image-backgrounds';

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const css = read('src/styles/globals.css');

const initialUiState = useUiStore.getState();

afterEach(() => {
  cleanup();
  useUiStore.setState(initialUiState);
});

describe('Correctifs revue utilisateur — 6 points UI/UX & fonctionnels', () => {
  it('1. Marges internes généreuses sur les cartes de versets et la section À reprendre', () => {
    const home = read('app/(tabs)/index.tsx');
    expect(home).toContain('px-5 py-4');
    expect(css).toMatch(
      /section\[aria-labelledby='home-recent'\] li > button\s*\{\s*padding-inline:\s*18px/,
    );
    expect(css).toMatch(/\.mem4-card\s*\{\s*padding:\s*26px 28px 22px/);
    expect(css).toMatch(
      /\.verse-image-dialog \.verse-image-card\s*\{[\s\S]*?padding:\s*32px 34px/,
    );
  });

  it('2. Aucun placeholder brut {days} ou {plural} dans les rappels de révision', () => {
    const reviewSession = read('app/review/session.tsx');
    expect(reviewSession).not.toContain("t('session.nextReview'");
    expect(reviewSession).toContain("t('practice.nextReviewLabel'");

    expect(
      formatLegacyInterpolation(
        'Prochain rappel: dans {days} jour{plural}',
        { days: 2 },
        'fr',
      ),
    ).toBe('Prochain rappel: dans 2 jours');
    expect(
      formatLegacyInterpolation(
        'Prochain rappel: dans {days} jour{plural}',
        { days: 1 },
        'fr',
      ),
    ).toBe('Prochain rappel: dans 1 jour');
  });

  it('3. Panneau Plus compact (7+ icônes sur grille 4 colonnes) et zéro glow sur la barre basse', () => {
    // Suppression de tout halo/glow autour de la pastille active et du panneau
    expect(css).toMatch(
      /\.tab-item\[aria-current='page'\] \.tab-pill\s*\{[^}]*box-shadow:\s*none/,
    );
    expect(css).toMatch(/\.nav-more-panel\s*\{[^}]*box-shadow:\s*none/);
    expect(css).toMatch(
      /\.nav-more-grid\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/,
    );

    // 5 onglets en barre basse + 6 destinations additionnelles + Réglages = 7 icônes dans Plus
    useUiStore.setState({
      mobilePaths: [
        ...DEFAULT_MOBILE_PATHS,
        '/search',
        '/collections',
        '/notes',
        '/review/calendar',
        '/achievements',
        '/analytics/dashboard',
      ],
    });

    render(
      <MemoryRouter initialEntries={['/tabs/home']}>
        <BottomTabs />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Plus|More/i }));
    const panel = document.body.querySelector('.nav-more-panel');
    expect(panel).not.toBeNull();
    const gridButtons = panel!.querySelectorAll('.nav-more-grid button');
    expect(gridButtons.length).toBe(7);
  });

  it('4. Studio Image de verset : sélection Unsplash, lien direct et import personnel', async () => {
    expect(filterUnsplashBackgrounds('lac').length).toBeGreaterThan(0);
    const parsedUrl = parseDirectUnsplashUrl(
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
    );
    expect(parsedUrl).not.toBeNull();
    expect(parsedUrl?.customUrl).toContain('images.unsplash.com');

    const { container } = render(
      <MemoryRouter>
        <VerseActionBar
          bookId="2cor"
          chapter={10}
          verses={[5]}
          verseText="Nous renversions les raisonnements et toute hauteur qui s’élève contre la connaissance de Dieu."
          translationId="lsg"
        />
      </MemoryRouter>,
    );

    const imageAction = container.querySelector(
      '[data-action="image"]',
    ) as HTMLButtonElement;
    fireEvent.click(imageAction);

    const card = document.body.querySelector('.verse-image-card');
    expect(card).not.toBeNull();
    expect(card?.getAttribute('data-has-photo')).toBeNull();

    // Ouverture du sélecteur Unsplash et choix d'une photographie
    const unsplashBtn = screen.getByRole('button', { name: 'Unsplash' });
    fireEvent.click(unsplashBtn);
    const thumbs = document.body.querySelectorAll('.verse-unsplash-thumb');
    expect(thumbs.length).toBeGreaterThanOrEqual(20);
    fireEvent.click(thumbs[0]);

    expect(card?.getAttribute('data-has-photo')).toBe('true');
    expect(card?.querySelector('img.verse-image-bg-photo')).not.toBeNull();

    // Import d'une image personnelle depuis l'appareil
    const fileInput = document.body.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    const fakeFile = new File(['png-bytes'], 'mon-fond.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      const img = card?.querySelector(
        'img.verse-image-bg-photo',
      ) as HTMLImageElement | null;
      expect(img?.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    });
  });

  it('5. Mode Écrire : vérification explicite de la référence et encart pédagogique en bas', () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <ModeWrite
        text="Jésus pleura."
        referenceLabel="Jean 11:35"
        record={null}
        onRate={onRate}
      />,
    );

    // L'encart pédagogique court est présent en bas du mode Écrire
    const pedagogy = container.querySelector('.mem4-pedagogy');
    expect(pedagogy).not.toBeNull();
    expect(pedagogy?.querySelectorAll('li').length).toBe(3);

    // Cas A : texte exact mais référence oubliée -> 85 % et verdict "manquante"
    fireEvent.change(container.querySelector('#mem-write-text')!, {
      target: { value: 'Jésus pleura.' },
    });
    fireEvent.click(container.querySelector('.mem4-pri')!);

    expect(container.querySelector('.mem4-score')?.textContent).toContain('85 %');
    const missVerdict = container.querySelector('.mem4-ref-verdict');
    expect(missVerdict?.getAttribute('data-reference-exact')).toBe('false');
    expect(missVerdict?.textContent).toContain('Jean 11:35');

    // Cas B : réessayer avec une référence erronée -> affiche la saisie barrée + attendu
    fireEvent.click(container.querySelector('.mem4-pri')!);
    fireEvent.change(container.querySelector('#mem-write-text')!, {
      target: { value: 'Jésus pleura.' },
    });
    fireEvent.change(container.querySelector('#mem-write-reference')!, {
      target: { value: 'Jean 11:99' },
    });
    fireEvent.click(container.querySelector('.mem4-pri')!);

    const wrongVerdict = container.querySelector('.mem4-ref-verdict');
    expect(wrongVerdict?.getAttribute('data-reference-exact')).toBe('false');
    expect(wrongVerdict?.querySelector('s')?.textContent).toBe('Jean 11:99');
    expect(wrongVerdict?.textContent).toContain('Jean 11:35');

    // Cas C : réessayer avec texte + référence exacte (ponctuation souple 11.35) -> 100 %
    fireEvent.click(container.querySelector('.mem4-pri')!);
    fireEvent.change(container.querySelector('#mem-write-text')!, {
      target: { value: 'jesus pleura' },
    });
    fireEvent.change(container.querySelector('#mem-write-reference')!, {
      target: { value: 'Jean 11.35' },
    });
    fireEvent.click(container.querySelector('.mem4-pri')!);

    expect(container.querySelector('.mem4-score')?.textContent).toContain('100 %');
    const exactVerdict = container.querySelector('.mem4-ref-verdict');
    expect(exactVerdict?.getAttribute('data-reference-exact')).toBe('true');
  });

  it('6. TranslationMenu : portail body opaque (z-index 220) sans collision avec les onglets/cartes', () => {
    expect(css).toMatch(/\.mem4-tr-popover\s*\{[\s\S]*?position:\s*fixed/);
    expect(css).toMatch(/\.mem4-tr-popover\s*\{[\s\S]*?z-index:\s*220/);

    const onSelect = vi.fn();
    render(
      <MemoryRouter>
        <TranslationMenu translationId="lsg" onSelect={onSelect} />
      </MemoryRouter>,
    );

    const trigger = screen.getByRole('button', { name: /Traduction|Translation/i });
    fireEvent.click(trigger);

    const popover = document.body.querySelector('.mem4-tr-popover');
    expect(popover).not.toBeNull();
    expect(popover?.parentElement).toBe(document.body);
    expect(popover?.textContent).toContain('LSG');
    expect(popover?.textContent).toContain('Louis Segond');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.body.querySelector('.mem4-tr-popover')).toBeNull();
  });
});
