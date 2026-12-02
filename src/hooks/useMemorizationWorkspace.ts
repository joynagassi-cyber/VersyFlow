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
  type WordAttemptObservation,
} from '@/services/local-memorization-service';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useSettingsStore } from '@/store/settings-store';
import {
  fsrsRatingToString,
  mergeAppliedAttempts,
  type MemorizationRecord,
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

interface PendingWorkspaceRating {
  rating: FsrsRating;
  record: MemorizationRecord;
  persistedRecord: MemorizationRecord | null;
  logEntry: Omit<ReviewLogEntry, 'id'>;
  recordSaved: boolean;
  logSaved: boolean;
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
        const nowMs = Date.now();
        const service = getMemorizationService(profileId);
        // Retry a failed record or review_log write idempotently without applying FSRS twice.
        let pendingState = pending.current.get(active.number);
        if (
          !pendingState ||
          (!pendingState.recordSaved && pendingState.rating !== rating)
        ) {
          const engineSnapshot =
            typeof (active.engine as { captureVerseSnapshot?: unknown })
              .captureVerseSnapshot === 'function'
              ? active.engine.captureVerseSnapshot()
              : null;
          const liveExisting =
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
          const baseRecord = liveExisting ?? active.record ?? null;
          if (
            typeof (active.engine as { syncCurrentVerseRecord?: unknown })
              .syncCurrentVerseRecord === 'function'
          ) {
            active.engine.syncCurrentVerseRecord(baseRecord);
          } else if (
            baseRecord &&
            typeof (active.engine as { syncRecord?: unknown }).syncRecord ===
              'function'
          ) {
            active.engine.syncRecord(baseRecord);
          }

          const priorState = baseRecord?.fsrsState ?? null;
          let computed: MemorizationRecord | null = null;
          try {
            computed = await active.engine.rateCurrentVerse(rating);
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

          // Reconcile modality-specific FSRS pacing when full FSRS state is present
          let nextFsrsState = computed.fsrsState;
          let nextReviewAt = computed.nextReviewAt ?? nowMs + 86_400_000;
          if (
            context?.modality &&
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
              modality: context.modality,
              rating,
              maskRatio: context.maskRatio,
              now: nowMs,
            });
            nextFsrsState = reconciled.state;
            nextReviewAt = reconciled.due.getTime();
          }

          const mergedWords = mergeWordPerformance(
            baseRecord?.wordPerformance ?? computed.wordPerformance,
            context?.wordObservations,
          );
          const addedMinutes =
            context?.durationMs && context.durationMs > 0
              ? Number((context.durationMs / 60_000).toFixed(2))
              : 0.25;

          const mergedAttempts = mergeAppliedAttempts(
            baseRecord?.appliedAttempts,
            computed.appliedAttempts,
          );

          const result: MemorizationRecord = {
            ...computed,
            endVerse: undefined,
            targetType: 'single-verse',
            bibleVerseReference:
              baseRecord?.bibleVerseReference && baseRecord.bibleVerseReference.includes(':')
                ? baseRecord.bibleVerseReference
                : referenceLabel,
            fsrsState: nextFsrsState,
            nextReviewAt,
            lastReviewedAt: nowMs,
            wordPerformance: mergedWords,
            totalReviewMinutes: Number(
              ((baseRecord?.totalReviewMinutes ?? 0) + addedMinutes).toFixed(2),
            ),
            favorite: baseRecord?.favorite ?? false,
            tags: baseRecord?.tags ?? [],
            createdAt: baseRecord?.createdAt ?? computed.createdAt,
            ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
          };

          const logEntry: Omit<ReviewLogEntry, 'id'> = {
            memorizationRecordId: result.id,
            answeredAt: nowMs,
            rating: fsrsRatingToString(rating),
            actualInterval:
              baseRecord?.lastReviewedAt != null
                ? Math.max(0, Math.round((nowMs - baseRecord.lastReviewedAt) / 86_400_000))
                : null,
            predictedInterval: Math.max(
              0,
              Math.round(((result.nextReviewAt ?? nowMs) - nowMs) / 86_400_000),
            ),
            stabilityBefore: priorState?.stability ?? 0,
            stabilityAfter: result.fsrsState?.stability ?? 0,
            difficultyBefore: priorState?.difficulty ?? 0,
            difficultyAfter: result.fsrsState?.difficulty ?? 0,
            wordPerformance: (result.wordPerformance ?? []).map((w) => {
              const total = (w.totalAttempts ?? 0) || w.correctRecalls + w.failedRecalls;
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

          pendingState = {
            rating,
            record: result,
            persistedRecord: null,
            logEntry,
            recordSaved: false,
            logSaved: false,
          };
          pending.current.set(active.number, pendingState);
        }

        if (!pendingState.recordSaved) {
          await service.saveMemorizedRecord(pendingState.record, profileId);
          const persistedRecord =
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
          const saved = persistedRecord ?? pendingState.record;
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
          pendingState.persistedRecord = saved;
          pendingState.logEntry = {
            ...pendingState.logEntry,
            memorizationRecordId: saved.id,
          };
          pendingState.recordSaved = true;
        }

        const saved = pendingState.persistedRecord ?? pendingState.record;

        // Persist immutable review log (surface failures so caller can alert & retry idempotently).
        if (typeof (service as { saveReviewLog?: unknown }).saveReviewLog === 'function') {
          if (!pendingState.logSaved) {
            await service.saveReviewLog(pendingState.logEntry, profileId);
            pendingState.logSaved = true;
          }
          void streakService.incrementStreak().catch(() => {});
          notifyPracticeCompleted(resolvedLang);
        } else {
          pendingState.logSaved = true;
        }

        if (currentGeneration !== generation.current) return;
        pending.current.delete(active.number);
        setEntries((current) =>
          current.map((entry) =>
            entry.number === active.number
              ? { ...entry, record: saved, logs: entry.logs + 1 }
              : entry,
          ),
        );
      } finally {
        saving.current = false;
      }
    },
    [active, profileId, referenceLabel, resolvedLang],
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
