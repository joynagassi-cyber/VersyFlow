import { goBackSafely } from '@/lib/navigation';
/**
 * Memorization Session Screen
 * Drives a MemorizationSessionEngine from URL params with full deterministic
 * FSRS-5 state hydration (`initialRecords`), `ReviewLogEntry` persistence,
 * live interval hints, and adaptive notification sync.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Cancel01Icon as X,
  ArrowLeft01Icon as ArrowLeft,
  ArrowRight01Icon as ArrowRight,
  CheckmarkCircle01Icon as CheckCircle,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { bibleBookName } from '@/lib/bible-book-name';
import { cn } from '@/lib/utils';
import { resolveBibleTextSource } from '@/services/bible-text-service';
import { getFsrsEngine } from '@/services/fsrs-factory';
import {
  createLocalBibleRepository,
  createWorkspaceEngine,
  Rating,
  type MemorizationSessionEngine,
} from '@/services/memorization-session-service';
import { resolveBookIdFromText as resolveBookId } from '@/services/memorization-session-service';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { buildRatingPreviews } from '@/domains/fsrs';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useSettingsStore } from '@/store/settings-store';
import {
  getMemorizationRepository,
  getSyncUserIdProvider,
} from '@/infrastructure/repository/mode-repositories';
import { withRecordMutationLock } from '@/services/local-memorization-service';
import {
  fsrsRatingToString,
  mergeAppliedAttempts,
  type MemorizationRecord,
  type ReviewLogEntry,
} from '@/domains/memorization/entities';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import { MemorizationSessionSkeleton } from '@/components/ui/ScreenSkeletons';

const resolveUserId = async (): Promise<string | null> =>
  getSyncUserIdProvider().resolveUserId();

function parseReference(reference: string) {
  const match = reference.match(/^(.+?)\s*(\d+)(?::(\d+)(?:-(\d+))?)?$/i);
  if (!match) return null;
  const bookId = resolveBookId(match[1]);
  if (!bookId) return null;
  const chapter = parseInt(match[2], 10);
  const verseStart = match[3] ? parseInt(match[3], 10) : 1;
  const verseEnd = match[4] ? parseInt(match[4], 10) : verseStart;
  return { bookId, chapter, verseStart, verseEnd };
}

export default function MemorizationSession() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const lang = i18n.resolvedLanguage || i18n.language;
  const strategyParam = params.get('strategy');
  const { activeProfile } = useActiveProfile();

  const [engine, setEngine] = useState<MemorizationSessionEngine | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState('');
  const [progress, setProgress] = useState(0);
  const [complete, setComplete] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [rated, setRated] = useState(false);
  const [lastScheduledDays, setLastScheduledDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const pendingRatingRef = useRef(
    new Map<
      number,
      {
        record: MemorizationRecord;
        rating: Rating;
        priorStability: number;
        priorDifficulty: number;
        answeredAt: number;
        recordSaved: boolean;
        logSaved: boolean;
      }
    >(),
  );

  const bookIdParam = params.get('bookId') ?? '';
  const chapterParam = parseInt(params.get('chapter') ?? '0', 10);
  const verseStartParam = parseInt(params.get('verseStart') ?? params.get('verse') ?? '0', 10);
  const verseEndParam = parseInt(params.get('verseEnd') ?? '0', 10);
  const refParam = params.get('reference') ?? '';
  const translationId =
    params.get('translationId') ??
    (useSettingsStore.getState().bibleTranslation || 'lsg');
  const learnerProfileId = params.get('learnerProfileId') || activeProfile?.id || 'default';

  const initParsed = refParam && !bookIdParam ? parseReference(refParam) : null;
  const bookId = bookIdParam || initParsed?.bookId || '';
  const chapter = chapterParam || initParsed?.chapter || 0;
  const verseStart = verseStartParam || initParsed?.verseStart || 0;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setEngine(null);
    setRevealed(false);
    setRated(false);
    setLastScheduledDays(null);

    let resolvedBook = bookIdParam;
    let resolvedChapter = chapterParam;
    let resolvedStart = verseStartParam;
    let resolvedEnd = verseEndParam || resolvedStart;
    if (!resolvedBook && refParam) {
      const parsed = parseReference(refParam);
      if (parsed) {
        resolvedBook = parsed.bookId;
        resolvedChapter = parsed.chapter;
        resolvedStart = parsed.verseStart;
        resolvedEnd = parsed.verseEnd;
      }
    }

    if (!resolvedBook || !resolvedChapter || !resolvedStart) {
      setError(tRef.current('errors.verseNotFound'));
      setLoading(false);
      return;
    }

    async function init() {
      pendingRatingRef.current.clear();
      try {
        const source = await resolveBibleTextSource(translationId);
        const bibleRepo = createLocalBibleRepository(source);
        const fsrsEngine = getFsrsEngine();
        const memorizationEngine = createWorkspaceEngine(bibleRepo, fsrsEngine);
        const service = getMemorizationService(learnerProfileId);

        // Hydrate existing records so prior FSRS stability, favorites, and createdAt are preserved
        const initialRecords: MemorizationRecord[] = [];
        const finalEnd = resolvedEnd || resolvedStart;
        for (let v = resolvedStart; v <= finalEnd; v++) {
          const existing = await service
            .getMemorizedRecord(resolvedBook, resolvedChapter, v, translationId, learnerProfileId)
            .catch(() => null);
          if (existing) {
            initialRecords.push(existing);
          }
        }

        await memorizationEngine.startPassage(
          {
            bookId: resolvedBook,
            chapter: resolvedChapter,
            verseStart: resolvedStart,
            verseEnd: finalEnd,
            translationId,
            learnerProfileId,
          },
          { initialRecords },
        );
        if (cancelled) return;

        setEngine(memorizationEngine);
        setReference(
          refParam ||
            `${bibleBookName(resolvedBook, lang)} ${resolvedChapter}:${resolvedStart}${
              finalEnd !== resolvedStart ? `-${finalEnd}` : ''
            }`,
        );
        setProgress(memorizationEngine.getProgress());
        setComplete(memorizationEngine.isComplete());

        eventBus.emit({
          id: crypto.randomUUID(),
          type: DomainEventTypes.MEMORIZATION_STARTED,
          timestamp: Date.now(),
          payload: {
            recordId: `${resolvedBook}:${resolvedChapter}:${resolvedStart}:${translationId}`,
            bookId: resolvedBook,
            chapterNumber: resolvedChapter,
            verseNumber: resolvedStart,
            translationId,
          },
        });
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [
    bookIdParam,
    chapterParam,
    verseStartParam,
    verseEndParam,
    refParam,
    translationId,
    learnerProfileId,
    attempt,
    lang,
  ]);

  const refresh = useCallback(() => {
    if (!engine) return;
    setProgress(engine.getProgress());
    setComplete(engine.isComplete());
  }, [engine]);

  const persistRecord = useCallback(
    async (record: MemorizationRecord) => {
      const userId = await resolveUserId();
      if (!userId) {
        console.warn('[MemorizationSession] no user session; record not persisted');
        return;
      }
      const displayRef =
        record.bibleVerseReference && record.bibleVerseReference.includes(':')
          ? record.bibleVerseReference
          : `${bibleBookName(record.bookId, lang)} ${record.chapterNumber}:${record.verseNumber}`;

      const repo = getMemorizationRepository();
      const canonicalId =
        typeof repo.computeId === 'function'
          ? repo.computeId(userId, {
              bookId: record.bookId,
              chapterNumber: record.chapterNumber,
              verseNumber: record.verseNumber,
              endVerse: undefined,
              translationId: record.translationId,
            })
          : `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;

      await withRecordMutationLock(`${userId}:${canonicalId}`, async () => {
        const liveExisting =
          typeof repo.getById === 'function'
            ? await repo.getById(userId, canonicalId).catch(() => null)
            : null;
        const mergedAttempts = mergeAppliedAttempts(
          liveExisting?.appliedAttempts,
          record.appliedAttempts,
        );

        await repo.upsert(userId, {
          bookId: record.bookId,
          chapterNumber: record.chapterNumber,
          verseNumber: record.verseNumber,
          endVerse: undefined,
          translationId: record.translationId,
          bibleVerseReference: displayRef,
          bibleVerseText: record.bibleVerseText,
          verseTexts: [record.bibleVerseText],
          status: record.status,
          fsrsState: record.fsrsState,
          nextReviewAt: record.nextReviewAt,
          createdAt: record.createdAt,
          lastReviewedAt: record.lastReviewedAt,
          reviewCount: record.reviewCount,
          totalReviewMinutes: record.totalReviewMinutes,
          wordPerformance: record.wordPerformance,
          favorite: record.favorite,
          tags: record.tags,
          targetId: record.targetId,
          targetType: 'single-verse',
          ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
        });
      });
    },
    [lang],
  );

  const persistPendingRating = useCallback(
    async (state: {
      record: MemorizationRecord;
      rating: Rating;
      priorStability: number;
      priorDifficulty: number;
      answeredAt: number;
      recordSaved: boolean;
      logSaved: boolean;
    }) => {
      const userId = await resolveUserId();
      if (!userId) {
        throw new Error('[MemorizationSession] no user session; rating not persisted');
      }

      if (!state.recordSaved) {
        await persistRecord(state.record);
        state.recordSaved = true;
      }

      const service = getMemorizationService(learnerProfileId);
      if (typeof (service as { saveReviewLog?: unknown }).saveReviewLog === 'function') {
        if (!state.logSaved) {
          const canonicalId = getMemorizationRepository().computeId(userId, {
            bookId: state.record.bookId,
            chapterNumber: state.record.chapterNumber,
            verseNumber: state.record.verseNumber,
            endVerse: undefined,
            translationId: state.record.translationId,
          });
          const logEntry: Omit<ReviewLogEntry, 'id'> = {
            memorizationRecordId: canonicalId,
            answeredAt: state.answeredAt,
            rating: fsrsRatingToString(state.rating),
            actualInterval: state.record.fsrsState.elapsedDays ?? null,
            predictedInterval: state.record.fsrsState.nextInterval ?? 0,
            stabilityBefore: state.priorStability,
            stabilityAfter: state.record.fsrsState.stability,
            difficultyBefore: state.priorDifficulty,
            difficultyAfter: state.record.fsrsState.difficulty,
            wordPerformance: [],
          };
          // Never swallow review_log write failures: surface `saveError` and allow idempotent retry
          await service.saveReviewLog(logEntry, learnerProfileId);
          state.logSaved = true;
        }
      } else {
        state.logSaved = true;
      }

      if (streakService && typeof streakService.incrementStreak === 'function') {
        void streakService.incrementStreak().catch(() => {});
      }
      notifyPracticeCompleted(lang);
    },
    [lang, learnerProfileId, persistRecord],
  );

  const persistAllRecords = useCallback(
    async (records: MemorizationRecord[]) => {
      for (const record of records) {
        await persistRecord(record);
      }
    },
    [persistRecord],
  );

  const verseData = engine ? engine.getCurrentVerseData() : null;
  const activeExistingRecord = useMemo(() => {
    if (!engine || !verseData) return null;
    return (
      engine
        .getRecords()
        .find(
          (r) =>
            r.bookId === verseData.bookId &&
            r.chapterNumber === verseData.chapter &&
            r.verseNumber === verseData.verse &&
            r.translationId === verseData.translationId,
        ) ?? null
    );
  }, [engine, verseData, rated]);

  const previews = useMemo(
    () =>
      buildRatingPreviews(activeExistingRecord?.fsrsState, {
        locale: lang,
        modality: 'flashcard',
      }),
    [activeExistingRecord?.fsrsState, lang],
  );

  if (loading) {
    return (
      <FullScreenPage title={t('session.memorizing', 'Mémorisation')} backPath="/tabs/home" showBack={false} column="narrow">
        <div className="flex w-full flex-col items-center justify-center py-10">
          <MemorizationSessionSkeleton label={t('session.startingPassage', 'Démarrage du passage...')} />
          <p className="mt-3 text-sm text-text-tertiary">
            {t('session.startingPassage', 'Démarrage du passage...')}
          </p>
        </div>
      </FullScreenPage>
    );
  }

  if (error) {
    return (
      <FullScreenPage title={t('session.memorizing', 'Mémorisation')} backPath="/tabs/home" column="narrow">
        <div className="flex flex-col items-center py-16 text-center">
          <p role="alert" className="text-base text-text-secondary">{t('practice.passageUnavailableHint')}</p>
          <Button className="mt-6 min-h-12" variant="secondary" onClick={() => bookId && chapter && verseStart ? setAttempt(value => value + 1) : navigate('/bible/explorer')}>
            {t(bookId && chapter && verseStart ? 'common.retry' : 'editorial.choosePassage')}
          </Button>
        </div>
      </FullScreenPage>
    );
  }

  if (!engine) return null;
  const totalVerses = engine.getTotalVerses();
  const currentIndex = engine.getCurrentVerseIndex();

  const closeSession = async () => {
    await persistAllRecords(engine.getRecords());
    eventBus.emit({
      id: crypto.randomUUID(),
      type: DomainEventTypes.SESSION_ABANDONED,
      timestamp: Date.now(),
      payload: {
        recordId: `${bookId}:${chapter}:${verseStart}:${translationId}`,
        elapsedMs:
          Date.now() -
          ((engine as unknown as { getState?: () => { startedAt?: number } }).getState?.()
            ?.startedAt ?? Date.now()),
        wordsRevealed: engine.getCurrentVerseIndex() + 1,
        totalWords: engine.getTotalVerses(),
        abandonedByClose: true,
      },
    });
    engine.abandon();
    goBackSafely(navigate);
  };

  const rateVerse = async (rating: Rating) => {
    let pendingState = pendingRatingRef.current.get(currentIndex);
    if (!pendingState) {
      const priorStability = activeExistingRecord?.fsrsState?.stability ?? 0;
      const priorDifficulty = activeExistingRecord?.fsrsState?.difficulty ?? 0;
      const record = await engine.rateCurrentVerse(rating);
      if (!record) return;
      pendingState = {
        record,
        rating,
        priorStability,
        priorDifficulty,
        answeredAt: Date.now(),
        recordSaved: false,
        logSaved: false,
      };
      pendingRatingRef.current.set(currentIndex, pendingState);
    }

    await persistPendingRating(pendingState);
    pendingRatingRef.current.delete(currentIndex);
    setLastScheduledDays(pendingState.record.fsrsState.nextInterval ?? 0);
    setRated(true);
    refresh();
  };

  const proceedSession = async () => {
    await persistAllRecords(engine.getRecords());
    setRevealed(false);
    setRated(false);
    engine.nextVerse();
    refresh();
    if (engine.isComplete()) {
      navigate('/memorization/confirm', {
        state: {
          reference,
          strategy: strategyParam,
          scheduledDays: lastScheduledDays ?? undefined,
        },
      });
    }
  };

  const run = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setSaveError(false);
    try {
      await operation();
    } catch {
      setSaveError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FullScreenPage
      title={t('session.memorizing', 'Mémorisation')}
      showBack={false}
      column="narrow"
      right={
        <button
          disabled={busy}
          onClick={() => {
            void run(closeSession);
          }}
          className="touch-target flex min-h-12 items-center gap-2 text-sm text-text-secondary"
        >
          <DuoIcon icon={X} size={16} />
          {t('common.close', 'Fermer')}
        </button>
      }
    >
      {/* Reference + progress */}
      <div className="mx-auto mb-8 max-w-prose pt-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {t('session.verseReference', 'Référence du verset')}
        </p>
        <p className="font-serif text-3xl text-text-primary">{reference}</p>
        <p className="mt-1 text-sm text-text-secondary">
          {t('session.verseOf', { current: currentIndex + 1, total: totalVerses })}
        </p>
      </div>

      <section className="mx-auto max-w-prose border-y border-border py-8">
        <p className="mb-6 text-base leading-relaxed text-text-secondary">
          {t('journey.recallBeforeReveal')}
        </p>
        {revealed && (
          <blockquote
            id="session-answer"
            className="mb-6 font-serif text-2xl leading-relaxed text-text-primary"
          >
            {verseData?.text}
          </blockquote>
        )}
        <Button
          variant={revealed ? 'outline' : 'default'}
          className="min-h-12"
          aria-expanded={revealed}
          aria-controls="session-answer"
          onClick={() => setRevealed((value) => !value)}
        >
          {t(revealed ? 'journey.hideText' : 'journey.showText')}
        </Button>
      </section>
      {saveError && (
        <p role="alert" className="mx-auto mt-6 max-w-prose text-base text-error">
          {t('practice.ratingSaveError')}
        </p>
      )}

      {/* Rating buttons */}
      <fieldset
        disabled={busy || !revealed || rated}
        className="mx-auto mt-8 grid max-w-prose grid-cols-2 gap-3 sm:grid-cols-4 disabled:opacity-60"
      >
        <legend className="mb-4 text-base text-text-secondary">
          {t('journey.rateAfterReveal')}
        </legend>
        {(
          [
            {
              rating: Rating.AGAIN,
              label: t('session.ratingAgain', 'À revoir'),
              hint: previews[Rating.AGAIN].intervalText,
              cls: 'bg-transparent',
            },
            {
              rating: Rating.HARD,
              label: t('session.ratingHard', 'Difficile'),
              hint: previews[Rating.HARD].intervalText,
              cls: 'bg-transparent',
            },
            {
              rating: Rating.GOOD,
              label: t('session.ratingGood', 'Bon'),
              hint: previews[Rating.GOOD].intervalText,
              cls: 'bg-transparent',
            },
            {
              rating: Rating.EASY,
              label: t('session.ratingEasy', 'Facile'),
              hint: previews[Rating.EASY].intervalText,
              cls: 'bg-transparent',
            },
          ] as const
        ).map(({ rating, label, hint, cls }) => (
          <button
            key={rating}
            aria-label={label}
            onClick={() => {
              void run(() => rateVerse(rating));
            }}
            className={cn(
              'touch-target flex min-h-12 flex-col items-center justify-center rounded-sm border border-border px-2 py-2.5 text-sm font-medium text-text-primary',
              cls,
            )}
          >
            <span>{label}</span>
            <span aria-hidden="true" className="mt-0.5 text-xs text-text-muted tabular-nums">
              {hint}
            </span>
          </button>
        ))}
      </fieldset>

      {/* Navigation */}
      <div className="mt-5 flex gap-3">
        <Button
          variant="outline"
          className="flex-1"
          disabled={currentIndex === 0 || busy}
          onClick={() => {
            setRevealed(false);
            setRated(false);
            engine.prevVerse();
            refresh();
          }}
        >
          <DuoIcon icon={ArrowLeft} size={16} className="directional" />
          {t('session.goBack', 'Retour')}
        </Button>
        <Button
          className="flex-1"
          disabled={!rated || busy}
          aria-describedby="session-continue-hint"
          onClick={() => {
            void run(proceedSession);
          }}
        >
          {t('session.proceed', 'Continuer')}
          <DuoIcon icon={ArrowRight} size={16} className="directional" />
        </Button>
      </div>

      <p id="session-continue-hint" className="mt-3 text-sm text-text-secondary">
        {t('journey.continueHint')}
      </p>

      {complete && (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-success-light p-4 text-success">
          <DuoIcon icon={CheckCircle} size={20} />
          <span className="text-base font-semibold">
            {t('session.passageComplete', 'Passage terminé!')}
          </span>
        </div>
      )}

      {/* Progress bar */}
      <div className="mt-5">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-tint">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </FullScreenPage>
  );
}
