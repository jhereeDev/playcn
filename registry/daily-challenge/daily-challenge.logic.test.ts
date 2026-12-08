import { DAILY_GAMES, dailyPlan, dayKey, dayLabel, dayNumber, dayStreak, hashSeed, playedOn, streakLabel, withDay } from './daily-challenge.logic';

it('makes a day key on the local or the UTC calendar', () => {
  expect(dayKey(new Date(2026, 11, 8, 23, 59))).toBe('2026-12-08');
  expect(dayKey(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  expect(dayKey(new Date(Date.UTC(2026, 11, 8, 12)), 'utc')).toBe('2026-12-08');
  expect(() => dayKey(new Date('nope'))).toThrow(/valid Date/);
});

it('numbers real days and refuses the rest', () => {
  expect(dayNumber('1970-01-02')).toBe(1);
  expect(dayNumber('2026-12-09')! - dayNumber('2026-12-08')!).toBe(1);
  expect(dayNumber('2027-01-01')! - dayNumber('2026-12-31')!).toBe(1);
  expect(dayNumber('2026-02-30')).toBeNull();
  expect(dayNumber('2026-13-01')).toBeNull();
  expect(dayNumber('8 Dec')).toBeNull();
});

it('labels a day in words', () => {
  expect(dayLabel('2026-12-08')).toBe('Tuesday 8 December');
  expect(dayLabel('junk')).toBe('junk');
});

it('gives the same plan for the same day and a different one the next day', () => {
  const a = dailyPlan('2026-12-08');
  expect(a).toEqual(dailyPlan('2026-12-08'));
  expect(a).toHaveLength(5);
  expect(a).not.toEqual(dailyPlan('2026-12-09'));
  expect(hashSeed('2026-12-08')).toBe(hashSeed('2026-12-08'));
});

it('plays every game before any repeats, over many days', () => {
  for (let d = 1; d <= 300; d++) {
    const key = `2026-${String(1 + (d % 12)).padStart(2, '0')}-${String(1 + (d % 28)).padStart(2, '0')}`;
    const plan = dailyPlan(key, DAILY_GAMES, 6);
    expect(new Set(plan.slice(0, 3).map((r) => r.game)).size).toBe(3);
    expect(plan.slice(3).map((r) => r.game)).toEqual(plan.slice(0, 3).map((r) => r.game));
    expect(new Set(plan.map((r) => r.seed)).size).toBe(6);
  }
});

it('varies which game opens the day', () => {
  const firsts = new Set<string>();
  for (let d = 1; d <= 28; d++) firsts.add(dailyPlan(`2026-03-${String(d).padStart(2, '0')}`)[0].game);
  expect(firsts.size).toBe(3);
});

it('respects the games and clamps the rounds', () => {
  expect(dailyPlan('2026-12-08', ['odd-one-out'], 3).every((r) => r.game === 'odd-one-out')).toBe(true);
  expect(dailyPlan('2026-12-08', DAILY_GAMES, 0)).toHaveLength(1);
  expect(dailyPlan('2026-12-08', DAILY_GAMES, 999)).toHaveLength(100);
  expect(dailyPlan('2026-12-08', DAILY_GAMES, NaN)).toHaveLength(5);
  expect(() => dailyPlan('2026-12-08', [])).toThrow(/at least one/);
  expect(() => dailyPlan('2026-12-08', ['chess' as never])).toThrow(/at least one/);
});

it('counts a streak that ends today or yesterday', () => {
  expect(dayStreak(['2026-12-06', '2026-12-07', '2026-12-08'], '2026-12-08')).toBe(3);
  expect(dayStreak(['2026-12-06', '2026-12-07'], '2026-12-08')).toBe(2);
  expect(dayStreak(['2026-12-05', '2026-12-06'], '2026-12-08')).toBe(0);
  expect(dayStreak(['2026-12-04', '2026-12-06', '2026-12-07'], '2026-12-07')).toBe(2);
  expect(dayStreak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  expect(dayStreak(['2026-12-08', '2026-12-08', 'junk'], '2026-12-08')).toBe(1);
  expect(dayStreak(['2026-12-09'], '2026-12-08')).toBe(0);
  expect(dayStreak(undefined, '2026-12-08')).toBe(0);
  expect(dayStreak(['2026-12-08'], 'junk')).toBe(0);
});

it('adds a day without repeats, in order, without changing the list it was given', () => {
  const history = ['2026-12-07', '2026-12-05'];
  expect(withDay(history, '2026-12-08')).toEqual(['2026-12-05', '2026-12-07', '2026-12-08']);
  expect(withDay(history, '2026-12-07')).toEqual(['2026-12-05', '2026-12-07']);
  expect(withDay(undefined, '2026-12-08')).toEqual(['2026-12-08']);
  expect(withDay(['junk'], 'also junk')).toEqual([]);
  expect(history).toEqual(['2026-12-07', '2026-12-05']);
  expect(playedOn(history, '2026-12-07')).toBe(true);
  expect(playedOn(history, '2026-12-08')).toBe(false);
});

it('words the streak', () => {
  expect(streakLabel(0)).toBe('Start a streak today');
  expect(streakLabel(1)).toBe('1 day in a row');
  expect(streakLabel(4)).toBe('4 days in a row');
});
