import { cleanThresholds, DEFAULT_THRESHOLDS, formatMs, isNewBest, resultHeadline, resultStats, shareText, starsFor, starsLabel, tally } from './results-screen.logic';

it('gives stars by the default bands: 40%, 70%, 90%', () => {
  expect(starsFor(0, 10)).toBe(0);
  expect(starsFor(3, 10)).toBe(0);
  expect(starsFor(4, 10)).toBe(1);
  expect(starsFor(6, 10)).toBe(1);
  expect(starsFor(7, 10)).toBe(2);
  expect(starsFor(8, 10)).toBe(2);
  expect(starsFor(9, 10)).toBe(3);
  expect(starsFor(10, 10)).toBe(3);
  expect(DEFAULT_THRESHOLDS).toEqual([0.4, 0.7, 0.9]);
});

it('lands exactly on a band whatever the round count', () => {
  for (const tens of [1, 2, 3, 5, 7, 10]) {
    expect(starsFor(tens * 4 - 1, tens * 10)).toBe(0);
    expect(starsFor(tens * 4, tens * 10)).toBe(1);
    expect(starsFor(tens * 7, tens * 10)).toBe(2);
    expect(starsFor(tens * 9, tens * 10)).toBe(3);
  }
  expect(starsFor(2, 5)).toBe(1);
  expect(starsFor(1, 1)).toBe(3);
});

it('gives no stars for no rounds or junk, and holds correct inside the rounds', () => {
  expect(starsFor(0, 0)).toBe(0);
  expect(starsFor(5, 0)).toBe(0);
  expect(starsFor(5, -3)).toBe(0);
  expect(starsFor(NaN, 10)).toBe(0);
  expect(starsFor(5, NaN)).toBe(0);
  expect(starsFor(5, Infinity)).toBe(0);
  expect(starsFor('8' as unknown as number, 10)).toBe(0);
  expect(starsFor(15, 10)).toBe(3);
  expect(starsFor(-4, 10)).toBe(0);
  expect(tally(15, 10)).toEqual({ correct: 10, rounds: 10 });
  expect(tally(2.6, 4.4)).toEqual({ correct: 3, rounds: 4 });
  expect(tally(NaN, NaN)).toEqual({ correct: 0, rounds: 0 });
});

it('takes custom thresholds in any order and repairs bad ones', () => {
  expect(starsFor(5, 10, [0.5, 0.6, 1])).toBe(1);
  expect(starsFor(6, 10, [0.5, 0.6, 1])).toBe(2);
  expect(starsFor(9, 10, [0.5, 0.6, 1])).toBe(2);
  expect(starsFor(10, 10, [0.5, 0.6, 1])).toBe(3);
  expect(starsFor(6, 10, [1, 0.5, 0.6])).toBe(2);
  expect(cleanThresholds([1, 0.5, 0.6])).toEqual([0.5, 0.6, 1]);
  expect(cleanThresholds([-1, 2, 0.5])).toEqual([0, 0.5, 1]);
  expect(cleanThresholds([NaN, 0.8])).toEqual([0.4, 0.8, 0.9]);
  expect(cleanThresholds([])).toEqual([0.4, 0.7, 0.9]);
  expect(cleanThresholds(undefined)).toEqual([0.4, 0.7, 0.9]);
  expect(cleanThresholds('no' as unknown as number[])).toEqual([0.4, 0.7, 0.9]);
  expect(cleanThresholds([0.1, 0.2, 0.3, 0.99])).toEqual([0.1, 0.2, 0.3]);
  // A threshold of 0 is always met, but only by a run that has rounds.
  expect(starsFor(0, 10, [0, 0.5, 1])).toBe(1);
  expect(starsFor(0, 0, [0, 0, 0])).toBe(0);
});

it('words the stars for screen readers', () => {
  expect(starsLabel(0)).toBe('0 of 3 stars');
  expect(starsLabel(2)).toBe('2 of 3 stars');
  expect(starsLabel(9)).toBe('3 of 3 stars');
  expect(starsLabel(NaN)).toBe('0 of 3 stars');
});

it('picks a headline per band', () => {
  expect(resultHeadline(10, 10)).toBe('Clean sweep');
  expect(resultHeadline(1, 1)).toBe('Clean sweep');
  expect(resultHeadline(9, 10)).toBe('Strong run');
  expect(resultHeadline(7, 10)).toBe('Strong run');
  expect(resultHeadline(6, 10)).toBe('Getting there');
  expect(resultHeadline(4, 10)).toBe('Getting there');
  expect(resultHeadline(3, 10)).toBe('Keep at it');
  expect(resultHeadline(0, 10)).toBe('Keep at it');
  expect(resultHeadline(0, 0)).toBe('Nothing played');
  expect(resultHeadline(NaN, NaN)).toBe('Nothing played');
  expect(resultHeadline(12, 10)).toBe('Clean sweep');
});

it('formats milliseconds as seconds, and a dash when there is no time', () => {
  expect(formatMs(840)).toBe('0.84s');
  expect(formatMs(1234)).toBe('1.23s');
  expect(formatMs(0)).toBe('0.00s');
  expect(formatMs(61500)).toBe('61.50s');
  expect(formatMs(null)).toBe('–');
  expect(formatMs(undefined)).toBe('–');
  expect(formatMs(NaN)).toBe('–');
  expect(formatMs(-5)).toBe('–');
});

it('lists only the rows it has numbers for', () => {
  expect(resultStats({ correct: 8, rounds: 10 })).toEqual([{ key: 'right', label: 'Right', value: '8 of 10' }]);
  expect(resultStats({ correct: 8, rounds: 10, bestStreak: 5, averageMs: 840 })).toEqual([
    { key: 'right', label: 'Right', value: '8 of 10' },
    { key: 'streak', label: 'Best streak', value: '5' },
    { key: 'time', label: 'Average time', value: '0.84s' },
  ]);
  expect(resultStats({ correct: 8, rounds: 10, bestStreak: 0, averageMs: null }).map((r) => r.key)).toEqual(['right', 'streak']);
  expect(resultStats({ correct: 8, rounds: 10, bestStreak: NaN, averageMs: NaN }).map((r) => r.key)).toEqual(['right']);
  expect(resultStats({ correct: 99, rounds: 10 })[0].value).toBe('10 of 10');
});

it('adds the personal best row only when the old best was beaten', () => {
  expect(resultStats({ correct: 8, rounds: 10, previousBest: 6 }).at(-1)).toEqual({ key: 'best', label: 'Personal best', value: 'Up from 6' });
  expect(resultStats({ correct: 8, rounds: 10, previousBest: 8 }).map((r) => r.key)).toEqual(['right']);
  expect(resultStats({ correct: 8, rounds: 10, previousBest: 9 }).map((r) => r.key)).toEqual(['right']);
  expect(resultStats({ correct: 8, rounds: 10, previousBest: null }).map((r) => r.key)).toEqual(['right']);
});

it('knows a new best', () => {
  expect(isNewBest({ correct: 8, rounds: 10, previousBest: 7 })).toBe(true);
  expect(isNewBest({ correct: 1, rounds: 10, previousBest: 0 })).toBe(true);
  expect(isNewBest({ correct: 8, rounds: 10, previousBest: 8 })).toBe(false);
  expect(isNewBest({ correct: 8, rounds: 10, previousBest: 9 })).toBe(false);
  expect(isNewBest({ correct: 8, rounds: 10 })).toBe(false);
  expect(isNewBest({ correct: 8, rounds: 10, previousBest: null })).toBe(false);
  expect(isNewBest({ correct: 8, rounds: 10, previousBest: NaN })).toBe(false);
  expect(isNewBest({ correct: 0, rounds: 10, previousBest: 0 })).toBe(false);
  expect(isNewBest({ correct: 5, rounds: 0, previousBest: 0 })).toBe(false);
  // The count that is compared is the one shown: 15 of 10 is 10.
  expect(isNewBest({ correct: 15, rounds: 10, previousBest: 10 })).toBe(false);
});

it('writes one plain line to share', () => {
  expect(shareText({ correct: 8, rounds: 10, title: 'Colour clash' })).toBe('I got 8 of 10 in Colour clash.');
  expect(shareText({ correct: 8, rounds: 10 })).toBe('I got 8 of 10.');
  expect(shareText({ correct: 8, rounds: 10, title: '   ' })).toBe('I got 8 of 10.');
  expect(shareText({ correct: 8, rounds: 10, title: ' Quiz ', previousBest: 5 })).toBe('I got 8 of 10 in Quiz. A new personal best.');
  expect(shareText({ correct: 12, rounds: 10 })).toBe('I got 10 of 10.');
  expect(shareText({ correct: 8, rounds: 10 })).not.toMatch(/\n/);
});

it('takes a game session summary field for field', () => {
  const summary = { rounds: 6, correct: 5, best: 4, averageMs: 912 as number | null, answers: [] };
  const rows = resultStats({ correct: summary.correct, rounds: summary.rounds, bestStreak: summary.best, averageMs: summary.averageMs });
  expect(rows.map((r) => r.value)).toEqual(['5 of 6', '4', '0.91s']);
});
