import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normalizeLocaleCode } from '@/domains/i18n/config';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { isImageTheme, themeLandscapeUrl } from '@/theme/theme-catalog';
import { PHOTO_THEMES } from '@/theme/photo-themes.generated';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonLines } from '@/components/ui/Skeleton';

export function resolveDailyCardVisual(
  colorThemeId: string | null | undefined,
  themeMode: 'light' | 'dark' | 'system',
): string {
  // 1. Si l'utilisateur a choisi un thème image valide (photo ou illustration), on le respecte.
  if (isImageTheme(colorThemeId) && colorThemeId !== 'obj-miroir') {
    return themeLandscapeUrl(colorThemeId!);
  }
  // 2. Si des photos locales sont importées dans le catalogue, on privilégie une vraie photo.
  if (PHOTO_THEMES.length > 0) {
    const preferred =
      themeMode === 'dark'
        ? (PHOTO_THEMES.find(
            (p) => p.id.includes('cervin') || p.id.includes('falaise'),
          ) ?? PHOTO_THEMES[0])
        : PHOTO_THEMES[0];
    return themeLandscapeUrl(preferred.id);
  }
  // 3. Repli local garanti existant (sans URL 404 quand colorThemeId vaut 'lumina' / 'rose'…).
  return themeLandscapeUrl(
    themeMode === 'dark' ? 'lum-ciel-etoile' : 'arc-cathedrale-lumiere',
  );
}

export function formatStreakDaysLabel(count: number, lang: string): string {
  const base = lang.split('-')[0].toLowerCase();
  if (base === 'en') {
    return `${count} consecutive ${count === 1 ? 'day' : 'days'}`;
  }
  // Français : 0 jour consécutif, 1 jour consécutif, 2 jours consécutifs.
  const plural = count > 1 ? 's' : '';
  return `${count} jour${plural} consécutif${plural}`;
}

export function formatLastSevenDaysAria(count: number, lang: string): string {
  const capped = Math.min(Math.max(0, count), 7);
  const base = lang.split('-')[0].toLowerCase();
  if (base === 'en') {
    return `${capped} ${capped === 1 ? 'day' : 'days'} out of the last 7`;
  }
  const plural = capped > 1 ? 's' : '';
  return `${capped} jour${plural} sur les 7 derniers`;
}

export default function MemorizationHomeScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';
  const [records, setRecords] = useState<MemorizationRecord[]>([]);
  const [due, setDue] = useState<MemorizationRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setRecords([]);
    setDue([]);
    const service = getMemorizationService(profileId);
    Promise.all([
      service.getAllMemorized(profileId),
      service.getDueRecords(profileId),
    ])
      .then(([all, pending]) => {
        if (cancelled) return;
        setRecords(
          [...all].sort(
            (a, b) =>
              (b.lastReviewedAt ?? b.createdAt) -
              (a.lastReviewedAt ?? a.createdAt),
          ),
        );
        setDue(pending);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, attempt]);

  const locale = normalizeLocaleCode(i18n.resolvedLanguage || i18n.language);
  const recent = records.slice(0, 3);
  const passage = recent[0];
  const openPassage = (record: MemorizationRecord) =>
    navigate(
      record.bookId && record.chapterNumber
        ? `/memorization/workspace?bookId=${encodeURIComponent(record.bookId)}&chapter=${record.chapterNumber}&verse=${record.verseNumber}&translationId=${encodeURIComponent(record.translationId || 'lsg')}`
        : '/bible/explorer',
    );

  return (
    <div className="screen-column h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-6 py-8 md:px-10 md:py-12">
        {/* Playbook §06 : date secondaire, un seul titre, puis le contenu. */}
        <header className="mb-8">
          <p className="section-label">
            {new Date().toLocaleDateString(locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          <h1 className="page-title mt-2 break-words !font-sans !text-3xl !font-semibold tracking-tight md:text-4xl">
            {t('shell.memorization', 'Mémorisation')}
          </h1>
          <p className="mt-4 max-w-prose text-base leading-relaxed text-text-secondary">
            {t('homeDesign.memoryIntro')}
          </p>
        </header>
        {/* Playbook §07 : attente et erreur distinctes du vrai état vide. */}
        {status === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="space-y-6"
          >
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-6 w-1/3" />
            <SkeletonLines lines={4} />
            <Skeleton className="h-12 w-1/2" />
          </div>
        ) : status === 'error' ? (
          <EmptyState
            tone="inline"
            title={t('editorial.loadError')}
            description={t('editorial.localErrorHint')}
            actionLabel={t('common.retry')}
            onAction={() => setAttempt((value) => value + 1)}
          />
        ) : records.length === 0 ? (
          <EmptyState
            tone="inline"
            title={t('editorial.firstPassage')}
            description={t('editorial.firstPassageHint')}
            actionLabel={t('editorial.choosePassage')}
            onAction={() => navigate('/bible/explorer')}
          />
        ) : (
          <>
            <section
              aria-labelledby="home-passage"
              className="border-y border-border py-10"
            >
              <p className="mb-4 text-sm text-text-secondary">
                {t('editorial.returnToPassage')}
              </p>
              <h2 id="home-passage" className="font-serif text-2xl">
                {passage.bibleVerseReference ||
                  `${passage.bookId} ${passage.chapterNumber}:${passage.verseNumber}`}
              </h2>
              <blockquote className="my-6 max-w-prose font-serif text-2xl leading-relaxed text-text-primary">
                {passage.bibleVerseText}
              </blockquote>
              <Button
                className="min-h-12 whitespace-normal"
                onClick={() =>
                  due.length > 0
                    ? navigate('/review/queue')
                    : openPassage(passage)
                }
              >
                {due.length > 0
                  ? t('review.startReview')
                  : t('homeDesign.practicePassage')}
              </Button>
            </section>
            <nav
              aria-label={t('homeDesign.memoryTools')}
              className="flex flex-wrap gap-3 border-t border-border py-6"
            >
              <Button
                variant="outline"
                onClick={() => navigate('/bible/explorer')}
              >
                {t('editorial.choosePassage')}
              </Button>
              <Button variant="ghost" onClick={() => navigate('/collections')}>
                {t('nav.collections')}
              </Button>
              <Button variant="ghost" onClick={() => navigate('/review/queue')}>
                {t('nav.review')}
              </Button>
            </nav>
            <section
              aria-labelledby="home-recent"
              className="border-t border-border pt-8"
            >
              <h2 id="home-recent" className="mb-4 font-serif text-xl">
                {t('home.recentVerses', 'Récemment mémorisés')}
              </h2>
              <ul className="divide-y divide-border">
                {recent.map((record) => (
                  <li key={record.id}>
                    <button
                      type="button"
                      className="touch-target w-full py-5 text-start"
                      onClick={() => openPassage(record)}
                    >
                      <span className="font-serif text-lg text-text-primary">
                        {record.bibleVerseReference ||
                          `${record.bookId} ${record.chapterNumber}:${record.verseNumber}`}
                      </span>
                      <span className="mt-2 block line-clamp-2 text-base leading-relaxed text-text-secondary">
                        {record.bibleVerseText}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="touch-target mt-4 text-sm text-primary underline underline-offset-4"
                onClick={() => navigate('/semantic')}
              >
                {t('home.notes', 'Notes & tags')}
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
