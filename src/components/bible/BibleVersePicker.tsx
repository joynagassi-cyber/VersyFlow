import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BibleChapterData } from '@/domains/bible/repository-local';
import { BibleChapterHeading } from './BibleChapterHeading';
import { BibleReaderSkeleton } from '@/components/ui/ScreenSkeletons';

interface Props {
  bookId: string;
  bookName: string;
  chapter: number;
  translation: string;
  getChapter: (bookId: string, chapter: number) => Promise<BibleChapterData | null>;
  onChoose: (verse: number) => void;
}

/** Choose among actual verse numbers, not a guessed 1…N range. */
export default function BibleVersePicker({
  bookId,
  bookName,
  chapter,
  translation,
  getChapter,
  onChoose,
}: Props) {
  const { t } = useTranslation();
  const [data, setData] = useState<BibleChapterData | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(undefined);
    setFailed(false);
    void getChapter(bookId, chapter)
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, getChapter, attempt]);

  if (!failed && data === undefined)
    return (
      <BibleReaderSkeleton
        bookName={bookName}
        chapter={chapter}
        translation={translation}
        label={t('reader.loadingPassage', { book: bookName, chapter })}
      />
    );
  return (
    <section className="mx-auto max-w-prose py-8">
      <BibleChapterHeading bookName={bookName} chapter={chapter} translation={translation} />
      {failed || !data?.verses.length ? (
        <div role="alert">
          <p className="text-text-secondary">{t('reader.chapterReadError')}</p>
          <button
            type="button"
            className="touch-target mt-4 min-h-12 text-primary underline underline-offset-4"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t('common.retry')}
          </button>
        </div>
      ) : (
        <>
          <h2 className="mb-3 font-serif text-2xl text-text-primary">{t('reader.chooseVerse')}</h2>
          <p className="mb-6 text-sm leading-relaxed text-text-secondary">
            {t('reader.chooseVerseHint')}
          </p>
          <div className="grid grid-cols-4 gap-3 pb-12 sm:grid-cols-6">
            {data.verses.map((verse) => (
              <button
                type="button"
                key={verse.number}
                aria-label={t('reader.openVerse', { verse: verse.number })}
                className="touch-target flex min-h-12 items-center justify-center border-b border-border py-3 text-base text-text-primary hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => onChoose(verse.number)}
              >
                {verse.number}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
