import { assertRound, createReactionRound, DEFAULT_MAX_WAIT_MS, DEFAULT_MIN_WAIT_MS, explain, rate, RATING_LIMITS, roundProblem, scoreReaction, WAIT_CEILING_MS, WAIT_FLOOR_MS, waitRange } from './reaction-tap.logic';

describe('createReactionRound', () => {
  it('is the same round for the same seed', () => {
    expect(createReactionRound({ seed: 11 })).toEqual(createReactionRound({ seed: 11 }));
    expect(createReactionRound({ seed: 11, minWaitMs: 500, maxWaitMs: 900 })).toEqual(createReactionRound({ seed: 11, minWaitMs: 500, maxWaitMs: 900 }));
  });

  it('keeps thousands of seeded rounds inside the default range, as whole playable milliseconds', () => {
    for (let seed = 0; seed < 5000; seed++) {
      const r = createReactionRound({ seed });
      expect(roundProblem(r)).toBeNull();
      expect(Number.isInteger(r.waitMs)).toBe(true);
      expect(r.waitMs).toBeGreaterThanOrEqual(DEFAULT_MIN_WAIT_MS);
      expect(r.waitMs).toBeLessThanOrEqual(DEFAULT_MAX_WAIT_MS);
    }
  });

  it('keeps thousands of seeded rounds inside a custom range', () => {
    for (let seed = 0; seed < 3000; seed++) {
      const { waitMs } = createReactionRound({ seed, minWaitMs: 700, maxWaitMs: 1900 });
      expect(waitMs).toBeGreaterThanOrEqual(700);
      expect(waitMs).toBeLessThanOrEqual(1900);
    }
  });

  it('spreads the wait across the range, so the signal cannot be timed by habit', () => {
    const waits = Array.from({ length: 2000 }, (_, seed) => createReactionRound({ seed }).waitMs);
    const span = DEFAULT_MAX_WAIT_MS - DEFAULT_MIN_WAIT_MS;
    const thirds = [0, 1, 2].map((i) => waits.filter((w) => Math.min(2, Math.floor(((w - DEFAULT_MIN_WAIT_MS) / span) * 3)) === i).length / waits.length);
    for (const share of thirds) {
      expect(share).toBeGreaterThan(0.26);
      expect(share).toBeLessThan(0.4);
    }
    expect(new Set(waits).size).toBeGreaterThan(500);
  });

  it('makes random rounds inside the range when there is no seed', () => {
    for (let i = 0; i < 500; i++) {
      const { waitMs } = createReactionRound({ minWaitMs: 400, maxWaitMs: 600 });
      expect(waitMs).toBeGreaterThanOrEqual(400);
      expect(waitMs).toBeLessThanOrEqual(600);
    }
  });

  it('clamps and orders the range', () => {
    expect(waitRange()).toEqual({ minWaitMs: DEFAULT_MIN_WAIT_MS, maxWaitMs: DEFAULT_MAX_WAIT_MS });
    expect(waitRange({ minWaitMs: 0, maxWaitMs: 100 })).toEqual({ minWaitMs: WAIT_FLOOR_MS, maxWaitMs: WAIT_FLOOR_MS });
    expect(waitRange({ minWaitMs: -5000 }).minWaitMs).toBe(WAIT_FLOOR_MS);
    expect(waitRange({ minWaitMs: 5000 })).toEqual({ minWaitMs: 5000, maxWaitMs: 5000 });
    expect(waitRange({ minWaitMs: 4000, maxWaitMs: 2000 })).toEqual({ minWaitMs: 4000, maxWaitMs: 4000 });
    expect(waitRange({ minWaitMs: 1e9, maxWaitMs: 1e12 })).toEqual({ minWaitMs: WAIT_CEILING_MS, maxWaitMs: WAIT_CEILING_MS });
    expect(waitRange({ minWaitMs: 800.6, maxWaitMs: 1200.2 })).toEqual({ minWaitMs: 801, maxWaitMs: 1200 });
    expect(createReactionRound({ seed: 3, minWaitMs: 900, maxWaitMs: 900 }).waitMs).toBe(900);
    expect(createReactionRound({ seed: 3, minWaitMs: 1 }).waitMs).toBeGreaterThanOrEqual(WAIT_FLOOR_MS);
  });

  it('ignores non-finite numbers', () => {
    expect(waitRange({ minWaitMs: NaN, maxWaitMs: NaN })).toEqual({ minWaitMs: DEFAULT_MIN_WAIT_MS, maxWaitMs: DEFAULT_MAX_WAIT_MS });
    expect(waitRange({ minWaitMs: Infinity, maxWaitMs: -Infinity })).toEqual({ minWaitMs: DEFAULT_MIN_WAIT_MS, maxWaitMs: DEFAULT_MAX_WAIT_MS });
    const r = createReactionRound({ seed: NaN, minWaitMs: NaN, maxWaitMs: NaN });
    expect(r.waitMs).toBeGreaterThanOrEqual(DEFAULT_MIN_WAIT_MS);
    expect(r.waitMs).toBeLessThanOrEqual(DEFAULT_MAX_WAIT_MS);
  });
});

describe('scoring, rating and explanations', () => {
  const round = { waitMs: 2000 };

  it('scores a tap after the signal as the gap between them', () => {
    expect(scoreReaction(round, 2243.4)).toEqual({ correct: true, early: false, timedOut: false, ms: 243 });
    expect(scoreReaction(round, 2000)).toEqual({ correct: true, early: false, timedOut: false, ms: 0 });
  });

  it('scores a tap before the signal as a jump start with no time', () => {
    expect(scoreReaction(round, 1999)).toEqual({ correct: false, early: true, timedOut: false, ms: null });
    expect(scoreReaction(round, 0, 1000)).toEqual({ correct: false, early: true, timedOut: false, ms: null });
  });

  it('scores no tap, or a tap past the limit, as a timeout', () => {
    expect(scoreReaction(round, null)).toEqual({ correct: false, early: false, timedOut: true, ms: null });
    expect(scoreReaction(round, null, 1000)).toMatchObject({ timedOut: true, correct: false });
    expect(scoreReaction(round, 3001, 1000)).toEqual({ correct: false, early: false, timedOut: true, ms: null });
    expect(scoreReaction(round, 3000, 1000)).toMatchObject({ correct: true, ms: 1000 });
    expect(scoreReaction(round, NaN)).toMatchObject({ timedOut: true, ms: null });
  });

  it('has no limit when the limit is missing, zero or not a number', () => {
    expect(scoreReaction(round, 9000).ms).toBe(7000);
    expect(scoreReaction(round, 9000, 0).ms).toBe(7000);
    expect(scoreReaction(round, 9000, NaN).ms).toBe(7000);
  });

  it('exactly one of correct, early and timedOut is true', () => {
    for (let tap = 0; tap <= 4000; tap += 37) {
      const r = scoreReaction(round, tap, 1200);
      expect([r.correct, r.early, r.timedOut].filter(Boolean)).toHaveLength(1);
      expect(r.ms === null).toBe(!r.correct);
    }
  });

  it('rates a time by the documented bounds', () => {
    expect(RATING_LIMITS).toEqual({ lightning: 200, quick: 300, steady: 450 });
    expect(rate(0)).toBe('lightning');
    expect(rate(199)).toBe('lightning');
    expect(rate(200)).toBe('quick');
    expect(rate(299)).toBe('quick');
    expect(rate(300)).toBe('steady');
    expect(rate(449)).toBe('steady');
    expect(rate(450)).toBe('slow');
    expect(rate(5000)).toBe('slow');
  });

  it('explains each ending in plain words', () => {
    expect(explain(scoreReaction(round, 2243))).toBe('243 ms from the signal to your tap: quick.');
    expect(explain(scoreReaction(round, 500))).toBe('You tapped before the signal.');
    expect(explain(scoreReaction(round, null))).toBe('No tap in time after the signal.');
  });

  it('rejects broken rounds with a reason', () => {
    expect(roundProblem(round)).toBeNull();
    expect(roundProblem({ waitMs: NaN })).toMatch(/number of milliseconds/);
    expect(roundProblem({ waitMs: '2000' as never })).toMatch(/number of milliseconds/);
    expect(roundProblem({ waitMs: 0 })).toMatch(/more than 0/);
    expect(roundProblem({ waitMs: -1 })).toMatch(/more than 0/);
    expect(roundProblem(null as never)).toMatch(/object/);
    expect(() => assertRound({ waitMs: Infinity })).toThrow(/playcn ReactionTap: invalid round/);
    expect(assertRound(round)).toBe(round);
  });
});

it('judges the deadline on the unrounded time and rounds only the reported figure', () => {
  expect(scoreReaction({ waitMs: 1000 }, 2000.4, 1000)).toMatchObject({ correct: false, timedOut: true });
  expect(scoreReaction({ waitMs: 1000 }, 2000.6, 1000.7)).toMatchObject({ correct: true, ms: 1001 });
});
