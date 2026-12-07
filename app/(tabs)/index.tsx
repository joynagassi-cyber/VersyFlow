import { formatLocaleInteger } from '@/i18n/number-format';
import { useScriptTextFonts } from '@/hooks/useScriptTextFonts';
import { DEFAULT_BIBLE_TRANSLATIONS } from '@/domains/bible/registry';
import { formatCalendarDate } from '@/i18n/calendar-format';
import { normalizeLocaleCode } from '@/domains/i18n/config';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonLines } from '@/components/ui/Skeleton';
import { WeekCalendar, localDayKey } from '@/components/home/WeekCalendar';
import { useHomeOverview } from '@/hooks/useHomeOverview';
export {
  resolveDailyCardVisual,
  formatStreakDaysLabel,
  formatLastSevenDaysAria,
} from './memorization';

/** Reference: supplied V2 Accueil, mobile + desktop. No sample numbers copied. */
export default function HomeScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { status, records, due, logs, activeProfile, retry } =
    useHomeOverview();
  const locale = normalizeLocaleCode(i18n.resolvedLanguage || i18n.language);
  const now = new Date();
  const recent = records.slice(0, 3);
  const passage = due[0] ?? recent[0];
  const passageFontStyle = useScriptTextFonts(passage?.bibleVerseText ?? '',
    DEFAULT_BIBLE_TRANSLATIONS.find(item => item.id === passage?.translationId)?.language);
  const reviewedToday = new Set(
    logs
      .filter((log) => localDayKey(log.answeredAt) === localDayKey(now))
      .map((log) => log.memorizationRecordId),
  ).size;
  const practice = () =>
    passage?.bookId && passage.chapterNumber
      ? navigate(
          `/memorization/workspace?bookId=${encodeURIComponent(passage.bookId)}&chapter=${passage.chapterNumber}&verse=${passage.verseNumber}&translationId=${encodeURIComponent(passage.translationId || 'lsg')}`,
        )
      : navigate('/bible/explorer');
  return (
    <div className="home-editorial h-full overflow-y-auto bg-background">
      <div className="screen-column mx-auto w-full max-w-6xl px-5 py-7 md:px-10 md:py-10">
        <header className="mb-7 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="!font-sans !text-xs font-semibold uppercase tracking-widest text-text-secondary">
              {formatCalendarDate(now, locale, 'dayMonthWeekday')}
            </p>
            <h1 className="display-title mt-2 break-words !font-sans !text-3xl !font-semibold tracking-tight text-text-primary md:text-4xl">
              {t('home.greeting', 'Bonjour')}
              {activeProfile?.displayName
                ? `, ${activeProfile.displayName}`
                : ''}
            </h1>
          </div>
          <button
            onClick={() => navigate('/profile/select')}
            aria-label={t('nav.profile', 'Profil')}
            className="touch-target flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-sm font-semibold text-text-primary"
          >
            {activeProfile?.displayName
              ?.trim()
              .split(/\s+/)
              .map((name) => name[0])
              .slice(0, 2)
              .join('')
              .toUpperCase() || '—'}
          </button>
        </header>
        {status === 'loading' ? (
          <div role="status" aria-busy="true" className="space-y-6">
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-36 w-full rounded-2xl" />
            <SkeletonLines lines={5} />
          </div>
        ) : status === 'error' ? (
          <EmptyState
            tone="inline"
            title={t('editorial.loadError')}
            description={t('editorial.localErrorHint')}
            actionLabel={t('common.retry')}
            onAction={retry}
          />
        ) : (
          <>
            <WeekCalendar
              events={logs.map((log) => ({ at: log.answeredAt }))}
            />
            <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
              <div className="min-w-0 space-y-7">
                <section
                  className="home-passage-editorial border-y border-border py-8 text-text-primary md:py-10"
                  aria-labelledby="home-passage"
                >
                  <h2
                    id="home-passage"
                    className="!font-sans !text-xs font-semibold uppercase tracking-widest opacity-75"
                  >
                    {t('homeDesign.now')}
                  </h2>
                  {passage ? (
                    <>
                      <blockquote dir="auto" style={passageFontStyle} className="my-5 max-w-prose font-serif text-2xl leading-snug md:text-4xl">
                        {passage.bibleVerseText}
                      </blockquote>
                      <p dir="auto" className="mb-6 text-sm opacity-75">
                        {passage.bibleVerseReference ||
                          `${passage.bookId} ${passage.chapterNumber}:${passage.verseNumber}`}
                      </p>
                      <Button
                        className="min-h-12 rounded-xl"
                        onClick={practice}
                      >
                        {t('homeDesign.practicePassage')}
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="my-5 font-serif text-2xl leading-relaxed">
                        {t('editorial.firstPassage')}
                      </p>
                      <p dir="auto" className="mb-6 text-sm opacity-75">
                        {t('editorial.firstPassageHint')}
                      </p>
                      <Button
                        className="min-h-12 rounded-xl"
                        onClick={() => navigate('/bible/explorer')}
                      >
                        {t('editorial.choosePassage')}
                      </Button>
                    </>
                  )}
                </section>
                <section aria-labelledby="home-recent">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2
                      id="home-recent"
                      className="!font-sans !text-xs font-semibold uppercase tracking-widest text-text-secondary"
                    >
                      {t('homeDesign.resume')}
                    </h2>
                    <button
                      className="touch-target text-sm text-text-primary underline underline-offset-4"
                      onClick={() => navigate('/tabs/memorization')}
                    >
                      {t('shell.memorization')}
                    </button>
                  </div>
                  {recent.length ? (
                    <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-5">
                      {recent.map((record) => (
                        <li key={record.id}>
                          <button
                            onClick={() =>
                              navigate(
                                `/memorization/workspace?bookId=${encodeURIComponent(record.bookId)}&chapter=${record.chapterNumber}&verse=${record.verseNumber}&translationId=${encodeURIComponent(record.translationId || 'lsg')}`,
                              )
                            }
                            className="touch-target flex w-full items-center justify-between gap-4 px-5 py-4 text-start"
                          >
                            <span className="min-w-0">
                              <span className="block text-base font-semibold text-text-primary">
                                {record.bibleVerseReference ||
                                  `${record.bookId} ${record.chapterNumber}:${record.verseNumber}`}
                              </span>
                              <span className="mt-1 block text-xs text-text-secondary">
                                {record.lastReviewedAt
                                  ? new Date(
                                      record.lastReviewedAt,
                                    ).toLocaleDateString(locale)
                                  : t('homeDesign.notReviewed')}
                              </span>
                            </span>
                            <span
                              aria-hidden="true"
                              className="text-text-secondary"
                            >
                              →
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="border-t border-border py-5 text-sm text-text-secondary">
                      {t('homeDesign.noRecent')}
                    </p>
                  )}
                </section>
              </div>
              <aside className="space-y-5" aria-label={t('homeDesign.today')}>
                <section className="rounded-2xl border border-border bg-surface p-6">
                  <h2 className="!font-sans !text-xs font-semibold uppercase tracking-widest text-text-secondary">
                    {t('homeDesign.today')}
                  </h2>
                  <p className="my-4 text-5xl font-semibold tabular-nums text-text-primary">
                    {formatLocaleInteger(due.length, locale)}
                  </p>
                  <p className="mb-5 text-sm text-text-secondary">
                    {t('homeDesign.remaining')}
                  </p>
                  {due.length > 0 ? (
                    <Button
                      variant="outline"
                      className="min-h-12 w-full rounded-xl"
                      onClick={() => navigate('/review/queue')}
                    >
                      {t('review.startReview')}
                    </Button>
                  ) : (
                    <p className="text-sm text-text-secondary">
                      {t('homeDesign.upToDate')}
                    </p>
                  )}
                  <p className="mt-4 border-t border-border pt-4 text-xs text-text-secondary">
                    {t('homeDesign.reviewedToday', { count: reviewedToday })}
                  </p>
                </section>
                <button
                  onClick={() => navigate('/family/home')}
                  className="touch-target w-full rounded-2xl border border-border bg-surface p-6 text-start"
                >
                  <span className="block text-base font-semibold text-text-primary">
                    {t('family.contextFamily', 'Ma famille')}
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed text-text-secondary">
                    {t('homeDesign.familyLink')}
                  </span>
                </button>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
