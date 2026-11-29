import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LocalBibleRepository } from '@/domains/bible/repository-local';
import { resolveBibleTextSource } from '@/services/bible-text-service';
import { getFsrsEngine } from '@/services/fsrs-factory';
import type { MemorizationSessionEngine } from '@/domains/memorization/session-engine';
import type { WrittenRecallResult } from '@/domains/memorization/comparison-engine';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useSettingsStore } from '@/store/settings-store';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { Rating as FsrsRating } from '@/domains/fsrs';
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
  rate: (rating: FsrsRating) => Promise<void>;
  compareWriting: (written: string) => WrittenRecallResult | null;
  strategy: string;
  reviewLogCount: number;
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
  const pending = useRef(new Map<number, MemorizationRecord>());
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
    // A stalled asset/storage read must never leave an endless skeleton.
    // Mark this attempt obsolete so its eventual result cannot replace a retry.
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
  const bookName = bibleBookName(
    coords.bookId,
    i18n.resolvedLanguage || i18n.language,
  );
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
    async (rating: FsrsRating) => {
      if (!active || saving.current) throw new Error('Practice is not ready');
      saving.current = true;
      const currentGeneration = generation.current;
      try {
        // Retry a failed save without applying FSRS twice to the same answer.
        let result = pending.current.get(active.number);
        if (!result) {
          const computed = await active.engine.rateCurrentVerse(rating);
          if (!computed) throw new Error('No rating produced');
          result = {
            ...computed,
            favorite: active.record?.favorite ?? false,
            tags: active.record?.tags ?? [],
            createdAt: active.record?.createdAt ?? computed.createdAt,
          };
          pending.current.set(active.number, result);
        }
        await getMemorizationService(profileId).saveMemorizedRecord(
          result,
          profileId,
        );
        if (currentGeneration !== generation.current) return;
        pending.current.delete(active.number);
        const saved = result;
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
    [active, profileId],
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
