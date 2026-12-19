import { useTranslation } from 'react-i18next';

/** The same real heading stays in place while chapter text is fetched. */
export function BibleChapterHeading({
  bookName,
  chapter,
  translation,
  showBookTitle = true,
  compact = false,
}: {
  bookName?: string;
  chapter?: number;
  translation?: string;
  showBookTitle?: boolean;
  /** Garde le titre dans l'arbre accessible sans le répéter sous l'en-tête. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <header className={compact ? 'mb-4' : 'mb-8 border-b border-border pb-6'}>
      {translation && (
        <p
          className={
            compact
              ? 'sr-only'
              : 'mb-5 text-xs font-medium tracking-widest text-text-secondary'
          }
        >
          {translation.toUpperCase()}
        </p>
      )}
      {bookName && showBookTitle && (
        <h2
          className={
            compact
              ? 'sr-only'
              : 'break-words font-serif !text-4xl font-normal leading-tight text-text-primary md:!text-5xl'
          }
        >
          {bookName}
        </h2>
      )}
      {chapter != null && (
        <p
          className={
            compact
              ? 'flex flex-wrap items-baseline gap-x-2 font-serif text-base text-text-secondary'
              : 'mt-4 flex flex-wrap items-baseline gap-x-2 font-serif text-xl text-text-secondary'
          }
        >
          {!showBookTitle && bookName && <span>{bookName} ·</span>}
          <span>{t('bible.chapter', 'Chapitre')}</span>
          <span className="chapter-number tabular-nums">{chapter}</span>
        </p>
      )}
    </header>
  );
}
