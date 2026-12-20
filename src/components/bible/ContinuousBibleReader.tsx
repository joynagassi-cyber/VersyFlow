/**
 * ContinuousBibleReader — lecture d'un chapitre, étendue aux suivants.
 *
 * Le lecteur ne charge que ce qu'il affiche : le composant reçoit la
 * **structure** (index de la traduction) et un accès paresseux aux chapitres
 * (`getChapter`). Un chapitre est demandé quand il entre dans la fenêtre de
 * lecture, puis gardé en mémoire pour la session.
 *
 * Le défilement continu n'est pas un changement de route : les chapitres
 * s'ajoutent à la suite du manuscrit, sans saut de page ni perte de sélection.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useVerseArrival } from '@/hooks/useVerseArrival';
import { useAppearanceStore } from '@/store/appearance-store';
import { runViewTransition } from '@/lib/view-transition';
import type { BibleChapterData } from '@/domains/bible/repository-local';
import type { SplitBibleIndex } from '@/domains/bible/split-index';
import { bibleBookName } from '@/lib/bible-book-name';
import { useChapterSemanticTags } from '@/hooks/useSemanticTags';
import ManuscriptView from './ManuscriptView';
import { BibleReaderSkeleton } from '@/components/ui/ScreenSkeletons';
import { BibleChapterHeading } from './BibleChapterHeading';
import VerseActionBar from './VerseActionBar';
import { toggleVerseInSelection, type VerseSelection } from '@/lib/verse-selection';

/** Une position de lecture : un chapitre d'un livre, sans son texte. */
export interface ReaderChapterRef {
  bookId: string;
  chapter: number;
}

/** La suite ordonnée des chapitres d'une traduction (ordre canonique). */
export function flattenChapters(index: SplitBibleIndex): ReaderChapterRef[] {
  return index.books.flatMap((book) =>
    book.chapterVerseCounts.map((chapter) => ({ bookId: book.id, chapter: chapter.number })),
  );
}

interface Props {
  index: SplitBibleIndex;
  initialBookId: string;
  initialChapter: number;
  initialVerse?: number;
  translationId: string;
  getChapter: (bookId: string, chapterNumber: number) => Promise<BibleChapterData | null>;
  /** Remonte la sélection pour que le compagnon d'étude la lise. */
  onSelectionChange?: (selection: VerseSelection | null) => void;
}

/** Nombre de chapitres lus d'avance, au-delà de la fenêtre visible. */
const PREFETCH = 2;

/** Un manuscrit qui s'étend au fil du défilement, pas une route par chapitre. */
export default function ContinuousBibleReader({
  index,
  initialBookId,
  initialChapter,
  initialVerse,
  translationId,
  getChapter,
  onSelectionChange,
}: Props) {
  const { t, i18n } = useTranslation();
  const continuous = useAppearanceStore((s) => s.bibleContinuous);
  const navigate = useNavigate();
  const chapters = useMemo(() => flattenChapters(index), [index]);
  const initial = chapters.findIndex(
    ({ bookId, chapter }) => bookId === initialBookId && chapter === initialChapter,
  );
  const [range, setRange] = useState(() => ({
    start: Math.max(0, initial),
    end: Math.min(chapters.length, Math.max(0, initial) + 2),
  }));

  /** Texte des chapitres déjà lus, par `bookId:chapter`. */
  const [loaded, setLoaded] = useState<Record<string, BibleChapterData | null>>({});
  const [failures, setFailures] = useState<Record<string, boolean>>({});
  const [attempt, setAttempt] = useState(0);

  /**
   * Sélection MULTIPLE, bornée à un seul chapitre.
   *
   * Une sélection qui traverserait les chapitres rendrait la barre d'actions
   * ambiguë (« surligner 12 versets répartis sur 3 chapitres, dans quelle
   * couleur ? ») pour un bénéfice nul : on surligne un passage, pas un
   * intervalle canonique. Changer de chapitre vide donc la sélection — mais
   * seulement si les versets choisis n'appartiennent pas au nouveau chapitre.
   */
  const [selection, setSelection] = useState<VerseSelection | null>(null);
  const { tags } = useChapterSemanticTags(selection?.bookId ?? null, selection?.chapter ?? null);

  useEffect(() => {
    onSelectionChange?.(selection);
  }, [onSelectionChange, selection]);
  const root = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<{ element: HTMLElement; height: number; top: number } | null>(null);

  const initialData = loaded[`${translationId}:${initialBookId}:${initialChapter}`];
  const initialVerseMissing =
    initialVerse != null &&
    initialData != null &&
    !initialData.verses.some((verse) => verse.number === initialVerse);
  const arrivalVerse = useVerseArrival(
    root,
    `${translationId}:${initialBookId}:${initialChapter}`,
    initialVerse,
    Boolean(initialData),
  );

  const loadPrevious = useCallback(() => {
    if (range.start <= 0) return;
    const scroller = root.current?.closest<HTMLElement>('.app-canvas');
    if (scroller && !pendingScroll.current) {
      pendingScroll.current = {
        element: scroller,
        height: scroller.scrollHeight,
        top: scroller.scrollTop,
      };
    }
    setRange((current) => ({ ...current, start: Math.max(0, current.start - 1) }));
  }, [range.start]);

  const loadNext = useCallback(() => {
    setRange((current) => ({ ...current, end: Math.min(chapters.length, current.end + 1) }));
  }, [chapters.length]);

  useLayoutEffect(() => {
    setRange({
      start: Math.max(0, initial),
      end: Math.min(chapters.length, Math.max(0, initial) + 2),
    });
    setSelection(null);
  }, [initial, chapters.length, translationId]);

  // Charge les chapitres de la fenêtre, plus le chapitre suivant en préchargement (D4).
  useEffect(() => {
    let cancelled = false;
    const from = continuous ? range.start : initial;
    const to = continuous
      ? Math.min(chapters.length, range.end + PREFETCH)
      : Math.min(chapters.length, initial + 2);
    for (let i = Math.max(0, from); i < to; i += 1) {
      const ref = chapters[i];
      if (!ref) continue;
      const key = `${translationId}:${ref.bookId}:${ref.chapter}`;
      if (key in loaded || failures[key]) continue;
      void getChapter(ref.bookId, ref.chapter)
        .then((data) => {
          if (cancelled) return;
          setLoaded((current) => (key in current ? current : { ...current, [key]: data }));
        })
        .catch(() => {
          if (!cancelled) setFailures((current) => ({ ...current, [key]: true }));
        });
    }
    return () => {
      cancelled = true;
    };
    // `loaded` est volontairement hors dépendances : le test d'existence se
    // fait au moment de la boucle, et l'ajouter relancerait l'effet à chaque
    // chapitre arrivé (rafale de requêtes). Le plugin `react-hooks` n'est pas
    // activé dans ce dépôt : on documente la raison au lieu d'une directive
    // qui ne correspond à aucune règle chargée.
  }, [continuous, range.start, range.end, initial, chapters, getChapter, translationId, attempt]);

  /** Appui = ajoute. Second appui sur le même verset = retire. */
  const toggleVerse = useCallback((bookId: string, chapter: number, verse: number) => {
    setSelection((current) => toggleVerseInSelection(current, bookId, chapter, verse));
  }, []);

  useLayoutEffect(() => {
    const pending = pendingScroll.current;
    if (pending) {
      pending.element.scrollTop = pending.top + pending.element.scrollHeight - pending.height;
      pendingScroll.current = null;
    }
  }, [range.start]);

  useLayoutEffect(() => {
    const scrollRoot = root.current?.closest<HTMLElement>('.app-canvas');
    if (!continuous || !scrollRoot || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === before.current) loadPrevious();
          if (entry.target === after.current) loadNext();
        }
      },
      { root: scrollRoot, rootMargin: '300px 0px' },
    );
    if (before.current && range.start > 0) observer.observe(before.current);
    if (after.current && range.end < chapters.length) observer.observe(after.current);
    return () => observer.disconnect();
  }, [continuous, range.start, range.end, chapters.length, loadPrevious, loadNext]);

  const navigateChapter = (index2: number) => {
    const target = chapters[index2];
    if (!target) return;
    // Une seule hiérarchie d'URL Bible : le chapitre est toujours adressable
    // par l'explorateur (voir `BibleLegacyRedirect` pour les anciens chemins).
    navigate(`/bible/explorer/${target.bookId}/${target.chapter}`);
    root.current?.closest<HTMLElement>('.app-canvas')?.scrollTo({ top: 0 });
  };

  if (initial < 0) {
    return (
      <p role="status" aria-live="polite">
        {t('errors.verseNotFound', 'Verset non disponible dans cette traduction')}
      </p>
    );
  }

  const visible = chapters
    .slice(continuous ? range.start : initial, continuous ? range.end : initial + 1)
    .map((ref, offset) => ({
      ref,
      index: (continuous ? range.start : initial) + offset,
      data: loaded[`${translationId}:${ref.bookId}:${ref.chapter}`],
    }));

  const selectedData =
    selection == null
      ? null
      : (loaded[`${translationId}:${selection.bookId}:${selection.chapter}`] ?? null);

  return (
    <div className="continuous-reader" data-continuous={continuous ? 'true' : 'false'} ref={root}>
      {initialVerseMissing && (
        <p role="status" aria-live="polite" className="mx-6 mb-4 text-sm text-text-muted">
          {t('errors.verseNotFound', 'Verset non disponible dans cette traduction')}
        </p>
      )}
      {!continuous && chapters.length > 1 && (
        <div
          aria-hidden="true"
          className="mx-auto mb-2 h-[2px] w-full max-w-prose overflow-hidden rounded-full bg-border/60"
        >
          <span
            className="block h-full bg-primary/70"
            style={{
              width: `${Math.min(100, Math.max(4, Math.round(((initial + 1) / chapters.length) * 100)))}%`,
              transition: 'width var(--dur-standard, 331ms) var(--ease-standard)',
            }}
          />
        </div>
      )}
      <div className="reader-document mx-auto w-full max-w-prose">
        <div ref={before} className="continuous-boundary">
          {continuous && range.start > 0 && (
            <button type="button" className="continuous-more" onClick={loadPrevious}>
              {t('bible.previousPassages', 'Afficher les passages précédents')}
            </button>
          )}
        </div>
        {visible.map(({ ref, index: position, data }) => {
          const isSelectedChapter =
            selection?.bookId === ref.bookId && selection.chapter === ref.chapter;
          const showBook =
            !continuous ||
            position === range.start ||
            chapters[position - 1]?.bookId !== ref.bookId;
          const key = `${translationId}:${ref.bookId}:${ref.chapter}`;
          const meta = index.books.find((book) => book.id === ref.bookId);
          const bookName = bibleBookName(
            ref.bookId,
            i18n.resolvedLanguage || i18n.language,
            meta?.name,
          );
          if (failures[key] || data === null) {
            return (
              <section key={key} className="reading-chapter py-8 md:py-12">
                <BibleChapterHeading
                  bookName={bookName}
                  chapter={ref.chapter}
                  translation={showBook ? translationId : undefined}
                  showBookTitle={showBook}
                />
                <p
                  role="alert"
                  className="max-w-prose text-base leading-relaxed text-text-secondary"
                >
                  {failures[key]
                    ? t(
                        'reader.chapterReadError',
                        'Le texte n’a pas pu être lu. Les passages déjà ouverts restent disponibles.',
                      )
                    : t(
                        'bible.chapterNotInTranslation',
                        'Ce chapitre n’est pas présent dans cette traduction.',
                      )}
                </p>
                <button
                  type="button"
                  className="touch-target mt-4 min-h-12 text-primary underline underline-offset-4"
                  onClick={() => {
                    setLoaded((current) => {
                      const copy = { ...current };
                      delete copy[key];
                      return copy;
                    });
                    setFailures((current) => {
                      const copy = { ...current };
                      delete copy[key];
                      return copy;
                    });
                    setAttempt((value) => value + 1);
                  }}
                >
                  {t('common.retry', 'Réessayer')}
                </button>
              </section>
            );
          }
          if (data === undefined) {
            return (
              <BibleReaderSkeleton
                key={key}
                bookName={bookName}
                chapter={ref.chapter}
                translation={showBook ? translationId : undefined}
                showBookTitle={showBook}
                label={t('reader.loadingPassage', {
                  book: bookName,
                  chapter: ref.chapter,
                  defaultValue: `Ouverture de ${bookName} ${ref.chapter}…`,
                })}
              />
            );
          }
          return (
            <ManuscriptView
              key={`${ref.bookId}:${ref.chapter}`}
              embedded
              bookId={ref.bookId}
              bookName={bibleBookName(
                ref.bookId,
                i18n.resolvedLanguage || i18n.language,
                meta?.name,
              )}
              showBookTitle={showBook}
              compactHeading={ref.bookId === initialBookId && ref.chapter === initialChapter}
              translationId={showBook ? translationId : undefined}
              chapter={ref.chapter}
              isArrivalChapter={ref.bookId === initialBookId && ref.chapter === initialChapter}
              arrivalVerse={
                ref.bookId === initialBookId && ref.chapter === initialChapter ? arrivalVerse : null
              }
              verses={data.verses}
              tags={isSelectedChapter ? tags : null}
              selectedVerses={isSelectedChapter ? (selection?.verses ?? []) : []}
              onToggleVerse={(verse) => toggleVerse(ref.bookId, ref.chapter, verse)}
            />
          );
        })}
        <div ref={after} className="continuous-boundary">
          {continuous && range.end < chapters.length && (
            <button type="button" className="continuous-more" onClick={loadNext}>
              {t('bible.nextPassages', 'Afficher la suite')}
            </button>
          )}
        </div>
      </div>
      {!continuous && (
        <nav
          className="chapter-pagination"
          aria-label={t('bible.readingMode', 'Défilement des chapitres')}
        >
          <button
            type="button"
            disabled={initial === 0}
            onClick={() => runViewTransition(() => navigateChapter(initial - 1))}
          >
            {t('bible.previousChapter', 'Chapitre précédent')}
          </button>
          <button
            type="button"
            disabled={initial === chapters.length - 1}
            onClick={() => runViewTransition(() => navigateChapter(initial + 1))}
          >
            {t('bible.nextChapter', 'Chapitre suivant')}
          </button>
        </nav>
      )}
      {/* A final verse needs room below it to land at the same reading position
          as a middle verse, rather than being clamped to the screen bottom. */}
      {!continuous && initialVerse != null && (
        <div aria-hidden="true" className="pointer-events-none h-[70dvh]" />
      )}
      {selection && (
        <VerseActionBar
          bookId={selection.bookId}
          chapter={selection.chapter}
          verses={selection.verses}
          // Texte du verset de tête seulement : la barre n'en affiche qu'un
          // extrait, et concaténer dix versets écraserait la référence.
          verseText={
            selectedData?.verses.find((item) => item.number === selection.verses[0])?.text ?? ''
          }
          translationId={translationId}
          onClearSelection={() => setSelection(null)}
        />
      )}
    </div>
  );
}
