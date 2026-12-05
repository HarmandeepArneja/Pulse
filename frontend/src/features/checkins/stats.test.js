import { describe, expect, it } from 'vitest';
import { average, currentStreak, dailySeries, summarize, toLocalDateKey } from './stats';

// Fixed "now" so tests don't depend on when they run.
const today = new Date(2026, 11, 5, 15, 0); // 5 Dec 2026, 3pm local

function daysAgo(n, hour = 10) {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const checkIn = (n, moodScore, stressLevel, hour) => ({
  submittedAt: daysAgo(n, hour),
  moodScore,
  stressLevel,
});

describe('average', () => {
  it('ignores missing values and rounds to one decimal', () => {
    expect(average([7, null, 8, undefined, 8])).toBe(7.7);
  });

  it('returns null when there is nothing to average', () => {
    expect(average([null, undefined])).toBeNull();
  });
});

describe('dailySeries', () => {
  it('returns one entry per day, oldest first, with gaps as null', () => {
    const series = dailySeries([checkIn(0, 8, 3), checkIn(2, 4, 9)], 3, today);
    expect(series.map((d) => d.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect(series.map((d) => d.mood)).toEqual([4, null, 8]);
    expect(series.map((d) => d.stress)).toEqual([9, null, 3]);
  });

  it('averages several check-ins on the same day', () => {
    const series = dailySeries([checkIn(0, 6, 2, 9), checkIn(0, 9, 4, 17)], 1, today);
    expect(series[0]).toMatchObject({ mood: 7.5, stress: 3, count: 2 });
  });
});

describe('currentStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(currentStreak([checkIn(0, 5), checkIn(1, 5), checkIn(2, 5), checkIn(4, 5)], today)).toBe(3);
  });

  it('keeps yesterday’s streak alive before today’s check-in', () => {
    expect(currentStreak([checkIn(1, 5), checkIn(2, 5)], today)).toBe(2);
  });

  it('is zero after a missed day', () => {
    expect(currentStreak([checkIn(2, 5)], today)).toBe(0);
  });
});

describe('summarize', () => {
  it('compares the last 14 days with the 14 before', () => {
    const data = [checkIn(1, 8, 2), checkIn(3, 6, 4), checkIn(20, 5, 7)];
    expect(summarize(data, today)).toMatchObject({
      averageMood: 7,
      moodChange: 2,
      averageStress: 3,
      recentCount: 2,
      checkedInToday: false,
    });
  });

  it('has no trend without earlier data', () => {
    expect(summarize([checkIn(0, 7)], today)).toMatchObject({ moodChange: null, checkedInToday: true });
  });
});

describe('toLocalDateKey', () => {
  it('uses the local calendar day', () => {
    expect(toLocalDateKey(new Date(2026, 0, 9, 23, 30))).toBe('2026-01-09');
  });
});
