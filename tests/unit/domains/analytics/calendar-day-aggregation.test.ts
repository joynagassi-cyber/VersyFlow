import { afterEach, describe, expect, it } from 'vitest';
import type { ReviewLogEntry } from '@/domains/memorization/entities';
import {
  heatmapMatrix,
  reviewsPerDay,
  stabilitySeries,
  weekdayProfile,
  type ReviewLike,
} from '@/domains/analytics/chart-data';
import { computeRetentionCurve } from '@/capabilities/analytics/store';
import { localDateKey } from '@/lib/calendar-day';

const originalTimezone = process.env.TZ;

afterEach(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

function log(
  id: string,
  answeredAt: number,
  rating: ReviewLogEntry['rating'],
  activityDate: string,
): ReviewLogEntry {
  return {
    id,
    memorizationRecordId: 'record-1',
    answeredAt,
    activityDate,
    rating,
    actualInterval: null,
    predictedInterval: 1,
    stabilityBefore: 1,
    stabilityAfter: 2,
    difficultyBefore: 5,
    difficultyAfter: 4,
    wordPerformance: [],
  };
}

describe('local-day analytics', () => {
  it('keeps day series, stability buckets and heatmap aligned across spring DST', () => {
    process.env.TZ = 'America/New_York';
    const logs: ReviewLike[] = [
      {
        answeredAt: Date.parse('2025-03-09T04:30:00.000Z'), // Mar 8, 23:30 EST
        rating: 'good',
        stabilityAfter: 2,
      },
      {
        answeredAt: Date.parse('2025-03-09T07:30:00.000Z'), // Mar 9, 03:30 EDT
        rating: 'good',
        stabilityAfter: 4,
      },
      {
        answeredAt: Date.parse('2025-03-10T12:30:00.000Z'), // Mar 10, 08:30 EDT
        rating: 'good',
        stabilityAfter: 6,
      },
    ];
    const today = Date.parse('2025-03-10T16:00:00.000Z');
    const perDay = reviewsPerDay(logs, 3, today);

    expect(perDay).toEqual([
      { date: '2025-03-08', count: 1 },
      { date: '2025-03-09', count: 1 },
      { date: '2025-03-10', count: 1 },
    ]);
    expect(stabilitySeries(logs, 3, 3, today).map((point) => point.value)).toEqual([2, 4, 6]);
    const heatmap = heatmapMatrix(reviewsPerDay(logs, 14, today), 2, today);
    expect(heatmap.total).toBe(3);
    expect(heatmap.max).toBe(1);
  });

  it('groups the repeated fall-back hour into one local civil day', () => {
    process.env.TZ = 'America/New_York';
    const logs: ReviewLike[] = [
      { answeredAt: Date.parse('2025-11-02T05:30:00.000Z'), rating: 'good' },
      { answeredAt: Date.parse('2025-11-02T06:30:00.000Z'), rating: 'again' },
    ];
    const perDay = reviewsPerDay(logs, 1, Date.parse('2025-11-02T18:00:00.000Z'));
    expect(perDay).toEqual([{ date: '2025-11-02', count: 2 }]);
  });

  it('uses the stored activity date after travel changes the current timezone', () => {
    const answeredAt = Date.parse('2025-01-01T08:30:00.000Z');
    process.env.TZ = 'America/Los_Angeles';
    const savedDate = localDateKey(answeredAt);
    expect(savedDate).toBe('2025-01-01');

    process.env.TZ = 'Pacific/Honolulu';
    expect(localDateKey(answeredAt)).toBe('2024-12-31');
    const review: ReviewLike = {
      answeredAt,
      activityDate: savedDate,
      rating: 'good',
      stabilityAfter: 5,
    };
    const perDay = reviewsPerDay([review], 2, Date.parse('2025-01-01T12:00:00.000Z'));
    expect(perDay).toEqual([
      { date: '2024-12-31', count: 0 },
      { date: '2025-01-01', count: 1 },
    ]);
    expect(weekdayProfile([review])).toEqual([0, 0, 0, 1, 0, 0, 0]);

    const retention = computeRetentionCurve([
      log('one', answeredAt, 'good', savedDate),
      log('two', answeredAt + 1_000, 'again', savedDate),
    ]);
    expect(retention).toEqual([{ date: '2025-01-01', retention: 0.5 }]);
  });
});
