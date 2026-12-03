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
  areRecordsEquivalentForCas,
  fsrsRatingToString,
  mergeAppliedAttempts,
  type MemorizationRecord,
  type PersistedAttemptRecord,
  type ReviewLogEntry,
} from '@/domains/memorization/entities';
import {
  clearMemorizationSessionDraft,
  memorizationDraftKey,
  readMemorizationSessionDraft,
  writeMemorizationSessionDraft,
  type MemorizationSessionDraftV1,
  type PendingSessionDraftV1,
} from '@/domains/memorization/session-draft';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import { MemorizationSessionSkeleton } from '@/components/ui/ScreenSkeletons';

const resolveUserId = async (): Promise<string | null> =>
  getSyncUserIdProvider().resolveUserId();

function pickFreshestRecord(
  repoCandidate: MemorizationRecord | null,
  serviceCandidate: MemorizationRecord | null,
): MemorizationRecord | null {
  if (repoCandidate && !serviceCandidate) return repoCandidate;
  if (!repoCandidate && serviceCandidate) return serviceCandidate;
  if (!repoCandidate || !serviceCandidate) return null;

  const repoRev = repoCandidate.writeRevision ?? 0;
  const svcRev = serviceCandidate.writeRevision ?? 0;
  if (repoRev !== svcRev) {
    return repoRev > svcRev ? repoCandidate : serviceCandidate;
  }
  if (repoCandidate.reviewCount !== serviceCandidate.reviewCount) {
    return repoCandidate.reviewCount > serviceCandidate.reviewCount
      ? repoCandidate
      : serviceCandidate;
  }
  const repoLast = repoCandidate.lastReviewedAt ?? 0;
  const svcLast = serviceCandidate.lastReviewedAt ?? 0;
  if (repoLast !== svcLast) {
    return repoLast > svcLast ? repoCandidate : serviceCandidate;
  }
  return repoCandidate;
}

function areOptionalRecordsEquivalent(
  a: MemorizationRecord | null,
  b: MemorizationRecord | null,
): boolean {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return areRecordsEquivalentForCas(a, b);
}

interface PendingSessionRating {
  attemptId: string;
  commitToken: string;
  rating: Rating;
  answeredAt: number;
  sessionId: string | null;
  startedAt: number | null;
  hasComputed: boolean;
  computedBase: MemorizationRecord | null;
  computedRecord: MemorizationRecord | null;
  persistedRecord: MemorizationRecord | null;
  logEntry: (Omit<ReviewLogEntry, 'id'> & { id?: string }) | null;
  recordSaved: boolean;
  logSaved: boolean;
}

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
  const pendingRatingRef = useRef(new Map<number, PendingSessionRating>());
  const sessionIdRef = useRef<string | null>(null);
  const verseStartedAtRef = useRef<number | null>(null);
  const draftKeyRef = useRef<string | null>(null);
  const draftSuppressedRef = useRef(false);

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
    sessionIdRef.current = null;
    verseStartedAtRef.current = null;
    draftKeyRef.current = null;
    draftSuppressedRef.current = false;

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

    const finalResolvedEnd = resolvedEnd || resolvedStart;
    const draftParams = {
      profileId: learnerProfileId,
      translationId,
      bookId: resolvedBook,
      chapter: resolvedChapter,
      verseStart: resolvedStart,
      verseEnd: finalResolvedEnd,
    };
    const restoredDraft = resolvedBook && resolvedChapter && resolvedStart
      ? readMemorizationSessionDraft(memorizationDraftKey(draftParams), draftParams)
      : null;
    if (resolvedBook && resolvedChapter && resolvedStart) {
      draftKeyRef.current = memorizationDraftKey(draftParams);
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
        const finalEnd = finalResolvedEnd;
        for (let v = resolvedStart; v <= finalEnd; v++) {
          const existing = await service.getMemorizedRecord(
            resolvedBook,
            resolvedChapter,
            v,
            translationId,
            learnerProfileId,
          );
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

        if (restoredDraft) {
          memorizationEngine.restoreRatedVerseIndices(restoredDraft.ratedIndices);
          memorizationEngine.goToVerse(restoredDraft.currentIndex);
          sessionIdRef.current = restoredDraft.sessionId ?? crypto.randomUUID();
          verseStartedAtRef.current = restoredDraft.verseStartedAt ?? Date.now();
          const retryablePendingAttempts = restoredDraft.pendingAttempts.filter(
            (attempt) => !attempt.recordSaved || !attempt.logSaved,
          );
          pendingRatingRef.current = new Map(
            retryablePendingAttempts.map((attempt) => [
              attempt.index,
              {
                attemptId: attempt.attemptId,
                commitToken: attempt.commitToken,
                rating: attempt.rating as Rating,
                answeredAt: attempt.answeredAt,
                sessionId: attempt.sessionId,
                startedAt: attempt.startedAt,
                hasComputed: false,
                computedBase: null,
                computedRecord: null,
                persistedRecord: null,
                logEntry: null,
                recordSaved: attempt.recordSaved,
                logSaved: attempt.logSaved,
              },
            ]),
          );
          setRevealed(restoredDraft.revealed);
          setLastScheduledDays(restoredDraft.lastScheduledDays);
        } else {
          sessionIdRef.current = crypto.randomUUID();
          verseStartedAtRef.current = Date.now();
          pendingRatingRef.current = new Map();
          setRevealed(false);
          setLastScheduledDays(null);
        }
        const initialPending = pendingRatingRef.current.get(restoredDraft?.currentIndex ?? 0);
        const canRetryInitial = initialPending != null && (!initialPending.recordSaved || !initialPending.logSaved);
        setEngine(memorizationEngine);
        setRated(memorizationEngine.isVerseRated() && !canRetryInitial);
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

  const isRetryablePending = useCallback((index: number) => {
    const pending = pendingRatingRef.current.get(index);
    return pending != null && (!pending.recordSaved || !pending.logSaved);
  }, []);

  const refresh = useCallback(() => {
    if (!engine) return;
    const currentIndex = engine.getCurrentVerseIndex();
    setProgress(engine.getProgress());
    setComplete(engine.isComplete());
    // `rated` means the attempt is durably saved, not merely computed in the engine.
    setRated(engine.isVerseRated(currentIndex) && !isRetryablePending(currentIndex));
  }, [engine, isRetryablePending]);

  const saveDraft = useCallback((overrides: Partial<MemorizationSessionDraftV1> = {}) => {
    if (!engine || !draftKeyRef.current || draftSuppressedRef.current) return false;
    const currentIndex = engine.getCurrentVerseIndex();
    const total = engine.getTotalVerses();
    const verseEnd = verseStart + total - 1;
    const pendingAttempts: PendingSessionDraftV1[] = [...pendingRatingRef.current.entries()].map(
      ([index, state]) => ({
        index,
        attemptId: state.attemptId,
        commitToken: state.commitToken,
        rating: state.rating,
        answeredAt: state.answeredAt,
        sessionId: state.sessionId,
        startedAt: state.startedAt,
        recordSaved: state.recordSaved,
        logSaved: state.logSaved,
      }),
    );
    const draft: MemorizationSessionDraftV1 = {
      version: 1,
      profileId: learnerProfileId,
      translationId,
      bookId,
      chapter,
      verseStart,
      verseEnd,
      sessionId: sessionIdRef.current,
      verseStartedAt: verseStartedAtRef.current,
      currentIndex,
      revealed,
      ratedIndices: engine.getRatedVerseIndices(),
      pendingAttempts,
      lastScheduledDays,
      updatedAt: Date.now(),
      ...overrides,
    };
    return writeMemorizationSessionDraft(draftKeyRef.current, draft);
  }, [bookId, chapter, engine, lastScheduledDays, learnerProfileId, revealed, translationId, verseStart]);

  useEffect(() => {
    saveDraft();
  }, [saveDraft]);

  const persistPendingRating = useCallback(
    async (state: PendingSessionRating) => {
      if (!engine) {
        throw new Error('[MemorizationSession] engine not ready');
      }
      const userId = await resolveUserId();
      if (!userId) {
        throw new Error('[MemorizationSession] no user session; rating not persisted');
      }

      const verse = engine.getCurrentVerseData();
      if (!verse) {
        throw new Error('[MemorizationSession] no active verse');
      }

      const repo = getMemorizationRepository();
      const service = getMemorizationService(learnerProfileId);
      const canonicalId =
        typeof repo.computeId === 'function'
          ? repo.computeId(userId, {
              bookId: verse.bookId,
              chapterNumber: verse.chapter,
              verseNumber: verse.verse,
              endVerse: undefined,
              translationId: verse.translationId,
            })
          : `${verse.bookId}:${verse.chapter}:${verse.verse}:${verse.translationId}`;

      if (!state.recordSaved) {
        await withRecordMutationLock(`${userId}:${canonicalId}`, async () => {
          const engineSnapshot =
            typeof (engine as { captureVerseSnapshot?: unknown })
              .captureVerseSnapshot === 'function'
              ? engine.captureVerseSnapshot()
              : null;

          try {
            const repoCandidate =
              typeof repo.getById === 'function'
                ? await repo.getById(userId, canonicalId)
                : null;
            const serviceCandidate =
              typeof service.getMemorizedRecord === 'function'
                ? await service.getMemorizedRecord(
                    verse.bookId,
                    verse.chapter,
                    verse.verse,
                    verse.translationId,
                    learnerProfileId,
                  )
                : null;
            let liveExisting = pickFreshestRecord(repoCandidate, serviceCandidate);
            const enginePrior =
              engineSnapshot !== null
                ? engineSnapshot.priorRecord
                : (engine
                    .getRecords()
                    .find(
                      (r) =>
                        r.bookId === verse.bookId &&
                        r.chapterNumber === verse.chapter &&
                        r.verseNumber === verse.verse &&
                        r.translationId === verse.translationId,
                    ) ?? null);
            let effectivePrior = liveExisting ?? enginePrior;

            // A crash may have happened after the record write but before the UI
            // observed it. `appliedAttempts` is the durable marker for that write;
            // recover it rather than applying FSRS a second time.
            const recoveredAttempt = effectivePrior?.appliedAttempts?.find(
              (attempt) => attempt.attemptId === state.attemptId,
            );
            if (recoveredAttempt && effectivePrior) {
              const recoveredRecord: MemorizationRecord = {
                ...effectivePrior,
                id: canonicalId,
              };
              if (
                typeof (engine as { commitVerseRecord?: unknown })
                  .commitVerseRecord === 'function'
              ) {
                engine.commitVerseRecord(recoveredRecord);
              } else if (
                typeof (engine as { syncRecord?: unknown }).syncRecord ===
                  'function'
              ) {
                engine.syncRecord(recoveredRecord);
              }
              state.persistedRecord = recoveredRecord;
              state.logEntry = {
                ...recoveredAttempt.logEntry,
                memorizationRecordId: canonicalId,
              };
              state.recordSaved = true;
              saveDraft();
              return;
            }

            let computed: MemorizationRecord | null = null;
            if (
              state.hasComputed &&
              state.computedRecord &&
              areOptionalRecordsEquivalent(effectivePrior, state.computedBase)
            ) {
              computed = state.computedRecord;
            } else {
              if (
                typeof (engine as { syncCurrentVerseRecord?: unknown })
                  .syncCurrentVerseRecord === 'function'
              ) {
                engine.syncCurrentVerseRecord(effectivePrior);
              } else if (
                effectivePrior &&
                typeof (engine as { syncRecord?: unknown }).syncRecord ===
                  'function'
              ) {
                engine.syncRecord(effectivePrior);
              }

              computed = await engine.rateCurrentVerse(
                state.rating,
                state.answeredAt,
              );
              if (!computed) {
                throw new Error(
                  '[MemorizationSession] rating computation failed',
                );
              }
              state.hasComputed = true;
              state.computedBase = effectivePrior;
              state.computedRecord = computed;
            }

            if (typeof repo.getById === 'function') {
              const postComputeLive = await repo.getById(userId, canonicalId);
              const freshestPostCompute = pickFreshestRecord(
                postComputeLive,
                effectivePrior,
              );
              if (
                freshestPostCompute &&
                !areOptionalRecordsEquivalent(
                  freshestPostCompute,
                  state.computedBase,
                )
              ) {
                liveExisting = freshestPostCompute;
                effectivePrior = freshestPostCompute;
                if (
                  typeof (engine as { syncCurrentVerseRecord?: unknown })
                    .syncCurrentVerseRecord === 'function'
                ) {
                  engine.syncCurrentVerseRecord(freshestPostCompute);
                } else if (
                  typeof (engine as { syncRecord?: unknown }).syncRecord ===
                  'function'
                ) {
                  engine.syncRecord(freshestPostCompute);
                }
                const recomputed = await engine.rateCurrentVerse(
                  state.rating,
                  state.answeredAt,
                );
                if (recomputed) {
                  computed = recomputed;
                  state.hasComputed = true;
                  state.computedBase = effectivePrior;
                  state.computedRecord = recomputed;
                }
              }
            }

            const displayRef =
              effectivePrior?.bibleVerseReference &&
              effectivePrior.bibleVerseReference.includes(':')
                ? effectivePrior.bibleVerseReference
                : computed.bibleVerseReference &&
                    computed.bibleVerseReference.includes(':')
                  ? computed.bibleVerseReference
                  : `${bibleBookName(computed.bookId, lang)} ${computed.chapterNumber}:${computed.verseNumber}`;

            const priorStability = effectivePrior?.fsrsState?.stability ?? 0;
            const priorDifficulty = effectivePrior?.fsrsState?.difficulty ?? 0;
            const logEntry = {
              id: state.attemptId,
              memorizationRecordId: canonicalId,
              answeredAt: state.answeredAt,
              rating: fsrsRatingToString(state.rating),
              actualInterval: computed.fsrsState.elapsedDays ?? null,
              predictedInterval: computed.fsrsState.nextInterval ?? 0,
              stabilityBefore: priorStability,
              stabilityAfter: computed.fsrsState.stability,
              difficultyBefore: priorDifficulty,
              difficultyAfter: computed.fsrsState.difficulty,
              wordPerformance: [],
              attemptEvidence: {
                version: 1 as const,
                activity: 'review' as const,
                family: 'recall' as const,
                translationId: verse.translationId,
                profileId: learnerProfileId,
                sessionId: state.sessionId,
                startedAt: state.startedAt,
                completedAt: state.answeredAt,
                hintsUsed: null,
                answerReveal: 'manual' as const,
                priorFeedbackViews: null,
                maskRatio: null,
                objective: { score: null, scoreKind: null, referenceCorrect: null },
                subjectiveRating: state.rating,
                fsrsRating: state.rating,
              },
            };
            const attemptRecord: PersistedAttemptRecord = {
              attemptId: state.attemptId,
              commitToken: state.commitToken,
              kind: 'review',
              scheduledDays: computed.fsrsState.nextInterval ?? 0,
              dueMs: computed.nextReviewAt ?? state.answeredAt,
              answeredAt: state.answeredAt,
              rating: state.rating,
              nextState: computed.fsrsState,
              durationMs: state.startedAt == null
                ? 0
                : Math.max(0, state.answeredAt - state.startedAt),
              logEntry,
            };
            const mergedAttempts = mergeAppliedAttempts(
              mergeAppliedAttempts(
                effectivePrior?.appliedAttempts,
                computed.appliedAttempts,
              ),
              [attemptRecord],
            );

            const persistedFavorite =
              effectivePrior !== null ? effectivePrior.favorite : computed.favorite;
            const persistedTags =
              effectivePrior !== null ? [...effectivePrior.tags] : computed.tags;
            const persistedMinutes =
              effectivePrior !== null
                ? effectivePrior.totalReviewMinutes
                : computed.totalReviewMinutes;
            const persistedWordPerf =
              effectivePrior !== null
                ? effectivePrior.wordPerformance
                : computed.wordPerformance;
            const persistedCreatedAt =
              effectivePrior?.createdAt ?? computed.createdAt;

            await repo.upsert(userId, {
              bookId: computed.bookId,
              chapterNumber: computed.chapterNumber,
              verseNumber: computed.verseNumber,
              endVerse: undefined,
              translationId: computed.translationId,
              bibleVerseReference: displayRef,
              bibleVerseText: computed.bibleVerseText,
              verseTexts: [computed.bibleVerseText],
              status: computed.status,
              fsrsState: computed.fsrsState,
              nextReviewAt: computed.nextReviewAt,
              createdAt: persistedCreatedAt,
              lastReviewedAt: computed.lastReviewedAt,
              reviewCount: computed.reviewCount,
              totalReviewMinutes: persistedMinutes,
              wordPerformance: persistedWordPerf,
              favorite: persistedFavorite,
              tags: persistedTags,
              targetId: computed.targetId,
              targetType: 'single-verse',
              ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
            });

            const finalPersisted: MemorizationRecord = {
              ...computed,
              id: canonicalId,
              bibleVerseReference: displayRef,
              createdAt: persistedCreatedAt,
              totalReviewMinutes: persistedMinutes,
              wordPerformance: persistedWordPerf,
              favorite: persistedFavorite,
              tags: persistedTags,
              ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
            };
            if (
              typeof (engine as { commitVerseRecord?: unknown })
                .commitVerseRecord === 'function'
            ) {
              engine.commitVerseRecord(finalPersisted);
            } else if (
              typeof (engine as { syncRecord?: unknown }).syncRecord ===
              'function'
            ) {
              engine.syncRecord(finalPersisted);
            }

            state.persistedRecord = finalPersisted;
            state.logEntry = logEntry;
            state.recordSaved = true;
          } catch (err) {
            if (
              engineSnapshot &&
              typeof (engine as { restoreVerseSnapshot?: unknown })
                .restoreVerseSnapshot === 'function'
            ) {
              engine.restoreVerseSnapshot(engineSnapshot);
            }
            throw err;
          }
        });
      }

      if (state.recordSaved && !state.logEntry) {
        // A record write may have completed before the page was interrupted. Reconstruct the
        // journal payload from the applied-attempt ledger rather than asking FSRS to run again.
        const repoCandidate = typeof repo.getById === 'function'
          ? await repo.getById(userId, canonicalId)
          : null;
        const serviceCandidate = typeof service.getMemorizedRecord === 'function'
          ? await service.getMemorizedRecord(
              verse.bookId,
              verse.chapter,
              verse.verse,
              verse.translationId,
              learnerProfileId,
            )
          : null;
        const engineCandidate = engine.getRecords().find(
          (record) =>
            record.bookId === verse.bookId &&
            record.chapterNumber === verse.chapter &&
            record.verseNumber === verse.verse &&
            record.translationId === verse.translationId,
        ) ?? null;
        const durableRecord =
          pickFreshestRecord(repoCandidate, serviceCandidate) ?? engineCandidate;
        const recoveredAttempt = durableRecord?.appliedAttempts?.find(
          (attempt) => attempt.attemptId === state.attemptId,
        );
        if (!durableRecord || !recoveredAttempt) {
          throw new Error('[MemorizationSession] written attempt is missing its durable ledger entry');
        }
        state.persistedRecord = {
          ...durableRecord,
          id: canonicalId,
        };
        state.logEntry = {
          ...recoveredAttempt.logEntry,
          memorizationRecordId: canonicalId,
        };
        saveDraft();
      }

      saveDraft();

      if (
        typeof (service as { saveReviewLog?: unknown }).saveReviewLog ===
        'function'
      ) {
        if (!state.logSaved && state.logEntry) {
          // Never swallow review_log write failures: surface `saveError` and allow idempotent retry
          await service.saveReviewLog(state.logEntry, learnerProfileId);
          state.logSaved = true;
          saveDraft();
        }
      } else {
        state.logSaved = true;
        saveDraft();
      }

      if (streakService && typeof streakService.incrementStreak === 'function') {
        void streakService.incrementStreak().catch(() => {});
      }
      notifyPracticeCompleted(lang);
    },
    [engine, lang, learnerProfileId, saveDraft],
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

  const navigateToVerse = (index: number) => {
    setSaveError(false);
    setRevealed(false);
    if (engine.goToVerse(index)) {
      verseStartedAtRef.current = Date.now();
      refresh();
      saveDraft({
        revealed: false,
        currentIndex: index,
        verseStartedAt: verseStartedAtRef.current,
      });
    }
  };

  const closeSession = () => {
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
    draftSuppressedRef.current = true;
    if (draftKeyRef.current) clearMemorizationSessionDraft(draftKeyRef.current);
    engine.abandon();
    goBackSafely(navigate);
  };

  const rateVerse = async (rating: Rating) => {
    const pendingForVerse = pendingRatingRef.current.get(currentIndex);
    const canRetryPending =
      pendingForVerse != null &&
      (!pendingForVerse.recordSaved || !pendingForVerse.logSaved);
    if (!canRetryPending && engine.isVerseRated(currentIndex)) {
      // Navigation may have reset the local banner; durable rated state still
      // protects a verse that has already committed FSRS in this session.
      setRated(true);
      return;
    }
    let pendingState = pendingForVerse;
    if (
      !pendingState ||
      (!pendingState.recordSaved && pendingState.rating !== rating)
    ) {
      pendingState = {
        attemptId: crypto.randomUUID(),
        commitToken: crypto.randomUUID(),
        rating,
        answeredAt: Date.now(),
        sessionId: sessionIdRef.current,
        startedAt: verseStartedAtRef.current,
        hasComputed: false,
        computedBase: null,
        computedRecord: null,
        persistedRecord: null,
        logEntry: null,
        recordSaved: false,
        logSaved: false,
      };
      pendingRatingRef.current.set(currentIndex, pendingState);
      saveDraft();
    }

    await persistPendingRating(pendingState);
    pendingRatingRef.current.delete(currentIndex);
    setLastScheduledDays(
      pendingState.persistedRecord?.fsrsState.nextInterval ?? 0,
    );
    setRated(true);
    refresh();
    saveDraft();
  };

  const proceedSession = () => {
    setSaveError(false);
    setRevealed(false);
    engine.nextVerse();
    verseStartedAtRef.current = Date.now();
    refresh();
    if (engine.isComplete()) {
      draftSuppressedRef.current = true;
      if (draftKeyRef.current) clearMemorizationSessionDraft(draftKeyRef.current);
      navigate('/memorization/confirm', {
        state: {
          reference,
          strategy: strategyParam,
          scheduledDays: lastScheduledDays ?? undefined,
        },
      });
    } else {
      saveDraft({
        revealed: false,
        currentIndex: engine.getCurrentVerseIndex(),
        verseStartedAt: verseStartedAtRef.current,
      });
    }
  };

  const run = async (operation: () => Promise<void> | void) => {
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

      {totalVerses > 1 && (
        <nav aria-label={t('rehearsal.passageNavigation', 'Versets du passage à travailler')} className="mx-auto mb-4 flex max-w-prose items-center gap-3">
          <label htmlFor="session-verse-jump" className="shrink-0 text-sm font-medium text-text-secondary">
            {t('rehearsal.passageNavigation', 'Versets du passage à travailler')}
          </label>
          <select
            id="session-verse-jump"
            value={currentIndex}
            disabled={busy}
            onChange={(event) => navigateToVerse(Number(event.target.value))}
            className="min-h-12 w-full rounded-sm border border-border bg-transparent px-3 py-2 text-base text-text-primary"
          >
            {Array.from({ length: totalVerses }, (_, index) => verseStart + index).map((number, index) => (
              <option key={`${number}-${index}`} value={index}>
                {t('rehearsal.verseNumber', 'Verset {{number}}', { number })}
              </option>
            ))}
          </select>
        </nav>
      )}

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
            verseStartedAtRef.current = Date.now();
            if (engine.prevVerse()) {
              setSaveError(false);
              setRevealed(false);
              refresh();
              saveDraft({
                revealed: false,
                currentIndex: engine.getCurrentVerseIndex(),
                verseStartedAt: verseStartedAtRef.current,
              });
            }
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
