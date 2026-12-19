import { BibleQuickSettings } from '@/components/bible/BibleQuickSettings';
import { BibleReaderToolbar } from '@/components/bible/BibleReaderToolbar';
import { BibleCompanion } from '@/components/bible/BibleCompanion';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/Sheet';
import { useShellContext } from '@/shells/shell-context';
import type { VerseSelection } from '@/lib/verse-selection';
/**
 * Bible Explorer — livres → chapitres → versets
 *
 * Trois vues, trois routes (/bible/explorer, /:bookId, /:bookId/:chapter) :
 * chaque vue est adressable, donc partageable et testable.
 *
 * C'EST LE SEUL ÉCRAN BIBLE. `app/bible/book.tsx` (grille de chapitres) et
 * `app/bible/chapter.tsx` (lecture d'un chapitre) en étaient des copies
 * appauvries : deux implémentations du même parcours, deux endroits à corriger.
 * Les anciennes URL (`/bible/book/:id`, `/bible/chapter/:id/:n`) restent
 * valides : elles redirigent ici (voir `BibleLegacyRedirect` dans `main.tsx`).
 *
 * Les données viennent de l'index de la traduction (structure seule) : la
 * liste des livres et la grille des chapitres ne parsent aucun verset. Le
 * texte n'est lu qu'en entrant dans la vue « versets », chapitre par chapitre.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { BibleExplorerSkeleton, BibleReaderSkeleton } from '@/components/ui/ScreenSkeletons';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Search01Icon as Search,
  ChevronRightIcon as ChevronRight,
  BookOpen01Icon as BookOpen,
  Cancel01Icon as X,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { formatChapterCount } from '@/lib/chapter-count';
import { Input } from '@/components/ui/input';
import { resolveVerseLayout } from '@/theme/theme-fonts';
import { EmptyState } from '@/components/ui/EmptyState';
import { useBibleBooks, type BookMeta } from '@/hooks/useBibleBooks';
import { useBibleData } from '@/hooks/useBibleData';
import { filterBibleBooks } from '@/domains/bible/book-search';
import { bibleTranslationDisplayName } from '@/services/bible-translation-names';
import BibleVersePicker from '@/components/bible/BibleVersePicker';
import ContinuousBibleReader from '@/components/bible/ContinuousBibleReader';
import { useAppearanceStore } from '@/store/appearance-store';

type ViewMode = 'books' | 'chapters' | 'verses';

/**
 * URL-driven views (each view IS a route, so tooling can detect them):
 *   /bible/explorer                    → books
 *   /bible/explorer/:bookId            → chapters
 *   /bible/explorer/:bookId/:chapter   → verses
 */
export default function BibleExplorerScreen() {
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const choosingVerse = searchParams.get('chooseVerse') === '1';
  const verseParam = Number(searchParams.get('verse'));
  const initialVerse = Number.isInteger(verseParam) && verseParam > 0 ? verseParam : undefined;
  const { t, i18n } = useTranslation();
  const continuous = useAppearanceStore((s) => s.bibleContinuous);
  const verseLayout = useAppearanceStore((s) => s.bibleVerseLayout);
  const [query, setQuery] = useState('');
  const [loadingAnnouncement, setLoadingAnnouncement] = useState('');
  const lastLoadingAnnouncement = useRef('');
  const { kind } = useShellContext();
  const isDesktop = kind === 'desktop';
  const [companionOpen, setCompanionOpen] = useState(() => kind === 'desktop');
  const [selection, setSelection] = useState<VerseSelection | null>(null);

  const { byId, translationId } = useBibleBooks();
  const { index, status, getChapter, reload } = useBibleData();

  const rawBookId = params.bookId ?? null;
  const selectedBookId = rawBookId != null && byId.has(rawBookId) ? rawBookId : null;
  const chapterParam = Number(params.chapter);
  const selectedChapter =
    selectedBookId && Number.isInteger(chapterParam) && chapterParam > 0 ? chapterParam : null;

  const viewMode: ViewMode =
    selectedBookId && selectedChapter != null ? 'verses' : selectedBookId ? 'chapters' : 'books';
  const isExplorerIndexLoading = viewMode !== 'verses' && status === 'loading' && !index;
  const loadingLabel =
    viewMode === 'chapters'
      ? t('bible.chapterLoading', 'Chargement du chapitre…')
      : t('loading.list', 'Chargement de la liste…');

  useEffect(() => {
    if (!isExplorerIndexLoading) {
      setLoadingAnnouncement('');
      return;
    }
    const message =
      loadingLabel === lastLoadingAnnouncement.current ? `${loadingLabel}\u00a0` : loadingLabel;
    lastLoadingAnnouncement.current = loadingLabel;
    setLoadingAnnouncement(message);
  }, [isExplorerIndexLoading, loadingLabel]);

  const selectedBook: BookMeta | null =
    selectedBookId != null ? (byId.get(selectedBookId) ?? null) : null;

  useEffect(() => {
    setSelection(null);
  }, [translationId, selectedBookId, selectedChapter]);

  const filteredBooks = useMemo(() => filterBibleBooks([...byId.values()], query), [query, byId]);

  const oldTestamentFiltered = filteredBooks.filter((b) => b.testament === 'old');
  const newTestamentFiltered = filteredBooks.filter((b) => b.testament === 'new');

  const openBook = (id: string) => {
    navigate(`/bible/explorer/${id}`);
  };

  const openChapter = (chapter: number) => {
    if (selectedBookId) navigate(`/bible/explorer/${selectedBookId}/${chapter}?chooseVerse=1`);
  };

  const translationLabel = bibleTranslationDisplayName(translationId);
  const showUnavailable = status === 'unavailable' || status === 'error';

  const title =
    viewMode === 'books'
      ? t('bible.explorer', 'Explorer la Bible')
      : viewMode === 'chapters' && selectedBook
        ? selectedBook.displayName
        : viewMode === 'verses' && selectedBook && selectedChapter
          ? `${selectedBook.displayName} ${selectedChapter}`
          : t('nav.bible', 'Bible');

  return (
    <FullScreenPage
      right={viewMode === 'verses' ? undefined : <BibleQuickSettings />}
      title={title}
      column={viewMode === 'verses' ? false : viewMode === 'chapters' ? 'narrow' : 'wide'}
      className={
        viewMode === 'verses'
          ? 'reading-screen !h-auto min-h-0 flex-1 !bg-background !bg-none !px-6 !pb-28 md:!px-10'
          : '!h-auto min-h-0 flex-1 !pb-16'
      }
      headerClassName={
        viewMode === 'verses'
          ? 'reading-header !m-0 !rounded-none !border-0 !border-b !border-border !bg-background !bg-none !shadow-none !backdrop-blur-none'
          : undefined
      }
      subtitle={
        viewMode === 'chapters' && selectedBook
          ? formatChapterCount(
              t('bible.chapterCount', { count: selectedBook.chapterCount }),
              selectedBook.chapterCount,
              i18n.resolvedLanguage || i18n.language,
            )
          : viewMode === 'verses' && selectedChapter
            ? continuous
              ? t('bible.continuousReading', 'Lecture continue')
              : t('bible.chapterMode', 'Chapitre par chapitre')
            : undefined
      }
      showBack
      backPath={
        viewMode === 'verses' && selectedBookId
          ? `/bible/explorer/${selectedBookId}`
          : viewMode === 'chapters'
            ? '/bible/explorer'
            : '/tabs/explore'
      }
    >
      <span className="sr-only" role="status" aria-live="polite">
        {loadingAnnouncement}
      </span>
      {viewMode !== 'verses' && (
        <p className="mb-6 text-sm text-text-secondary">{translationLabel}</p>
      )}
      {showUnavailable && (
        <EmptyState
          tone="inline"
          title={t('practice.passageUnavailable')}
          description={t('editorial.bibleUnavailable')}
          actionLabel={status === 'error' ? t('common.retry') : t('editorial.chooseTranslation')}
          onAction={() =>
            status === 'error' ? reload() : navigate('/settings/available-translations')
          }
        />
      )}
      {viewMode === 'books' && !showUnavailable && (
        <div className="mb-6">
          <label htmlFor="reader-book-search" className="mb-2 block text-sm text-text-secondary">
            {t('editorial.searchLabel')}
          </label>
          <div className="relative">
            <DuoIcon
              icon={Search}
              size={20}
              className="absolute start-3.5 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <Input
              id="reader-book-search"
              type="search"
              placeholder={t('bible.search', 'Rechercher un livre...')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="ps-10 pe-12"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('bible.clearSearch', 'Effacer la recherche')}
                className="touch-target absolute end-1 top-1/2 -translate-y-1/2 rounded-full text-text-secondary"
              >
                <DuoIcon icon={X} size={16} />
              </button>
            )}
          </div>
        </div>
      )}
      {viewMode === 'books' &&
        status === 'ready' &&
        query.trim().length > 0 &&
        filteredBooks.length > 0 && (
          <span className="sr-only" role="status" aria-live="polite">
            {formatChapterCount(
              t('bible.bookCount', { count: filteredBooks.length }),
              filteredBooks.length,
              i18n.resolvedLanguage || i18n.language,
            )}
          </span>
        )}
      {viewMode === 'books' && status === 'ready' && filteredBooks.length === 0 && (
        <EmptyState
          tone="inline"
          title={t('bible.noResultsTitle', 'Aucun livre trouvé')}
          actionLabel={t('common.clear')}
          onAction={() => setQuery('')}
        />
      )}

      {/* Books */}
      {viewMode === 'books' && status === 'loading' && !index && (
        <BibleExplorerSkeleton label={loadingLabel} layout="books" announce={false} />
      )}
      {viewMode === 'books' && status === 'ready' && (
        <>
          {[
            {
              key: 'old',
              label: t('bible.oldTestament', 'Ancien Testament'),
              list: oldTestamentFiltered,
              icon: <DuoIcon icon={BookOpen} size={16} className="text-primary" />,
              iconBg: 'bg-surface-tint',
            },
            {
              key: 'new',
              label: t('bible.newTestament', 'Nouveau Testament'),
              list: newTestamentFiltered,
              icon: <DuoIcon icon={BookOpen} size={16} className="text-text-secondary" />,
              iconBg: 'bg-surface-tint',
            },
          ].map((section) =>
            section.list.length === 0 ? null : (
              <section key={section.key} className="mb-6">
                <div className="mb-3 flex items-center gap-3 px-1">
                  <span className="flex h-8 w-8 items-center justify-center text-text-secondary">
                    {section.icon}
                  </span>
                  <h2 className="card-title flex-1">{section.label}</h2>
                  <span className="text-sm text-text-muted">
                    {formatChapterCount(
                      t('bible.bookCount', { count: section.list.length }),
                      section.list.length,
                      i18n.resolvedLanguage || i18n.language,
                    )}
                  </span>
                </div>
                <div className="grid gap-2 md:grid-cols-2 md:gap-x-8">
                  {section.list.map((book) => (
                    <button
                      key={book.id}
                      onClick={() => openBook(book.id)}
                      className="touch-target flex items-center justify-between gap-4 border-b border-border py-4 text-start"
                    >
                      <div>
                        <p className="text-base font-semibold text-text-primary">
                          {book.displayName}
                        </p>
                        <p className="text-sm text-text-muted">
                          {formatChapterCount(
                            t('bible.chapterCount', {
                              count: book.chapterCount,
                            }),
                            book.chapterCount,
                            i18n.resolvedLanguage || i18n.language,
                          )}
                        </p>
                      </div>
                      <DuoIcon
                        icon={ChevronRight}
                        size={20}
                        className="directional text-text-muted"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ),
          )}
        </>
      )}

      {/* Chapters */}
      {viewMode === 'chapters' && selectedBook && status === 'loading' && !index && (
        <BibleExplorerSkeleton label={loadingLabel} layout="chapters" announce={false} />
      )}
      {viewMode === 'chapters' && selectedBook && status === 'ready' && (
        <div className="grid grid-cols-3 gap-3 pb-12 sm:grid-cols-5">
          {(index?.books.find((book) => book.id === selectedBook.id)?.chapterVerseCounts ?? []).map(
            ({ number: chapter }) => (
              <button
                key={chapter}
                onClick={() => openChapter(chapter)}
                aria-label={t('practice.openChapter', { chapter })}
                className="touch-target flex min-h-12 flex-col items-center justify-center border-b border-border py-4"
              >
                <span className="text-base font-semibold text-text-primary">{chapter}</span>
              </button>
            ),
          )}
        </div>
      )}

      {/* Verses — manuscript flow + contextual companion */}
      {viewMode === 'verses' && selectedBook && selectedChapter && (
        <div className="bible-reader-shell">
          <div
            className="bible-reader-body"
            data-companion={isDesktop && companionOpen ? 'true' : undefined}
          >
            <div className="bible-reader-main">
              <BibleReaderToolbar
                translationLabel={translationLabel}
                companionOpen={companionOpen}
                onToggleCompanion={() => setCompanionOpen((open) => !open)}
              />
              {/* Manuscript flow: the chapter as one continuous serif text,
                  with tappable inline verse numbers. */}
              {status === 'loading' ? (
                <BibleReaderSkeleton
                  label={t('reader.loadingPassage', {
                    book: selectedBook.displayName,
                    chapter: selectedChapter,
                  })}
                  bookName={selectedBook.displayName}
                  chapter={selectedChapter}
                  translation={translationLabel}
                  layout={resolveVerseLayout(verseLayout, selectedBook.id)}
                />
              ) : index && !showUnavailable && choosingVerse ? (
                <BibleVersePicker
                  key={`${translationId}:${selectedBook.id}:${selectedChapter}`}
                  bookId={selectedBook.id}
                  bookName={selectedBook.displayName}
                  chapter={selectedChapter}
                  translation={translationLabel}
                  getChapter={getChapter}
                  onChoose={(verse) =>
                    navigate(`/bible/explorer/${selectedBook.id}/${selectedChapter}?verse=${verse}`)
                  }
                />
              ) : index && !showUnavailable ? (
                <ContinuousBibleReader
                  key={`${translationId}:${selectedBook.id}:${selectedChapter}`}
                  index={index}
                  initialBookId={selectedBook.id}
                  initialChapter={selectedChapter}
                  initialVerse={initialVerse}
                  translationId={translationId}
                  getChapter={getChapter}
                  onSelectionChange={setSelection}
                />
              ) : null}
            </div>

            {isDesktop && companionOpen && (
              <BibleCompanion
                bookId={selectedBook.id}
                bookName={selectedBook.displayName}
                chapter={selectedChapter}
                translationLabel={translationLabel}
                selectedVerses={selection?.verses ?? []}
                onClose={() => setCompanionOpen(false)}
              />
            )}
          </div>

          {!isDesktop && (
            <Sheet open={companionOpen} onOpenChange={setCompanionOpen}>
              <SheetContent className="bible-companion-sheet" showHandle>
                <SheetTitle className="sr-only">
                  {t('bible.companion', 'Compagnon d’étude')}
                </SheetTitle>
                <BibleCompanion
                  bookId={selectedBook.id}
                  bookName={selectedBook.displayName}
                  chapter={selectedChapter}
                  translationLabel={translationLabel}
                  selectedVerses={selection?.verses ?? []}
                  onClose={() => setCompanionOpen(false)}
                />
              </SheetContent>
            </Sheet>
          )}
        </div>
      )}
    </FullScreenPage>
  );
}
