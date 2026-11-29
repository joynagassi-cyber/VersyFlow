import { goBackSafely } from '@/lib/navigation';
/**
 * Memorization Session Screen
 * Drives a MemorizationSessionEngine from URL params (passage or single
 * verse via `reference`). Tailwind + i18n + Lucide + Shadcn Button.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';import { useTranslation } from 'react-i18next';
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
import { createLocalBibleRepository, createWorkspaceEngine, Rating, type MemorizationSessionEngine } from '@/services/memorization-session-service';
import { resolveBookIdFromText as resolveBookId } from '@/services/memorization-session-service';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useSettingsStore } from '@/store/settings-store';
import { getMemorizationRepository, getSyncUserIdProvider } from '@/infrastructure/repository/mode-repositories';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { eventBus, DomainEventTypes } from '@/services/events-service';

import { MemorizationSessionSkeleton } from '@/components/ui/ScreenSkeletons';

/** Resolve the authenticated user id (or null when not signed in). */
const resolveUserId = async (): Promise<string | null> =>
  getSyncUserIdProvider().resolveUserId();

/** Parse a "Jean 3:16" / "Psalm 23" style reference into coordinates */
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
  // `?strategy=` vient de l'atelier de mémoire (`/memory/start`) : on l'accepte
  // ici pour que le choix d'exercice arrive jusqu'à la session, sans URL morte.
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
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const bookIdParam = params.get('bookId') ?? '';
  const chapterParam = parseInt(params.get('chapter') ?? '0', 10);
  const verseStartParam = parseInt(params.get('verseStart') ?? params.get('verse') ?? '0', 10);
  const verseEndParam = parseInt(params.get('verseEnd') ?? '0', 10);
  const refParam = params.get('reference') ?? '';
  // Translation: URL param wins; otherwise the user's persisted preference;
  // otherwise the registry default ('lsg'). No hardcoded default here.
  const translationId =
    params.get('translationId') ??
    (useSettingsStore.getState().bibleTranslation || 'lsg');
  // Prefer the active learner profile; fall back to URL param or 'default'.
  const learnerProfileId = params.get('learnerProfileId') || activeProfile?.id || 'default';

  // Coordinates resolved up-front for the abandon-callback payload (outside
  // the effect scope). Mirrors the resolution logic below.
  const initParsed = refParam && !bookIdParam ? parseReference(refParam) : null;
  const bookId = bookIdParam || initParsed?.bookId || '';
  const chapter = chapterParam || initParsed?.chapter || 0;
  const verseStart = verseStartParam || initParsed?.verseStart || 0;

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null); setEngine(null); setRevealed(false); setRated(false);

    // Resolve coordinates: explicit params, or fall back to `reference`
    let bookId = bookIdParam;
    let chapter = chapterParam;
    let verseStart = verseStartParam;
    let verseEnd = verseEndParam || verseStart;
    if (!bookId && refParam) {
      const parsed = parseReference(refParam);
      if (parsed) {
        bookId = parsed.bookId;
        chapter = parsed.chapter;
        verseStart = parsed.verseStart;
        verseEnd = parsed.verseEnd;
      }
    }

    if (!bookId || !chapter || !verseStart) {
      setError(t('errors.verseNotFound'));
      setLoading(false);
      return;
    }

    async function init() {
      try {
        // Résolution locale : le corpus est déjà dans le build ou il n'y est
        // pas. Il n'y a pas de « téléchargement » à mesurer — l'ancienne barre
        // restait à 0 % puis la session échouait.
        const source = await resolveBibleTextSource(translationId);
        const bibleRepo = createLocalBibleRepository(source);
        const fsrsEngine = getFsrsEngine();
        const memorizationEngine = createWorkspaceEngine(bibleRepo, fsrsEngine);

        await memorizationEngine.startPassage({
          bookId,
          chapter,
          verseStart,
          verseEnd: verseEnd || verseStart,
          translationId,
          learnerProfileId,
        });
        if (cancelled) return;

        setEngine(memorizationEngine);
        setReference(
          refParam ||
            `${bibleBookName(bookId, i18n.resolvedLanguage || i18n.language)} ${chapter}:${verseStart}${
              verseEnd !== verseStart ? `-${verseEnd}` : ''
            }`,
        );
        setProgress(memorizationEngine.getProgress());
        setComplete(memorizationEngine.isComplete());

        // Emit MEMORIZATION_STARTED once the passage is fully loaded.
        eventBus.emit({
          id: crypto.randomUUID(),
          type: DomainEventTypes.MEMORIZATION_STARTED,
          timestamp: Date.now(),
          payload: {
            recordId: `${bookId}:${chapter}:${verseStart}:${translationId}`,
            bookId,
            chapterNumber: chapter,
            verseNumber: verseStart,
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
}, [bookIdParam, chapterParam, verseStartParam, verseEndParam, refParam, translationId, learnerProfileId, attempt]);

  const refresh = useCallback(() => {
    if (!engine) return;
    setProgress(engine.getProgress());
    setComplete(engine.isComplete());
  }, [engine]);

  /**
   * Persist a single record to the memorization repository.
   *
   * The local repository is the single source of truth for persisted
   * memorization records. When there is no authenticated user session
   * (offline or signed-out), the record is intentionally NOT written:
   * the engine's in-memory array is the user's working state for that
   * session, and silently dropping it is a documented P0-B trade-off
   * (MMKV no longer holds SYNCED data; see the single-sync invariant).
   */
  const persistRecord = useCallback(
    async (record: MemorizationRecord) => {
      const userId = await resolveUserId();
      if (!userId) {
        console.warn('[MemorizationSession] no user session; record not persisted');
        return;
      }
      await getMemorizationRepository().upsert(userId, {
        bookId: record.bookId,
        chapterNumber: record.chapterNumber,
        verseNumber: record.verseNumber,
        endVerse: record.endVerse,
        translationId: record.translationId,
        bibleVerseReference: record.bibleVerseReference,
        bibleVerseText: record.bibleVerseText,
        verseTexts: record.verseTexts,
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
        targetType: record.targetType,
      });
    },
    [],
  );

  /** Persist every record the engine has produced in this session. */
  const persistAllRecords = useCallback(
    async (records: MemorizationRecord[]) => {
      for (const record of records) {
        await persistRecord(record);
      }
    },
    [persistRecord],
  );

  if (loading) {
    return (
      <FullScreenPage title={t('session.memorizing', 'Mémorisation')} backPath="/tabs/home" showBack={false}>
        <div className="flex w-full flex-col items-center justify-center py-10">
          <MemorizationSessionSkeleton label={t('session.startingPassage', 'Démarrage du passage...')} />
          {/* La barre de « téléchargement » n'avait pas de source de progrès :
              elle restait à 0 %, puis la session échouait. La résolution est
              locale et rapide ; le squelette dit déjà l'attente. */}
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
  const verseData = engine.getCurrentVerseData();
  const totalVerses = engine.getTotalVerses();
  const currentIndex = engine.getCurrentVerseIndex();

  const closeSession = async () => {
    await persistAllRecords(engine.getRecords());
    // Emit SESSION_ABANDONED before navigating away.
    eventBus.emit({
      id: crypto.randomUUID(),
      type: DomainEventTypes.SESSION_ABANDONED,
      timestamp: Date.now(),
      payload: {
        recordId: `${bookId}:${chapter}:${verseStart}:${translationId}`,
        // `getState` is a class-only member (not on the interface);
        // fall back to `Date.now()` when the engine is still idle so
        // the payload shape is stable.
        elapsedMs: Date.now() - ((engine as unknown as { getState?: () => { startedAt?: number } }).getState?.()?.startedAt ?? Date.now()),
        wordsRevealed: engine.getCurrentVerseIndex() + 1,
        totalWords: engine.getTotalVerses(),
        abandonedByClose: true,
      },
    });
    engine.abandon();
    goBackSafely(navigate);
  };

  const rateVerse = async (rating: Rating) => {
    // Persist the rated record BEFORE navigating — otherwise the
    // FSRS state (stability, nextReviewAt) is lost on unmount.
    const record = await engine.rateCurrentVerse(rating);
    if (record) await persistRecord(record);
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
      navigate('/memorization/confirm', { state: { reference, strategy: strategyParam } });
    }
  };

  const run = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setSaveError(false);
    try { await operation(); } catch { setSaveError(true); } finally { setBusy(false); }
  };

  return (
    <FullScreenPage
      title={t('session.memorizing', 'Mémorisation')}
      showBack={false}
      right={
        <button
          disabled={busy}
          onClick={() => { void run(closeSession); }}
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
        <p className="mb-6 text-base leading-relaxed text-text-secondary">{t('journey.recallBeforeReveal')}</p>
        {revealed && <blockquote id="session-answer" className="mb-6 font-serif text-2xl leading-relaxed text-text-primary">{verseData?.text}</blockquote>}
        <Button variant={revealed ? 'outline' : 'default'} className="min-h-12" aria-expanded={revealed} aria-controls="session-answer" onClick={() => setRevealed(value => !value)}>{t(revealed ? 'journey.hideText' : 'journey.showText')}</Button>
      </section>
      {saveError && <p role="alert" className="mx-auto mt-6 max-w-prose text-base text-error">{t('practice.ratingSaveError')}</p>}

      {/* Rating buttons */}
      <fieldset disabled={busy || !revealed || rated} className="mx-auto mt-8 grid max-w-prose grid-cols-2 gap-3 sm:grid-cols-4 disabled:opacity-60">
        <legend className="mb-4 text-base text-text-secondary">{t('journey.rateAfterReveal')}</legend>
        {(
          [
            { rating: Rating.AGAIN, label: t('session.ratingAgain', 'À revoir'), cls: 'bg-transparent' },
            { rating: Rating.HARD, label: t('session.ratingHard', 'Difficile'), cls: 'bg-transparent' },
            { rating: Rating.GOOD, label: t('session.ratingGood', 'Bon'), cls: 'bg-transparent' },
            { rating: Rating.EASY, label: t('session.ratingEasy', 'Facile'), cls: 'bg-transparent' },
          ] as const
        ).map(({ rating, label, cls }) => (
          <button
            key={rating}
            onClick={() => { void run(() => rateVerse(rating)); }}
            className={cn('touch-target min-h-12 rounded-sm border border-border px-2 py-3 text-sm font-medium text-text-primary', cls)}
          >
            {label}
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
            setRevealed(false); setRated(false);
            engine.prevVerse();
            refresh();
          }}
        >
          <DuoIcon icon={ArrowLeft} size={16}  className="directional" />
          {t('session.goBack', 'Retour')}
        </Button>
        <Button
          className="flex-1"
          disabled={!rated || busy}
          aria-describedby="session-continue-hint"
          onClick={() => { void run(proceedSession); }}
        >
          {t('session.proceed', 'Continuer')}
          <DuoIcon icon={ArrowRight} size={16}  className="directional" />
        </Button>
      </div>

      <p id="session-continue-hint" className="mt-3 text-sm text-text-secondary">{t('journey.continueHint')}</p>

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
