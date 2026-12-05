const { scoreTeam, riskLevelFor } = require('../src/services/riskScoring');

const NOW = new Date('2026-12-05T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(NOW.getTime() - n * DAY_MS);

// Builds check-ins for `people` users on each of the given days.
function checkIns({ people = 3, days = [1, 2, 3], mood = 7, stress = 4 }) {
  const rows = [];
  for (const day of days) {
    for (let p = 0; p < people; p += 1) {
      rows.push({ userId: `u${p}`, moodScore: mood, stressLevel: stress, submittedAt: daysAgo(day) });
    }
  }
  return rows;
}

const score = (rows, memberCount = 3) => scoreTeam(rows, { memberCount, minGroupSize: 3, now: NOW });

describe('scoreTeam', () => {
  it('refuses to score fewer than three people, to protect privacy', () => {
    expect(score(checkIns({ people: 2 }), 2)).toBeNull();
  });

  it('ignores check-ins older than two weeks', () => {
    expect(score(checkIns({ days: [15, 20] }))).toBeNull();
  });

  it('gives a healthy, fully engaged team a low score with no warning factors', () => {
    const risk = score(checkIns({ mood: 8, stress: 3 }));
    expect(risk).toMatchObject({ riskScore: 0, riskLevel: 'LOW', factors: [] });
    expect(risk.recommendations).toHaveLength(1);
  });

  it('flags low mood and high stress, with a recommendation for each', () => {
    const risk = score(checkIns({ mood: 3, stress: 9 }));
    // Worst mood (40) + worst stress (30); full participation and no trend.
    expect(risk).toMatchObject({ riskScore: 70, riskLevel: 'HIGH', factors: ['low_mood', 'high_stress'] });
    expect(risk.recommendations).toHaveLength(2);
  });

  it('flags a falling mood when both weeks have enough people', () => {
    const rows = [...checkIns({ days: [10, 11], mood: 8 }), ...checkIns({ days: [1, 2], mood: 6 })];
    const risk = score(rows);
    expect(risk.factors).toEqual(['declining_mood']);
    // Mood averages 7 over the window (0 points); a 2-point drop is the full 15.
    expect(risk.riskScore).toBe(15);
  });

  it('skips the trend when one week has too few people', () => {
    const rows = [
      ...checkIns({ days: [10], mood: 9, people: 1 }),
      ...checkIns({ days: [1, 2], mood: 7 }),
    ];
    expect(score(rows).factors).not.toContain('declining_mood');
  });

  it('flags low participation', () => {
    const risk = score(checkIns({ mood: 8, stress: 3 }), 10); // 3 of 10 answered
    expect(risk.factors).toEqual(['low_participation']);
    expect(risk.riskScore).toBe(12); // (0.7 - 0.3) / 0.5 * 15
  });

  it('copes with check-ins that have no stress answer', () => {
    expect(score(checkIns({ mood: 8, stress: undefined })).riskScore).toBe(0);
  });
});

describe('riskLevelFor', () => {
  it.each([
    [0, 'LOW'],
    [39, 'LOW'],
    [40, 'MEDIUM'],
    [69, 'MEDIUM'],
    [70, 'HIGH'],
    [84, 'HIGH'],
    [85, 'CRITICAL'],
    [100, 'CRITICAL'],
  ])('%i is %s', (value, level) => {
    expect(riskLevelFor(value)).toBe(level);
  });
});
