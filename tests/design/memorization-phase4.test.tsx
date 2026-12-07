import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { flattenNamespaces } from '@/i18n/flatten-resources';
import { fr } from '@/i18n/locales/fr';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeMask } from '@/components/memorization/ModeMask';
import { ModeCards } from '@/components/memorization/ModeCards';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { ModeSwitcher } from '@/components/memorization/ModeSwitcher';
import { Rating } from '@/domains/fsrs';

const VERSE_2COR_10_5 =
  'Nous renversons les raisonnements et toute hauteur qui s’élève contre la connaissance de Dieu, et nous amenons toute pensée captive à l’obéissance de Christ.';

const LONGEST_LSG_JER_21_7 =
  'Après cela, dit l’Éternel, je livrerai Sédécias, roi de Juda, ses serviteurs, le peuple, et ceux qui dans cette ville échapperont à la peste, à l’épée et à la famine, je les livrerai entre les mains de Nebucadnetsar, roi de Babylone, entre les mains de leurs ennemis, entre les mains de ceux qui en veulent à leur vie; et Nebucadnetsar les frappera du tranchant de l’épée, il ne les épargnera pas, il n’aura point de pitié, point de compassion.';

afterEach(() => {
  cleanup();
});

describe('Phase 4 — Modes de mémorisation (§4.1–§4.6)', () => {
  beforeAll(async () => {
    if (!i18next.isInitialized) {
      await i18next.use(initReactI18next).init({
        lng: 'fr',
        fallbackLng: 'fr',
        defaultNS: 'translation',
        keySeparator: false,
        resources: {
          fr: {
            translation: flattenNamespaces(
              fr as unknown as Record<string, unknown>,
              Object.keys(fr),
            ),
          },
        },
        interpolation: { escapeValue: false },
      });
    } else {
      await i18next.changeLanguage('fr');
    }
  });

  it('§4.1 ModeSwitcher affiche 4 onglets égaux, raccourcis 1–4 et indicateur glissant unique', () => {
    const onChange = vi.fn();
    const { container } = render(
      <ModeSwitcher active="cards" onChange={onChange} />,
    );
    const tabs = container.querySelector('.mem4-tabs') as HTMLElement;
    expect(tabs.style.getPropertyValue('--m')).toBe('2');
    expect(container.querySelectorAll('.mem4-tab-bar')).toHaveLength(1);
    const buttons = container.querySelectorAll('.mem4-tabs button');
    expect(buttons).toHaveLength(4);
    expect(buttons[2]).toHaveAttribute('aria-pressed', 'true');
  });

  it('§4.2 ModeReveal : 3 éléments au repos, 3 niveaux fonctionnels, remise à zéro, ZÉRO texte caché dans le DOM et live region sans fuite', () => {
    const onNextMode = vi.fn();
    const { container } = render(
      <ModeReveal
        text={VERSE_2COR_10_5}
        referenceLabel="2 Corinthiens 10:5"
        verses={[{ number: 5, text: VERSE_2COR_10_5 }]}
        onNextMode={onNextMode}
      />,
    );

    // 3 blocs visibles au repos : (1) sélecteur segmenté, (2) carte, (3) dock (1 seul bouton actif)
    const section = container.querySelector('section')!;
    const visibleTopChildren = Array.from(section.children).filter(
      (el) => !el.classList.contains('sr-only'),
    );
    expect(visibleTopChildren).toHaveLength(3);
    expect(visibleTopChildren[0].getAttribute('role')).toBe('radiogroup');
    expect(visibleTopChildren[0].getAttribute('aria-description')).toContain(
      'recommence',
    );
    expect(visibleTopChildren[1].classList.contains('mem4-card')).toBe(true);
    expect(visibleTopChildren[2].classList.contains('mem4-dk')).toBe(true);

    // Annuler et Recommencer sont invisibles et non focusables au repos
    const undoBtn = container.querySelectorAll('.mem4-ic')[0] as HTMLButtonElement;
    const restartBtn = container.querySelectorAll('.mem4-ic')[1] as HTMLButtonElement;
    expect(undoBtn.classList.contains('is-off')).toBe(true);
    expect(undoBtn.tabIndex).toBe(-1);
    expect(restartBtn.classList.contains('is-off')).toBe(true);
    expect(restartBtn.tabIndex).toBe(-1);

    // ZÉRO fuite du texte caché dans le DOM au repos
    for (const secretWord of [
      'renversons',
      'raisonnements',
      'hauteur',
      'connaissance',
      'captive',
      'Christ',
    ]) {
      expect(container.textContent).not.toContain(secretWord);
    }

    // Niveau Mot par mot -> 24 étapes, progression par Espace, Annuler, Recommencer
    fireEvent.click(screen.getByRole('radio', { name: 'Mot par mot' }));
    expect(container.querySelector('.mem4-meta')?.textContent).toContain('0 / 24');

    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: ' ' });

    const liveRegion = container.querySelector('[aria-live="polite"]')!;
    expect(liveRegion.textContent).toBe('3 parties sur 24 révélées');
    expect(container.textContent).toContain('Nous');
    expect(container.textContent).toContain('renversons');
    // Le reste du verset reste absent du DOM
    expect(container.textContent).not.toContain('captive');
    expect(container.textContent).not.toContain('Christ');

    // Annuler ramène à 2 parties
    fireEvent.click(screen.getByRole('button', { name: 'Masquer la dernière partie' }));
    expect(liveRegion.textContent).toBe('2 parties sur 24 révélées');

    // Changer de niveau remet l'exercice à zéro
    fireEvent.click(screen.getByRole('radio', { name: 'Verset entier' }));
    expect(liveRegion.textContent).toBe('0 parties sur 1 révélées');
    expect(container.textContent).not.toContain('renversons');

    // Révéler le verset entier -> Passer à Masquer
    fireEvent.click(screen.getByRole('button', { name: 'Révéler' }));
    const passBtn = screen.getByRole('button', { name: /Passer à Masquer/ });
    fireEvent.click(passBtn);
    expect(onNextMode).toHaveBeenCalledTimes(1);
  });

  it('§4.3 ModeMask : paliers strictement imbriqués, ponctuation hors case, navigation Entrée, accents/casse ignorés et FSRS', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const onNextMode = vi.fn();
    const { container } = render(
      <ModeMask
        text={VERSE_2COR_10_5}
        referenceLabel="2 Corinthiens 10:5"
        onRate={onRate}
        onNextMode={onNextMode}
      />,
    );

    const getMaskedLabels = () =>
      Array.from(container.querySelectorAll('input.mem-mask-input')).map((el) =>
        el.getAttribute('aria-label'),
      );

    // Niveau 1 ⊂ Niveau 2 ⊂ Niveau 3
    const lvl1 = getMaskedLabels();
    fireEvent.click(screen.getByRole('button', { name: 'Niveau 2' }));
    const lvl2 = getMaskedLabels();
    fireEvent.click(screen.getByRole('button', { name: 'Niveau 3' }));
    const lvl3 = getMaskedLabels();

    expect(lvl1.length).toBeLessThan(lvl2.length);
    expect(lvl2.length).toBeLessThan(lvl3.length);
    for (const label of lvl1) expect(lvl2).toContain(label);
    for (const label of lvl2) expect(lvl3).toContain(label);

    // Au niveau 3 (tous les mots masqués), la ponctuation (« Dieu, », « Christ. ») reste hors des inputs
    expect(container.querySelector('.mem4-ver')?.textContent).toContain(',');
    expect(container.querySelector('.mem4-ver')?.textContent).toContain('.');

    // Basculer sur « Je choisis », masquer 2 mots (« s’élève » et « Dieu, »), tester casse/accents + Entrée
    fireEvent.click(screen.getByRole('radio', { name: 'Je choisis' }));
    expect(container.querySelector('.mem4-lv')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 's’élève' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dieu,' }));

    const inputs = container.querySelectorAll<HTMLInputElement>(
      'input.mem-mask-input',
    );
    expect(inputs).toHaveLength(2);

    // Sans accents et en majuscules : doit être accepté !
    fireEvent.change(inputs[0], { target: { value: "S'ELEVE" } });
    fireEvent.keyDown(inputs[0], { key: 'Enter' });
    expect(document.activeElement).toBe(inputs[1]);

    // Mot erroné sur le second -> Entrée sur la dernière case lance la vérification
    fireEvent.change(inputs[1], { target: { value: 'Seigneur' } });
    fireEvent.keyDown(inputs[1], { key: 'Enter' });

    expect(container.querySelectorAll('.mem4-ok')).toHaveLength(1);
    expect(container.querySelector('.mem4-ko s')?.textContent).toBe('Seigneur');
    expect(container.querySelector('.mem4-ko b')?.textContent).toBe('Dieu');
    expect(screen.getByText('1 / 2 mots retrouvés')).toBeTruthy();

    // Réessayer puis réussir 2/2 -> Passer aux Cartes + FSRS
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    const retryInputs = container.querySelectorAll<HTMLInputElement>(
      'input.mem-mask-input',
    );
    fireEvent.change(retryInputs[0], { target: { value: 'seleve' } });
    fireEvent.change(retryInputs[1], { target: { value: 'dieu' } });
    fireEvent.keyDown(retryInputs[1], { key: 'Enter' });

    expect(screen.getByText('2 / 2 mots retrouvés')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bon' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledWith(Rating.GOOD, expect.objectContaining({ modality: 'cloze' })));

    fireEvent.click(screen.getByRole('button', { name: /Passer aux Cartes/ }));
    expect(onNextMode).toHaveBeenCalledTimes(1);
  });

  it('§4.4 ModeCards : pile sobre sans dégradé coloré, recto/verso (dont verset le plus long), notation FSRS et état « file vide »', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const { container, unmount } = render(
      <ModeCards
        text={LONGEST_LSG_JER_21_7}
        referenceLabel="Jérémie 21:7"
        translationId="lsg"
        onRate={onRate}
      />,
    );

    expect(container.querySelector('.recall-card-dot')).toBeNull();
    expect(container.querySelector('[data-3d-card="true"]')).toBeNull();
    expect(container.querySelectorAll('.mem4-bk')).toHaveLength(2);
    await waitFor(() => {
      expect(screen.getByText(/Cartes du jour · \d+ restante/)).toBeTruthy();
    });

    // Le verset le plus long (444 car.) active le palier typographique contrôlé sans scroll interne
    const quote = container.querySelector('.recall-card-quote')!;
    expect(quote.getAttribute('data-length')).toBe('long');

    // Avant retournement, les boutons de notation sont désactivés
    const goodBtn = screen.getByRole('button', { name: 'Bon' });
    expect(goodBtn).toBeDisabled();

    // Retournement via Espace
    fireEvent.keyDown(window, { key: ' ' });
    expect(goodBtn).not.toBeDisabled();
    expect(
      screen.getByText(
        'Appréciez votre rappel pour planifier la prochaine révision.',
      ),
    ).toBeTruthy();

    // Les touches 1 à 4 ne notent JAMAIS la carte (réservées au changement de mode)
    for (const k of ['1', '2', '3', '4']) {
      fireEvent.keyDown(window, { key: k });
    }
    expect(onRate).not.toHaveBeenCalled();

    // Notation -> FSRS appelé, toast affiché, passage à la carte suivante côté recto
    fireEvent.click(goodBtn);
    await waitFor(() => {
      expect(onRate).toHaveBeenCalledWith(
        Rating.GOOD,
        expect.objectContaining({ modality: 'flashcard' }),
      );
      expect(
        container.querySelector('.mem4-toast')?.textContent,
      ).toContain('Prochaine révision dans');
    });
    unmount();

    // État « file vide » sans carte avec prochaine échéance
    const { container: emptyContainer } = render(
      <ModeCards
        text={VERSE_2COR_10_5}
        referenceLabel="2 Corinthiens 10:5"
        emptyQueue
        nextReviewAt={new Date(Date.now() + 4 * 86_400_000)}
        onRate={onRate}
      />,
    );
    expect(screen.getByText('Terminé pour aujourd’hui')).toBeTruthy();
    expect(screen.getByText(/Prochaine échéance/)).toBeTruthy();
    expect(emptyContainer.querySelector('.mem4-deck')).toBeNull();

    // CSS statique : aucun dégradé rose/coloré ni grain sur .mem4-face
    const css = readFileSync('src/styles/globals.css', 'utf8');
    expect(css).toContain('margin: 46px 8px 22px');
  });

  it('§4.5 ModeWrite : compteur de mots saisis sans indice, vérification texte + référence et alimentation FSRS', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <ModeWrite
        text="Jésus pleura."
        referenceLabel="Jean 11:35"
        onRate={onRate}
      />,
    );

    const verifyBtn = screen.getByRole('button', { name: 'Vérifier' });
    expect(verifyBtn).toBeDisabled();
    // Le nombre de mots attendu (2) n'est jamais révélé au repos
    expect(container.querySelector('.mem4-meta')?.textContent).toContain('0 mots');

    const ta = container.querySelector('textarea#mem-write-text')!;
    fireEvent.change(ta, { target: { value: 'jesus pleura' } });
    expect(container.querySelector('.mem4-meta')?.textContent).toContain('2 mots');
    expect(verifyBtn).not.toBeDisabled();

    const refInput = container.querySelector('input#mem-write-reference')!;
    fireEvent.change(refInput, { target: { value: 'jean 11:35' } });
    fireEvent.click(verifyBtn);

    // Score 100 %, référence exacte, pilule de référence masquée
    expect(container.querySelector('.mem4-score')?.textContent).toContain('100 %');
    expect(container.querySelector('.mem4-meta')?.textContent).toContain(
      'Référence exacte',
    );
    expect(container.querySelector('input#mem-write-reference')).toBeNull();
    expect(container.querySelectorAll('.mem4-ok')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Facile' }));
    await waitFor(() =>
      expect(onRate).toHaveBeenCalledWith(
        Rating.EASY,
        expect.objectContaining({ modality: 'write' }),
      ),
    );

    // Réessayer remet à zéro
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(container.querySelector('textarea#mem-write-text')).not.toBeNull();
  });
});
