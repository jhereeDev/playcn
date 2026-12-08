import { headline, isDone, record, startSession, summarize } from './game-session.logic';

it('counts rounds, streaks and the best streak', () => {
  let s = startSession(5);
  for (const c of [true, true, false, true, true]) s = record(s, { correct: c, ms: 1000 });
  expect(isDone(s)).toBe(true);
  expect(s.streak).toBe(2);
  expect(s.best).toBe(2);
  expect(summarize(s)).toMatchObject({ rounds: 5, correct: 4, best: 2, averageMs: 1000 });
});

it('a finished session ignores more answers', () => {
  let s = record(startSession(1), { correct: true });
  s = record(s, { correct: false });
  expect(s.answers).toHaveLength(1);
});

it('averages only right answers that report a time, and cleans bad times', () => {
  let s = startSession(4);
  s = record(s, { correct: true, ms: 800.4 });
  s = record(s, { correct: true });
  s = record(s, { correct: false, ms: 100 });
  s = record(s, { correct: true, ms: NaN });
  expect(s.answers[0]).toEqual({ correct: true, ms: 800 });
  expect(s.answers[3]).toEqual({ correct: true });
  expect(summarize(s).averageMs).toBe(800);
  expect(summarize(record(startSession(1), { correct: false })).averageMs).toBeNull();
});

it('clamps the round count', () => {
  expect(startSession(0).rounds).toBe(1);
  expect(startSession(1000).rounds).toBe(100);
  expect(startSession(NaN).rounds).toBe(10);
});

it('headlines', () => {
  const sum = (correct: number, rounds: number) => ({ rounds, correct, best: 0, averageMs: null, answers: [] });
  expect(headline(sum(10, 10))).toBe('Perfect run');
  expect(headline(sum(8, 10))).toBe('Sharp');
  expect(headline(sum(5, 10))).toBe('Good run');
  expect(headline(sum(2, 10))).toBe('Warming up');
});
