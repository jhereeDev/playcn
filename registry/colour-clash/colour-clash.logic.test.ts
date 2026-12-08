import { assertRound, createClashRound, DEFAULT_INKS, explain, roundProblem, scoreClash } from './colour-clash.logic';

describe('createClashRound', () => {
  it('is the same round for the same seed', () => {
    expect(createClashRound({ seed: 11 })).toEqual(createClashRound({ seed: 11 }));
  });

  it('always makes a playable round with the trap among the options', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const r = createClashRound({ seed });
      expect(roundProblem(r)).toBeNull();
      expect(r.options).toHaveLength(4);
      expect(DEFAULT_INKS).toContain(r.word as (typeof DEFAULT_INKS)[number]);
      const trap = r.ask === 'ink' ? r.word : r.ink;
      expect(r.options).toContain(trap);
    }
  });

  it('mixes asks, and sometimes the word and ink agree', () => {
    const rounds = Array.from({ length: 1000 }, (_, seed) => createClashRound({ seed }));
    const inkShare = rounds.filter((r) => r.ask === 'ink').length / rounds.length;
    const matchShare = rounds.filter((r) => r.word === r.ink).length / rounds.length;
    expect(inkShare).toBeGreaterThan(0.6);
    expect(inkShare).toBeLessThan(0.8);
    expect(matchShare).toBeGreaterThan(0.12);
    expect(matchShare).toBeLessThan(0.28);
  });

  it('honours ask, choices, inks and matchChance', () => {
    expect(createClashRound({ seed: 1, ask: 'word' }).ask).toBe('word');
    expect(createClashRound({ seed: 1, choices: 2 }).options).toHaveLength(2);
    expect(createClashRound({ seed: 1, choices: 99 }).options).toHaveLength(5);
    const two = createClashRound({ seed: 4, inks: ['black', 'white'], matchChance: 0 });
    expect(two.word).not.toBe(two.ink);
    expect([...two.options].sort()).toEqual(['black', 'white']);
    expect(createClashRound({ seed: 5, matchChance: 1 }).ink).toBe(createClashRound({ seed: 5, matchChance: 1 }).word);
  });

  it('rejects too few inks and ignores non-finite numbers', () => {
    expect(() => createClashRound({ inks: ['red', 'red'] })).toThrow(/at least 2/);
    const r = createClashRound({ seed: NaN, choices: NaN, matchChance: NaN });
    expect(r.options).toHaveLength(4);
  });
});

describe('rounds, scoring and explanations', () => {
  const round = { word: 'red', ink: 'blue', ask: 'ink' as const, options: ['green', 'red', 'blue', 'orange'], answer: 'blue' };

  it('scores a pick, a miss and a timeout', () => {
    expect(scoreClash(round, 'blue', 812.4)).toEqual({ correct: true, picked: 'blue', answer: 'blue', ms: 812, timedOut: false });
    expect(scoreClash(round, 'red', 500).correct).toBe(false);
    expect(scoreClash(round, null, 3000)).toMatchObject({ correct: false, timedOut: true, picked: null });
  });

  it('explains the clash, and says nothing when they agree', () => {
    expect(explain(round)).toBe('The word says red, but it is printed in blue.');
    expect(explain({ ...round, ask: 'word', answer: 'red' })).toBe('It is printed in blue, but the word says red.');
    expect(explain({ ...round, ink: 'red', answer: 'red' })).toBe('');
  });

  it('rejects broken rounds with a reason', () => {
    expect(roundProblem({ ...round, answer: 'red' })).toMatch(/answer/);
    expect(roundProblem({ ...round, options: ['blue'] })).toMatch(/at least 2/);
    expect(roundProblem({ ...round, options: ['blue', 'blue'] })).toMatch(/repeat/);
    expect(roundProblem({ ...round, options: ['green', 'red'] })).toMatch(/include the answer/);
    expect(() => assertRound({ ...round, ask: 'size' as never })).toThrow(/playcn ColourClash/);
  });
});
