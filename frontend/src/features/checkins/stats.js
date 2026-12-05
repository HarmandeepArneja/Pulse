// Pure functions that turn raw check-ins into what the dashboard shows.
// Keeping this logic out of React components means it can be unit tested
// with plain inputs and outputs, no rendering needed.

const DAY_MS = 24 * 60 * 60 * 1000;

// "YYYY-MM-DD" in the user's own time zone, so a 11pm check-in counts for
// the day the user experienced, not the UTC day.
export function toLocalDateKey(date) {
  const d = new Date(date);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function startOfLocalDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function average(values) {
  const present = values.filter((v) => typeof v === 'number');
  if (present.length === 0) return null;
  const mean = present.reduce((sum, v) => sum + v, 0) / present.length;
  return Math.round(mean * 10) / 10;
}

function groupByDay(checkIns) {
  const byDay = new Map();
  for (const checkIn of checkIns) {
    const key = toLocalDateKey(checkIn.submittedAt);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(checkIn);
  }
  return byDay;
}

// One entry per calendar day, oldest first. Days without a check-in get
// null values rather than a made-up number, so the chart shows a gap.
export function dailySeries(checkIns, days, today = new Date()) {
  const byDay = groupByDay(checkIns);
  const start = startOfLocalDay(today);
  const series = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(start.getTime() - offset * DAY_MS);
    const entries = byDay.get(toLocalDateKey(date)) ?? [];
    series.push({
      date: toLocalDateKey(date),
      label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      mood: average(entries.map((c) => c.moodScore)),
      stress: average(entries.map((c) => c.stressLevel)),
      count: entries.length,
    });
  }
  return series;
}

// Consecutive days with at least one check-in, ending today. If today has no
// check-in yet the streak isn't broken until the day is over, so we count
// back from yesterday instead.
export function currentStreak(checkIns, today = new Date()) {
  const days = new Set(checkIns.map((c) => toLocalDateKey(c.submittedAt)));
  let cursor = startOfLocalDay(today);
  if (!days.has(toLocalDateKey(cursor))) {
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  let streak = 0;
  while (days.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  return streak;
}

function withinLastDays(checkIns, from, to, today) {
  const end = startOfLocalDay(today).getTime() + DAY_MS - from * DAY_MS;
  const begin = startOfLocalDay(today).getTime() + DAY_MS - to * DAY_MS;
  return checkIns.filter((c) => {
    const t = new Date(c.submittedAt).getTime();
    return t >= begin && t < end;
  });
}

export function summarize(checkIns, today = new Date()) {
  const recent = withinLastDays(checkIns, 0, 14, today);
  const previous = withinLastDays(checkIns, 14, 28, today);
  const moodRecent = average(recent.map((c) => c.moodScore));
  const moodPrevious = average(previous.map((c) => c.moodScore));

  return {
    averageMood: moodRecent,
    moodChange:
      moodRecent !== null && moodPrevious !== null
        ? Math.round((moodRecent - moodPrevious) * 10) / 10
        : null,
    averageStress: average(recent.map((c) => c.stressLevel)),
    streak: currentStreak(checkIns, today),
    checkedInToday: checkIns.some((c) => toLocalDateKey(c.submittedAt) === toLocalDateKey(today)),
    recentCount: recent.length,
  };
}
