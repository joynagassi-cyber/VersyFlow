import { describe, expect, it } from 'vitest';
import { fsrs } from 'ts-fsrs';
import { estimateRecall } from '@/domains/fsrs/retention';
import { buildForgettingCurve } from '@/domains/analytics/forgetting-curve';
import type { MemorizationRecord } from '@/domains/memorization/entities';
const DAY = 86400000;
const now = Date.UTC(2026, 10, 25);
const record = {
  id: 'one',
  bookId: 'joh',
  chapterNumber: 3,
  verseNumber: 16,
  translationId: 'lsg',
  fsrsState: { stability: 12 },
} as MemorizationRecord;
describe('FSRS forgetting curve', () => {
  it('uses production library and reaches 90% at stability', () => {
    expect(estimateRecall(10, 10)).toBeCloseTo(0.9, 8);
    expect(estimateRecall(10, 4)).toBe(fsrs().forgetting_curve(4, 10));
    expect(estimateRecall(0, 4)).toBeNull();
    expect(estimateRecall(Infinity, 4)).toBeNull();
    expect(estimateRecall(2, -1)).toBeNull();
  });
  it('never invents an empty history', () =>
    expect(buildForgettingCurve(record, [], now)).toBeNull());
  it('uses only matching historical reviews, includes discontinuities and counterfactual', () => {
    const curve = buildForgettingCurve(
      record,
      [
        {
          memorizationRecordId: 'one',
          answeredAt: now - 5 * DAY,
          rating: 'good',
          stabilityAfter: 2,
        },
        {
          memorizationRecordId: 'one',
          answeredAt: now - DAY,
          rating: 'good',
          stabilityAfter: 12,
        },
        {
          memorizationRecordId: 'other',
          answeredAt: now,
          rating: 'easy',
          stabilityAfter: 100,
        },
        {
          memorizationRecordId: 'one',
          answeredAt: now + DAY,
          rating: 'easy',
          stabilityAfter: 100,
        },
      ],
      now,
    )!;
    expect(curve.anchors).toHaveLength(2);
    expect(curve.points.find((p) => p.at === now - DAY)?.recall).toBe(1);
    expect(curve.current).toBeGreaterThan(
      curve.points.find((p) => p.at === now)!.baseline,
    );
    expect(curve.forecast).toBeLessThan(curve.current);
    expect(curve.points.every((p) => p.recall >= 0 && p.recall <= 1)).toBe(
      true,
    );
  });
  it('rejects corrupt snapshots and keeps failures capable of lowering stability', () => {
    expect(
      buildForgettingCurve(
        {
          ...record,
          lastReviewedAt: now,
          fsrsState: { ...record.fsrsState, stability: Infinity },
        },
        [],
        now,
      ),
    ).toBeNull();
    expect(buildForgettingCurve(record, [], NaN)).toBeNull();
    const curve = buildForgettingCurve(
      record,
      [
        {
          memorizationRecordId: 'one',
          answeredAt: now - 2 * DAY,
          rating: 'good',
          stabilityAfter: 20,
        },
        {
          memorizationRecordId: 'one',
          answeredAt: now - DAY,
          rating: 'again',
          stabilityAfter: 0.5,
        },
      ],
      now,
    )!;
    expect(curve.current).toBeLessThan(
      curve.points.find((point) => point.at === now)!.baseline,
    );
  });
  it('supports a saved state without labeling it a logged review', () => {
    const curve = buildForgettingCurve(
      { ...record, lastReviewedAt: now - DAY },
      [],
      now,
    )!;
    expect(curve.anchors[0].recorded).toBe(false);
  });
});
