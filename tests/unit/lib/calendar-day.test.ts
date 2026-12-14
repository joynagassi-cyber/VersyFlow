import { afterEach, describe, expect, it } from 'vitest';
import {
  addCalendarDays,
  calendarDayOffsetFromKey,
  isCalendarDateKey,
  localDateKey,
  resolveActivityDate,
} from '@/lib/calendar-day';

const originalTimezone = process.env.TZ;

afterEach(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

describe('calendar-day helpers', () => {
  it('uses civil dates across the spring daylight-saving transition', () => {
    process.env.TZ = 'America/New_York';

    const beforeMidnight = Date.parse('2025-03-09T04:59:59.000Z'); // Mar 8, 23:59 EST
    const afterMidnight = Date.parse('2025-03-09T05:00:00.000Z'); // Mar 9, 00:00 EST
    const afterClockJump = Date.parse('2025-03-09T07:00:00.000Z'); // Mar 9, 03:00 EDT

    expect(localDateKey(beforeMidnight)).toBe('2025-03-08');
    expect(localDateKey(afterMidnight)).toBe('2025-03-09');
    expect(localDateKey(afterClockJump)).toBe('2025-03-09');
    expect(calendarDayOffsetFromKey(localDateKey(afterClockJump), beforeMidnight)).toBe(1);
  });

  it('keeps both occurrences of a repeated fall-back hour on the same date', () => {
    process.env.TZ = 'America/New_York';

    const firstOneThirty = Date.parse('2025-11-02T05:30:00.000Z');
    const repeatedOneThirty = Date.parse('2025-11-02T06:30:00.000Z');

    expect(localDateKey(firstOneThirty)).toBe('2025-11-02');
    expect(localDateKey(repeatedOneThirty)).toBe('2025-11-02');
    expect(calendarDayOffsetFromKey(localDateKey(repeatedOneThirty), firstOneThirty)).toBe(0);
  });

  it('preserves the saved activity date when the device timezone changes', () => {
    const recordedAt = Date.parse('2025-01-01T08:30:00.000Z');
    process.env.TZ = 'America/Los_Angeles';
    const savedActivityDate = localDateKey(recordedAt);

    process.env.TZ = 'Pacific/Honolulu';
    expect(savedActivityDate).toBe('2025-01-01');
    expect(localDateKey(recordedAt)).toBe('2024-12-31');
    expect(resolveActivityDate(savedActivityDate, recordedAt)).toBe('2025-01-01');
    expect(resolveActivityDate(undefined, recordedAt)).toBe('2024-12-31');
  });

  it('adds Gregorian calendar dates without relying on 24-hour durations', () => {
    expect(addCalendarDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addCalendarDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addCalendarDays('2025-03-09', -1)).toBe('2025-03-08');
    expect(isCalendarDateKey('2024-02-29')).toBe(true);
    expect(isCalendarDateKey('2025-02-29')).toBe(false);
    expect(isCalendarDateKey('2025-3-09')).toBe(false);
  });
});
