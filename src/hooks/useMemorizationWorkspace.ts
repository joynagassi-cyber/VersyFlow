import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LocalBibleRepository } from '@/domains/bible/repository-local';
import { resolveBibleTextSource } from '@/services/bible-text-service';
import { getFsrsEngine } from '@/services/fsrs-factory';
import type { MemorizationSessionEngine } from '@/domains/memorization/session-engine';
import type { WrittenRecallResult } from '@/domains/memorization/comparison-engine';
import { getMemorizationService } from '@/services/memorization-service-factory';
import {
  mergeWordPerformance,
  withRecordMutationLock,
  type AtomicRecordMutationStep,
  type MutateMemorizedRecordCoords,
  type WordAttemptObservation,
} from '@/services/local-memorization-service';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useSettingsStore } from '@/store/settings-store';
import {
  areOptionalRecordsEquivalent,
  attachRatingOrigin,
  fsrsRatingToString,
  mergeAppliedAttempts,
  type MemorizationRecord,
  type MemorizationStatus,
  type PersistedAttemptRecord,
  type ReviewLogEntry,
} from '@/domains/memorization/entities';
import {
  reconcileModalityReview,
  type LearningModality,
  type Rating as FsrsRating,
} from '@/domains/fsrs';
import {
  createWorkspaceEngine,
  compareWrittenRecall,
  resolveBookIdFromText,
} from '@/services/memorization-session-service';
import { bibleBookName } from '@/lib/bible-book-name';
import { activityFamily } from '@/domains/memorization/attempt-contract';
import {
  parsePracticeSelection,
  type PracticeVerse,
} from '@/domains/memorization/practice-passage';

export const WORKSPACE_LOAD_TIMEOUT_MS = 12_000;

export interface WorkspaceCoords {
  bookId: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  verseNumbers?: number[];
  translationId: string;
}
export interface WorkspaceRecordView {
  record: MemorizationRecord | null;
  loadError: string | null;
}

export interface WorkspaceRateContext {
  modality?: LearningModality;
  maskRatio?: number;
  wordObservations?: WordAttemptObservation[];
  durationMs?: number;
  startedAt?: number;
  objectiveScore?: number;
  referenceCorrect?: boolean;
  priorFeedbackViews?: number;
}

interface Entry extends PracticeVerse {
  engine: MemorizationSessionEngine;
  record: MemorizationRecord | null;
  logs: number;
}

export interface MemorizationWorkspaceApi {
  coords: WorkspaceCoords | null;
  verses: PracticeVerse[];
  activeVerseIndex: number;
  selectVerse: (index: number) => void;
  verseText: string;
  referenceLabel: string;
  passageReference: string;
  status: 'idle' | 'loading' | 'ready' | 'error';
  statusMessage: string | null;
  retry: () => void;
  record: MemorizationRecord | null;
  nextReviewAt: Date | null;
  words: string[];
  revealed: number;
  revealAll: () => void;
  resetReveal: () => void;
  rate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  compareWriting: (written: string) => WrittenRecallResult | null;
  strategy: string;
  reviewLogCount: number;
}

type WorkspaceLogEntry = Omit<ReviewLogEntry, 'id'> & { id?: string };

interface PendingWorkspaceRating {
  attemptId: string;
  commitToken: string;
  sessionId: string | null;
  rating: FsrsRating;
  answeredAt: number;
  completedAt: number;
  context?: WorkspaceRateContext;
  hasComputed: boolean;
  computedBase: MemorizationRecord | null;
  computedRecord: MemorizationRecord | null;
  persistedRecord: MemorizationRecord | null;
  logEntry: WorkspaceLogEntry | null;
  recordSaved: boolean;
  logSaved: boolean;
}

function cloneWorkspaceRecord(record: MemorizationRecord): MemorizationRecord {
  return {
    ...record,
    fsrsState: record.fsrsState ? { ...record.fsrsState } : record.fsrsState,
    verseTexts: record.verseTexts ? [...record.verseTexts] : undefined,
    tags: Array.isArray(record.tags) ? [...record.tags] : [],
    wordPerformance: Array.isArray(record.wordPerformance)
      ? record.wordPerformance.map((wp) => ({ ...wp }))
      : [],
    ...(Array.isArray(record.appliedAttempts)
      ? {
          appliedAttempts: record.appliedAttempts.map((att) => ({
            ...att,
            nextState: { ...att.nextState },
            logEntry: { ...att.logEntry },
          })),
        }
      : {}),
  };
}

function pickFreshestWorkspaceRecord(
  liveCandidate: MemorizationRecord | null,
  fallbackCandidate: MemorizationRecord | null,
): MemorizationRecord | null {
  if (liveCandidate && !fallbackCandidate) return liveCandidate;
  if (!liveCandidate && fallbackCandidate) return fallbackCandidate;
  if (!liveCandidate || !fallbackCandidate) return null;

  const liveRev = liveCandidate.writeRevision ?? 0;
  const fallbackRev = fallbackCandidate.writeRevision ?? 0;
  if (liveRev !== fallbackRev) {
    return liveRev > fallbackRev ? liveCandidate : fallbackCandidate;
  }
  if (liveCandidate.reviewCount !== fallbackCandidate.reviewCount) {
    return liveCandidate.reviewCount > fallbackCandidate.reviewCount
      ? liveCandidate
      : fallbackCandidate;
  }
  const liveLast = liveCandidate.lastReviewedAt ?? 0;
  const fallbackLast = fallbackCandidate.lastReviewedAt ?? 0;
  if (liveLast !== fallbackLast) {
    return liveLast > fallbackLast ? liveCandidate : fallbackCandidate;
  }
  return liveCandidate;
}

/** Load the entire requested selection atomically; exercise each actual verse
 * independently. A missing verse never silently shrinks the selected passage. */
export function useMemorizationWorkspace(
  coords: WorkspaceCoords,
): MemorizationWorkspaceApi {
  const { i18n } = useTranslation();
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';
  const [attempt, setAttempt] = useState(0);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [activeVerseIndex, setActive] = useState(0);
  const [status, setStatus] =
    useState<MemorizationWorkspaceApi['status']>('loading');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(0);
  const pending = useRef(new Map<number, PendingWorkspaceRating>());
  const sessionId = useRef<string | null>(null);
  const saving = useRef(false);
  const generation = useRef(0);
  const selectionKey =
    coords.verseNumbers?.join(',') ??
    (coords.verseEnd && coords.verseEnd !== coords.verse
      ? `${coords.verse}-${coords.verseEnd}`
      : `${coords.verse}`);

  useEffect(() => {
    let cancelled = false;
    generation.current++;
    pending.current.clear();
    sessionId.current = crypto.randomUUID();
    setStatus('loading');
    setStatusMessage(null);
    setEntries([]);
    setActive(0);
    setRevealed(0);
    const numbers = parsePracticeSelection(selectionKey);
    if (
      !coords.bookId ||
      !Number.isInteger(coords.chapter) ||
      coords.chapter < 1 ||
      !numbers
    ) {
      setStatus('error');
      setStatusMessage('Invalid passage');
      return;
    }
    const timeout = setTimeout(() => {
      cancelled = true;
      generation.current++;
      setStatus('error');
      setStatusMessage('Passage loading timed out');
    }, WORKSPACE_LOAD_TIMEOUT_MS);
    void (async () => {
      try {
        const source = await resolveBibleTextSource(coords.translationId);
        if (cancelled) return;
        const repo = new LocalBibleRepository(source);
        const service = getMemorizationService(profileId);
        const loaded: Entry[] = [];
        for (const number of numbers) {
          const verse = await repo.getVerse(
            coords.translationId,
            coords.bookId,
            coords.chapter,
            number,
          );
          if (cancelled) return;
          if (!verse?.text?.trim()) throw new Error(`Missing verse ${number}`);
          const record = await service.getMemorizedRecord(
            coords.bookId,
            coords.chapter,
            number,
            coords.translationId,
            profileId,
          );
          if (cancelled) return;
          const engine = createWorkspaceEngine(repo, getFsrsEngine());
          await engine.startPassage(
            {
              bookId: coords.bookId,
              chapter: coords.chapter,
              verseStart: number,
              verseEnd: number,
              translationId: coords.translationId,
              learnerProfileId: profileId,
            },
            {
              initialRecords: record
                ? [
                    {
                      ...record,
                      id: `${coords.bookId}:${coords.chapter}:${number}:${coords.translationId}`,
                    },
                  ]
                : undefined,
            },
          );
          if (cancelled) return;
          const logs = record
            ? (await service.getReviewLogsForRecord(record.id, profileId))
                .length
            : 0;
          if (cancelled) return;
          loaded.push({ number, text: verse.text, engine, record, logs });
        }
        if (!cancelled) {
          setEntries(loaded);
          setStatus('ready');
        }
      } catch (error) {
        if (!cancelled) {
          setStatus('error');
          setStatusMessage(
            error instanceof Error ? error.message : String(error),
          );
        }
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      cancelled = true;
      generation.current++;
      clearTimeout(timeout);
    };
  }, [
    coords.bookId,
    coords.chapter,
    coords.translationId,
    selectionKey,
    profileId,
    attempt,
  ]);

  const active = entries[activeVerseIndex];
  const verseText = active?.text ?? '';
  const record = active?.record ?? null;
  const resolvedLang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const bookName = bibleBookName(coords.bookId, resolvedLang);
  const numbers = entries.map((entry) => entry.number);
  const contiguous = numbers.every(
    (number, index) => index === 0 || number === numbers[index - 1] + 1,
  );
  const selectionLabel =
    numbers.length > 1 && contiguous
      ? `${numbers[0]}-${numbers[numbers.length - 1]}`
      : numbers.join('.');
  const passageReference = `${bookName} ${coords.chapter}:${selectionLabel || coords.verse}`;
  const referenceLabel = `${bookName} ${coords.chapter}:${active?.number ?? coords.verse}`;
  const verses = useMemo(
    () => entries.map(({ number, text }) => ({ number, text })),
    [entries],
  );
  const words = useMemo(
    () => verseText.split(/\s+/).filter(Boolean),
    [verseText],
  );

  const rate = useCallback(
    async (rating: FsrsRating, context?: WorkspaceRateContext) => {
      if (!active || saving.current) throw new Error('Practice is not ready');
      saving.current = true;
      const currentGeneration = generation.current;
      try {
        const service = getMemorizationService(profileId);
        // Preserve durable attempt identity across retries; only reset if the
        // previous attempt has not saved its record yet AND the rating changed.
        let pendingState = pending.current.get(active.number);
        if (
          !pendingState ||
          (!pendingState.recordSaved && pendingState.rating !== rating)
        ) {
          pendingState = {
            attemptId: crypto.randomUUID(),
            commitToken: crypto.randomUUID(),
            sessionId: sessionId.current,
            rating,
            answeredAt: Date.now(),
            completedAt: Date.now(),
            context,
            hasComputed: false,
            computedBase: null,
            computedRecord: null,
            persistedRecord: null,
            logEntry: null,
            recordSaved: false,
            logSaved: false,
          };
          pending.current.set(active.number, pendingState);
        }

        const state = pendingState;

        const computeStepFromLiveBase = async (
          liveExisting: MemorizationRecord | null,
          hasAuthoritativeLiveRead: boolean,
        ): Promise<AtomicRecordMutationStep<WorkspaceLogEntry>> => {
          const alreadyCommittedAttempt = liveExisting?.appliedAttempts?.find(
            (item) => item.attemptId === state.attemptId,
          );
          if (liveExisting && alreadyCommittedAttempt) {
            return {
              skipWrite: true,
              nextRecord: liveExisting,
              result: alreadyCommittedAttempt.logEntry,
            };
          }

          const effectiveBase = hasAuthoritativeLiveRead
            ? liveExisting
            : (liveExisting ?? active.record ?? null);

          if (
            state.hasComputed &&
            state.computedRecord &&
            state.logEntry &&
            areOptionalRecordsEquivalent(effectiveBase, state.computedBase)
          ) {
            return {
              skipWrite: false,
              nextRecord: state.computedRecord,
              result: state.logEntry,
            };
          }

          const nowMs = state.hasComputed
            ? Math.max(
                Date.now(),
                state.answeredAt,
                effectiveBase?.lastReviewedAt ?? 0,
              )
            : Math.max(state.answeredAt, effectiveBase?.lastReviewedAt ?? 0);
          state.answeredAt = nowMs;
          const activeContext = state.context;
          const engineSnapshot =
            typeof (active.engine as { captureVerseSnapshot?: unknown })
              .captureVerseSnapshot === 'function'
              ? active.engine.captureVerseSnapshot()
              : null;

          let computed: MemorizationRecord | null = null;
          try {
            if (
              typeof (active.engine as { syncCurrentVerseRecord?: unknown })
                .syncCurrentVerseRecord === 'function'
            ) {
              active.engine.syncCurrentVerseRecord(effectiveBase);
            } else if (
              effectiveBase &&
              typeof (active.engine as { syncRecord?: unknown }).syncRecord ===
                'function'
            ) {
              active.engine.syncRecord(effectiveBase);
            }
            computed = await active.engine.rateCurrentVerse(
              state.rating,
              nowMs,
            );
          } finally {
            if (
              engineSnapshot &&
              typeof (active.engine as { restoreVerseSnapshot?: unknown })
                .restoreVerseSnapshot === 'function'
            ) {
              active.engine.restoreVerseSnapshot(engineSnapshot);
            }
          }
          if (!computed) throw new Error('No rating produced');

          const priorState = effectiveBase?.fsrsState ?? null;
          let nextFsrsState = computed.fsrsState;
          let nextReviewAt = computed.nextReviewAt ?? nowMs + 86_400_000;
          let nextStatus: MemorizationStatus = computed.status;

          if (
            activeContext?.modality &&
            computed.fsrsState &&
            typeof computed.fsrsState.stability === 'number' &&
            computed.nextReviewAt != null
          ) {
            const reconciled = reconcileModalityReview({
              previousState: priorState,
              rawReview: {
                state: computed.fsrsState,
                due: new Date(computed.nextReviewAt),
                stability: computed.fsrsState.stability,
                scheduledDays: computed.fsrsState.nextInterval ?? 0,
                recurring: true,
              },
              modality: activeContext.modality,
              rating: state.rating,
              maskRatio: activeContext.maskRatio,
              now: nowMs,
            });
            nextReviewAt = reconciled.due.getTime();
            nextFsrsState = {
              ...reconciled.state,
              lastReviewedAt: nowMs,
              dueAt: nextReviewAt,
            };
            if ((state.rating as number) === 1) {
              nextStatus = 'in-progress';
            } else if (
              effectiveBase?.status === 'mastered' ||
              (nextFsrsState.stability > 30 &&
                (nextFsrsState.repetitions ?? 0) >= 5)
            ) {
              nextStatus = 'mastered';
            } else {
              nextStatus = 'in-progress';
            }
          }

          const mergedWords = mergeWordPerformance(
            effectiveBase?.wordPerformance ?? computed.wordPerformance,
            activeContext?.wordObservations,
          );
          const durationMs =
            activeContext?.durationMs && activeContext.durationMs > 0
              ? Math.round(activeContext.durationMs)
              : 15_000;
          const addedMinutes =
            activeContext?.durationMs && activeContext.durationMs > 0
              ? Number((activeContext.durationMs / 60_000).toFixed(2))
              : 0.25;

          const predictedInterval = Math.max(
            0,
            Math.round((nextReviewAt - nowMs) / 86_400_000),
          );
          const logEntry: WorkspaceLogEntry = {
            id: state.attemptId,
            memorizationRecordId: effectiveBase?.id ?? computed.id,
            answeredAt: nowMs,
            rating: fsrsRatingToString(state.rating),
            actualInterval:
              effectiveBase?.lastReviewedAt != null
                ? Math.max(
                    0,
                    Math.round(
                      (nowMs - effectiveBase.lastReviewedAt) / 86_400_000,
                    ),
                  )
                : null,
            predictedInterval,
            stabilityBefore: priorState?.stability ?? 0,
            stabilityAfter: nextFsrsState?.stability ?? 0,
            difficultyBefore: priorState?.difficulty ?? 0,
            difficultyAfter: nextFsrsState?.difficulty ?? 0,
            attemptEvidence: {
              version: 1,
              activity: activeContext?.modality ?? null,
              family: activityFamily(activeContext?.modality),
              translationId: coords.translationId,
              profileId,
              sessionId: state.sessionId,
              startedAt: activeContext?.startedAt ?? null,
              completedAt: state.completedAt,
              hintsUsed: null,
              answerReveal: activeContext?.modality === 'flashcard' ? 'manual' : null,
              priorFeedbackViews: activeContext?.priorFeedbackViews ?? null,
              maskRatio: activeContext?.modality === 'cloze' ? (activeContext.maskRatio ?? null) : null,
              objective: {
                score: activeContext?.objectiveScore ?? null,
                scoreKind: activeContext?.objectiveScore == null
                  ? null
                  : activeContext.modality === 'write'
                    ? 'written-lcs'
                    : activeContext.modality === 'cloze'
                      ? 'cloze-accuracy'
                      : activeContext.modality === 'reference-recall'
                        ? 'reference-lcs'
                        : null,
                // reference-recall shows the citation as the cue; there is no
                // separate reference to grade — null, never "false".
                referenceCorrect:
                  activeContext?.modality === 'reference-recall'
                    ? null
                    : activeContext?.referenceCorrect ?? null,
              },
              subjectiveRating: activeContext?.modality && activeContext.modality !== 'discover'
                ? state.rating
                : null,
              fsrsRating: state.rating,
            },
            wordPerformance: (mergedWords ?? []).map((w) => {
              const total =
                (w.totalAttempts ?? 0) || w.correctRecalls + w.failedRecalls;
              const recalled = w.failedRecalls === 0 && total > 0;
              return {
                wordIndex: w.wordIndex,
                word: w.word,
                recalled,
                incorrect: !recalled,
                timeToRevealMs: w.avgRecallTimeMs || null,
                suggestedWord: w.word,
                expectedWord: w.word,
              };
            }),
          };

          const attemptRecord: PersistedAttemptRecord = {
            attemptId: state.attemptId,
            commitToken: state.commitToken,
            kind: 'learning',
            scheduledDays: nextFsrsState?.nextInterval ?? predictedInterval,
            dueMs: nextReviewAt,
            answeredAt: nowMs,
            rating: state.rating,
            nextState: nextFsrsState,
            durationMs,
            logEntry,
          };

          const mergedAttempts = mergeAppliedAttempts(
            effectiveBase?.appliedAttempts ?? computed.appliedAttempts,
            [attemptRecord],
          );

          const baseSnapshot = effectiveBase
            ? cloneWorkspaceRecord(effectiveBase)
            : null;
          const result: MemorizationRecord = attachRatingOrigin(
            {
              ...computed,
              status: nextStatus,
              endVerse: undefined,
              targetType: 'single-verse',
              bibleVerseReference:
                effectiveBase?.bibleVerseReference &&
                effectiveBase.bibleVerseReference.includes(':')
                  ? effectiveBase.bibleVerseReference
                  : referenceLabel,
              fsrsState: nextFsrsState,
              nextReviewAt,
              lastReviewedAt: nowMs,
              wordPerformance: mergedWords,
              totalReviewMinutes: Number(
                (
                  (effectiveBase?.totalReviewMinutes ?? 0) + addedMinutes
                ).toFixed(2),
              ),
              favorite:
                effectiveBase?.favorite ?? computed.favorite ?? false,
              tags: effectiveBase
                ? [...effectiveBase.tags]
                : (computed.tags ?? []),
              createdAt: effectiveBase?.createdAt ?? computed.createdAt,
              ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
            },
            {
              priorSnapshot: baseSnapshot,
              rating: state.rating,
              answeredAt: nowMs,
              modality: activeContext?.modality,
              maskRatio: activeContext?.maskRatio,
              addedMinutes,
              wordObservations: activeContext?.wordObservations,
              attemptRecord,
            },
          );

          state.hasComputed = true;
          state.computedBase = baseSnapshot;
          state.computedRecord = result;
          state.logEntry = logEntry;

          return {
            skipWrite: false,
            nextRecord: result,
            result: logEntry,
          };
        };

        if (!state.recordSaved) {
          const atomicService = service as typeof service & {
            mutateMemorizedRecordAtomically?: <T>(
              targetCoords: MutateMemorizedRecordCoords,
              mutator: (
                current: MemorizationRecord | null,
              ) => Promise<AtomicRecordMutationStep<T>>,
              targetProfileId?: string,
            ) => Promise<{ persistedRecord: MemorizationRecord; result: T }>;
          };

          let saved: MemorizationRecord;
          let committedLog: WorkspaceLogEntry;

          if (typeof atomicService.mutateMemorizedRecordAtomically === 'function') {
            const outcome = await atomicService.mutateMemorizedRecordAtomically(
              {
                bookId: coords.bookId,
                chapterNumber: coords.chapter,
                verseNumber: active.number,
                translationId: coords.translationId,
              },
              (liveExisting) => computeStepFromLiveBase(liveExisting, true),
              profileId,
            );
            saved = outcome.persistedRecord;
            committedLog = outcome.result;
          } else {
            const fallbackLockKey = `workspace:${profileId}:${coords.bookId}:${coords.chapter}:${active.number}:${coords.translationId}`;
            const outcome = await withRecordMutationLock(
              fallbackLockKey,
              async () => {
                const MAX_CAS_ATTEMPTS = 4;
                for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
                  const before =
                    typeof service.getMemorizedRecord === 'function'
                      ? await service.getMemorizedRecord(
                          coords.bookId,
                          coords.chapter,
                          active.number,
                          coords.translationId,
                          profileId,
                        )
                      : null;

                  const step = await computeStepFromLiveBase(before, false);

                  const after =
                    typeof service.getMemorizedRecord === 'function'
                      ? await service.getMemorizedRecord(
                          coords.bookId,
                          coords.chapter,
                          active.number,
                          coords.translationId,
                          profileId,
                        )
                      : null;

                  if (!areOptionalRecordsEquivalent(before, after)) {
                    if (attempt + 1 < MAX_CAS_ATTEMPTS) {
                      continue;
                    }
                    throw new Error('Workspace rating CAS conflict');
                  }

                  if (!step.skipWrite) {
                    await service.saveMemorizedRecord(
                      step.nextRecord,
                      profileId,
                    );
                  }

                  const persisted =
                    typeof service.getMemorizedRecord === 'function'
                      ? await service
                          .getMemorizedRecord(
                            coords.bookId,
                            coords.chapter,
                            active.number,
                            coords.translationId,
                            profileId,
                          )
                          .catch(() => null)
                      : null;
                  return {
                    persistedRecord:
                      persisted ?? (step.nextRecord as MemorizationRecord),
                    result: step.result,
                  };
                }
                throw new Error('Workspace rating CAS conflict');
              },
            );
            saved = outcome.persistedRecord;
            committedLog = outcome.result;
          }

          if (
            typeof (active.engine as { commitVerseRecord?: unknown })
              .commitVerseRecord === 'function'
          ) {
            active.engine.commitVerseRecord(saved);
          } else if (
            typeof (active.engine as { syncRecord?: unknown }).syncRecord ===
            'function'
          ) {
            active.engine.syncRecord(saved);
          }
          state.persistedRecord = saved;
          state.logEntry = {
            ...committedLog,
            memorizationRecordId: saved.id,
          };
          state.recordSaved = true;
        }

        // Persist immutable review log (surface failures so caller can alert & retry idempotently).
        if (typeof (service as { saveReviewLog?: unknown }).saveReviewLog === 'function') {
          if (!state.logSaved && state.logEntry) {
            await service.saveReviewLog(state.logEntry, profileId);
            state.logSaved = true;
          }
          void Promise.resolve(streakService.incrementStreak()).catch(() => {});
          notifyPracticeCompleted(resolvedLang);
        } else {
          state.logSaved = true;
        }

        const refreshedRecord =
          typeof service.getMemorizedRecord === 'function'
            ? await service
                .getMemorizedRecord(
                  coords.bookId,
                  coords.chapter,
                  active.number,
                  coords.translationId,
                  profileId,
                )
                .catch(() => null)
            : null;
        const saved =
          pickFreshestWorkspaceRecord(
            refreshedRecord,
            state.persistedRecord ?? state.computedRecord,
          ) ??
          state.persistedRecord ??
          state.computedRecord;

        const persistedLogs =
          saved &&
          typeof (service as { getReviewLogsForRecord?: unknown })
            .getReviewLogsForRecord === 'function'
            ? await service
                .getReviewLogsForRecord(saved.id, profileId)
                .catch(() => null)
            : null;

        if (currentGeneration !== generation.current) return;
        pending.current.delete(active.number);
        if (saved) {
          setEntries((current) =>
            current.map((entry) =>
              entry.number === active.number
                ? {
                    ...entry,
                    record: saved,
                    logs: Math.max(
                      entry.logs + 1,
                      Array.isArray(persistedLogs) ? persistedLogs.length : 0,
                    ),
                  }
                : entry,
            ),
          );
        }
      } finally {
        saving.current = false;
      }
    },
    [
      active,
      coords.bookId,
      coords.chapter,
      coords.translationId,
      profileId,
      referenceLabel,
      resolvedLang,
    ],
  );

  return {
    coords,
    verses,
    activeVerseIndex,
    selectVerse: (index) => {
      if (index >= 0 && index < entries.length) {
        setActive(index);
        setRevealed(0);
      }
    },
    verseText,
    referenceLabel,
    passageReference,
    status,
    statusMessage,
    retry: () => setAttempt((value) => value + 1),
    record,
    nextReviewAt: record?.nextReviewAt ? new Date(record.nextReviewAt) : null,
    words,
    revealed,
    revealAll: () => setRevealed(words.length),
    resetReveal: () => setRevealed(0),
    rate,
    compareWriting: (written) =>
      verseText.trim() && written.trim()
        ? compareWrittenRecall(written, verseText)
        : null,
    strategy:
      !record || record.fsrsState.stability <= 5
        ? 'progressive-masking'
        : record.fsrsState.stability <= 10
          ? 'flashcard'
          : 'recall-writing',
    reviewLogCount: active?.logs ?? 0,
  };
}

/** Legacy reference URLs, including ranges and disjoint verse selections. */
export function parseWorkspaceReference(
  reference: string,
): WorkspaceCoords | null {
  const match = /^(.+?)\s+(\d+)(?::([\d.,-]+))?$/.exec(reference.trim());
  if (!match) return null;
  const bookId = resolveBookIdFromText(match[1]);
  const chapter = Number(match[2]);
  const verseNumbers = parsePracticeSelection(match[3] ?? '1');
  if (!bookId || !Number.isSafeInteger(chapter) || chapter < 1 || !verseNumbers)
    return null;
  return {
    bookId,
    chapter,
    verse: verseNumbers[0],
    verseEnd:
      verseNumbers.length > 1
        ? verseNumbers[verseNumbers.length - 1]
        : undefined,
    verseNumbers,
    translationId: useSettingsStore.getState().bibleTranslation || 'lsg',
  };
}
export default useMemorizationWorkspace;
