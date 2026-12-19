/** Scripture as an open editorial page. Chapter heading and subtle verse
 * references stay separate from selection/highlights, which keep their
 * existing keyboard and persistence contracts. */

import { useMemo } from 'react';
import { useScriptTextFonts } from '@/hooks/useScriptTextFonts';
import { DEFAULT_BIBLE_TRANSLATIONS } from '@/domains/bible/registry';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { BibleChapterHeading } from './BibleChapterHeading';
import { readerSectionsFor } from '@/domains/bible/reader-sections';
import type { BibleVerseData } from '@/domains/bible/repository-local';
import type { ChapterSemanticTags } from '@/hooks/useSemanticTags';
import { useHighlightStore, type HighlightState } from '@/store/highlight-store';
import VerseSemanticTags from '@/components/semantic/VerseSemanticTags';
import { useAppearanceStore } from '@/store/appearance-store';
import { resolveVerseLayout } from '@/theme/theme-fonts';

interface ManuscriptViewProps {
  bookId: string;
  bookName?: string;
  translationId?: string;
  /** Actual corpus language, independent of UI; useful for imported Han texts. */
  textLanguage?: string;
  chapter: number;
  verses: BibleVerseData[];
  /** Chapter semantic tags (verse → concepts), already locale-resolved. */
  tags?: ChapterSemanticTags | null;
  /** Versets sélectionnés (multi-sélection : appui = ajoute, second appui = retire). */
  selectedVerses: number[];
  arrivalVerse?: number | null;
  isArrivalChapter?: boolean;
  onToggleVerse: (verse: number) => void;
  /** Show per-verse concept chips in-flow for the selected verse (default true). */
  showSemanticTags?: boolean;
  embedded?: boolean;
  showBookTitle?: boolean;
  /** Compacte l'en-tête quand la page nomme déjà le livre. */
  compactHeading?: boolean;
}

export function ManuscriptView({
  bookId,
  bookName,
  translationId,
  textLanguage,
  chapter,
  verses,
  tags,
  selectedVerses,
  arrivalVerse,
  isArrivalChapter = false,
  onToggleVerse,
  showSemanticTags = true,
  embedded = false,
  showBookTitle = true,
  compactHeading = false,
}: ManuscriptViewProps) {
  const { t } = useTranslation();
  const verseLayoutPref = useAppearanceStore((s) => s.bibleVerseLayout);
  const verseLayout = resolveVerseLayout(verseLayoutPref, bookId);
  const showVerseNumbers = useAppearanceStore((s) => s.showVerseNumbers);
  const textFontStyle = useScriptTextFonts(
    verses.map((verse) => verse.text).join(' '),
    textLanguage ?? DEFAULT_BIBLE_TRANSLATIONS.find((item) => item.id === translationId)?.language,
  );

  const tagsByVerse = useMemo(
    () => new Map((tags?.entries ?? []).map((e) => [e.verse, e.concepts])),
    [tags],
  );

  // Les concepts s'affichent pour UN verset à la fois : celui qu'on vient de
  // toucher. En montrer une ligne par verset rendrait la sélection multiple
  // illisible.
  const focusVerse = selectedVerses.length === 1 ? selectedVerses[0] : null;
  const selectedConcepts = focusVerse != null ? (tagsByVerse.get(focusVerse) ?? []) : [];
  const selectedIsUser =
    focusVerse != null
      ? (tags?.entries.find((e) => e.verse === focusVerse)?.source ?? null) === 'user'
      : false;

  const marks = useHighlightStore((s: HighlightState) => s.marks);
  const selectedSet = useMemo(() => new Set(selectedVerses), [selectedVerses]);
  const sections = useMemo(
    () =>
      readerSectionsFor(
        bookId,
        chapter,
        verses.map((verse) => verse.number),
        translationId,
      ),
    [bookId, chapter, verses, translationId],
  );
  const verseIndex = useMemo(
    () => new Map(verses.map((verse, index) => [verse.number, index])),
    [verses],
  );

  if (verses.length === 0) {
    return (
      <p className="px-1 py-6 text-sm italic text-text-muted">
        {t('errors.verseNotFound', 'Verset non disponible dans cette traduction')}
      </p>
    );
  }

  return (
    <div className="mx-auto w-full">
      <article
        data-arrival-target={isArrivalChapter ? 'true' : undefined}
        data-reader-book={bookId}
        data-reader-chapter={chapter}
        className={cn(
          'reading-chapter mx-auto w-full max-w-prose py-8 md:py-12',
          embedded && 'border-b border-border',
        )}
      >
        {compactHeading && sections.some((section) => section.title) ? (
          <h2 className="reading-chapter-title">
            {bookName ?? bookId} {chapter}
          </h2>
        ) : (
          <BibleChapterHeading
            bookName={bookName}
            chapter={chapter}
            translation={translationId}
            showBookTitle={showBookTitle}
            compact={compactHeading}
          />
        )}
        <div
          dir="auto"
          style={textFontStyle}
          className={cn(
            'verse-flow !mt-0 !max-w-full !text-start text-text-primary',
            verseLayout === 'blocks' && 'verse-flow-blocks',
          )}
        >
          {sections.map((section) => {
            const sectionVerses = verses.filter(
              (verse) =>
                verse.number >= section.startVerse && verse.number <= section.endVerse,
            );
            if (sectionVerses.length === 0) return null;

            const starts = new Set(
              section.paragraphStarts?.length
                ? section.paragraphStarts
                : [sectionVerses[0].number],
            );
            const paragraphs: BibleVerseData[][] = [];
            for (const verse of sectionVerses) {
              if (paragraphs.length === 0 || starts.has(verse.number)) {
                paragraphs.push([]);
              }
              paragraphs[paragraphs.length - 1].push(verse);
            }

            const headingId = `reader-section-${bookId}-${chapter}-${section.startVerse}`;
            return (
              <section
                key={`${section.startVerse}-${section.endVerse}`}
                className="reading-section"
                aria-labelledby={section.title ? headingId : undefined}
              >
                {section.title && (
                  <h2 id={headingId} className="reading-section-title">
                    {section.title}
                  </h2>
                )}
                {section.reference && (
                  <p className="reading-section-reference">{section.reference}</p>
                )}
                {paragraphs.map((paragraph) => (
                  <p key={paragraph[0].number} className="reading-paragraph">
                    {paragraph.map((verse) => {
                      const i = verseIndex.get(verse.number) ?? 0;
                      const isSelected = selectedSet.has(verse.number);
                      const markColor = marks[`${bookId}:${chapter}:${verse.number}`];
                      const prevMarkColor =
                        i > 0
                          ? marks[`${bookId}:${chapter}:${verses[i - 1].number}`]
                          : undefined;
                      const nextMarkColor =
                        i < verses.length - 1
                          ? marks[`${bookId}:${chapter}:${verses[i + 1].number}`]
                          : undefined;
                      const sameAsPrev = markColor != null && prevMarkColor === markColor;
                      const sameAsNext = markColor != null && nextMarkColor === markColor;

                      return (
                        <span
                          key={verse.number}
                          className={cn(
                            'manuscript-verse',
                            arrivalVerse === verse.number &&
                              '!bg-primary/10 underline decoration-primary/40 decoration-2 underline-offset-4',
                            isSelected && 'is-selected',
                            markColor != null && 'is-highlighted',
                            i > 0 && verseLayout === 'flow' && !sameAsPrev && 'ms-1',
                          )}
                          // La couleur du lavis est lue par le CSS via cet attribut :
                          // aucune teinte n'est écrite en JavaScript.
                          data-hl={markColor ?? undefined}
                          data-hl-continued={sameAsPrev ? 'true' : undefined}
                          data-hl-continues={sameAsNext ? 'true' : undefined}
                          data-verse={verse.number}
                          data-arrival={arrivalVerse === verse.number ? 'true' : undefined}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          aria-label={`${t('bible.selectVerseAria', { n: verse.number })} : ${verse.text ?? ''}`}
                          onClick={() => onToggleVerse(verse.number)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              onToggleVerse(verse.number);
                            }
                          }}
                        >
                          {verse.text ? (
                            <>
                              {showVerseNumbers && (
                                <span
                                  className={cn(
                                    sameAsPrev &&
                                      verseLayout === 'flow' &&
                                      'verse-highlight-bridge',
                                  )}
                                >
                                  {sameAsPrev && verseLayout === 'flow' ? ' ' : null}
                                  <sup className="verse-flow-number" aria-hidden="true">
                                    {verse.number}
                                  </sup>
                                  {'\u00A0'}
                                </span>
                              )}
                              <span className="verse-highlight-text">
                                {verse.text}
                                {sameAsNext &&
                                verseLayout === 'flow' &&
                                !showVerseNumbers
                                  ? ' '
                                  : ''}
                              </span>
                            </>
                          ) : (
                            <em className="text-sm text-text-muted not-italic">
                              {t('bible.emptyVerse', 'Verset vide dans cette traduction')}
                            </em>
                          )}
                          {sameAsNext && verseLayout === 'flow' ? null : ' '}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </section>
            );
          })}
        </div>

        {/* Semantic concepts for the selected verse, in-flow */}
        {showSemanticTags && focusVerse != null && selectedConcepts.length > 0 && (
          <div className="mt-5 border-t border-[color:var(--color-divider)] pt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-text-muted">
              {t('semantic.concepts', 'Concepts')} · {t('bible.verse', 'Verset')} {focusVerse}
            </p>
            <VerseSemanticTags concepts={selectedConcepts} userSource={selectedIsUser} />
          </div>
        )}
      </article>
    </div>
  );
}

export default ManuscriptView;
