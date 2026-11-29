import { estimateRecall } from '@/domains/fsrs/retention';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { ReviewLike } from './chart-data';
const DAY = 86_400_000;
export interface MemoryAnchor {
  at: number;
  stability: number;
  recorded: boolean;
  rating?: string;
}
export interface RecallPoint {
  at: number;
  recall: number;
  baseline: number;
}
export function memoryAnchors(
  record: MemorizationRecord,
  logs: readonly ReviewLike[],
  now: number,
): MemoryAnchor[] {
  const canonicalId = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
  const anchors: MemoryAnchor[] = logs
    .filter(
      (log) =>
        (log.memorizationRecordId === record.id ||
          log.memorizationRecordId === canonicalId) &&
        Number.isFinite(log.answeredAt) &&
        log.answeredAt <= now &&
        Number.isFinite(log.stabilityAfter) &&
        log.stabilityAfter! > 0,
    )
    .map((log) => ({
      at: log.answeredAt,
      stability: log.stabilityAfter!,
      recorded: true,
      rating: log.rating,
    }));
  // A snapshot permits a projection, never an invented past review history.
  if (
    record.lastReviewedAt != null &&
    Number.isFinite(record.lastReviewedAt) &&
    record.lastReviewedAt <= now &&
    Number.isFinite(record.fsrsState?.stability) &&
    record.fsrsState?.stability > 0 &&
    !anchors.some((anchor) => anchor.at >= record.lastReviewedAt!)
  ) {
    anchors.push({
      at: record.lastReviewedAt,
      stability: record.fsrsState.stability,
      recorded: false,
    });
  }
  return [
    ...new Map(
      anchors.sort((a, b) => a.at - b.at).map((anchor) => [anchor.at, anchor]),
    ).values(),
  ];
}
export function buildForgettingCurve(
  record: MemorizationRecord,
  logs: readonly ReviewLike[],
  now: number,
  historyDays = 30,
  futureDays = 14,
) {
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(historyDays) ||
    historyDays <= 0 ||
    !Number.isFinite(futureDays) ||
    futureDays <= 0
  )
    return null;
  const anchors = memoryAnchors(record, logs, now);
  if (!anchors.length) return null;
  const first = anchors[0];
  const start = Math.max(first.at, now - historyDays * DAY);
  const end = now + futureDays * DAY;
  const dates = new Set<number>([start, now, end]);
  for (let at = start; at <= end; at += DAY / 4) dates.add(at);
  for (const anchor of anchors)
    if (anchor.at >= start) {
      if (anchor.at > start) dates.add(anchor.at - 1);
      dates.add(anchor.at);
    }
  const points: RecallPoint[] = [...dates]
    .sort((a, b) => a - b)
    .map((at) => {
      const active = [...anchors].reverse().find((anchor) => anchor.at <= at)!;
      return {
        at,
        recall: estimateRecall(active.stability, (at - active.at) / DAY)!,
        baseline: estimateRecall(first.stability, (at - first.at) / DAY)!,
      };
    });
  return {
    start,
    end,
    now,
    points,
    anchors,
    current: points.find((point) => point.at === now)!.recall,
    forecast: points[points.length - 1].recall,
  };
}
