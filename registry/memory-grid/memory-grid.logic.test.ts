import { assertRound, cellResult, createMemoryRound, roundProblem, scoreRound, seeded } from './memory-grid.logic';

describe('seeded', () => {
  it('repeats for the same seed and stays in [0, 1)', () => {
    const a = seeded(42);
    const b = seeded(42);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('createMemoryRound', () => {
  it('is the same round for the same seed', () => {
    expect(createMemoryRound({ seed: 7 })).toEqual(createMemoryRound({ seed: 7 }));
  });

  it('lights 4 to 6 unique, sorted, in-range cells on the default 4x4 grid', () => {
    for (let seed = 0; seed < 500; seed++) {
      const r = createMemoryRound({ seed });
      expect(r.size).toBe(4);
      expect(r.lit.length).toBeGreaterThanOrEqual(4);
      expect(r.lit.length).toBeLessThanOrEqual(6);
      expect(new Set(r.lit).size).toBe(r.lit.length);
      expect([...r.lit].sort((a, b) => a - b)).toEqual(r.lit);
      r.lit.forEach((c) => {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(16);
      });
      expect(r.showMs).toBe(1100 + r.lit.length * 250);
    }
  });

  it('honours size, count and showMs, and clamps nonsense', () => {
    const r = createMemoryRound({ seed: 1, size: 5, count: 9, showMs: 3000 });
    expect(r.size).toBe(5);
    expect(r.lit).toHaveLength(9);
    expect(r.showMs).toBe(3000);
    expect(createMemoryRound({ seed: 1, size: 99 }).size).toBe(8);
    expect(createMemoryRound({ seed: 1, size: 0 }).size).toBe(2);
    expect(createMemoryRound({ seed: 1, size: 3, count: 50 }).lit).toHaveLength(8);
    expect(createMemoryRound({ seed: 1, count: 0 }).lit).toHaveLength(1);
  });
});

describe('scoreRound and cellResult', () => {
  const round = { lit: [1, 5, 10] };

  it('is correct only when every lit cell and nothing else is picked', () => {
    expect(scoreRound(round, [10, 1, 5]).correct).toBe(true);
    const r = scoreRound(round, [1, 5, 3]);
    expect(r).toEqual({ correct: false, right: [1, 5], wrong: [3], missed: [10], picks: [1, 3, 5] });
  });

  it('marks each cell', () => {
    const picks = [1, 3];
    expect(cellResult(1, round, picks)).toBe('right');
    expect(cellResult(3, round, picks)).toBe('wrong');
    expect(cellResult(5, round, picks)).toBe('missed');
    expect(cellResult(0, round, picks)).toBe('idle');
  });
});

describe('bad input', () => {
  it('ignores non-finite options instead of making an unfinishable round', () => {
    const r = createMemoryRound({ seed: 3, count: NaN, size: Infinity, showMs: NaN });
    expect(r.size).toBe(4);
    expect(r.lit.length).toBeGreaterThanOrEqual(4);
    expect(Number.isFinite(r.showMs)).toBe(true);
    expect(createMemoryRound({ seed: NaN }).lit.length).toBeGreaterThan(0);
  });

  it('rejects rounds that cannot be played, with a reason', () => {
    expect(roundProblem({ size: 4, lit: [], showMs: 1000 })).toMatch(/at least one/);
    expect(roundProblem({ size: 2, lit: [0, 1, 2, 3], showMs: 1000 })).toMatch(/dark/);
    expect(roundProblem({ size: 4, lit: [1, 1], showMs: 1000 })).toMatch(/repeat/);
    expect(roundProblem({ size: 4, lit: [16], showMs: 1000 })).toMatch(/0 to 15/);
    expect(roundProblem({ size: 4.5, lit: [1], showMs: 1000 })).toMatch(/size/);
    expect(roundProblem({ size: 4, lit: [1], showMs: NaN })).toMatch(/showMs/);
    expect(() => assertRound({ size: 4, lit: [], showMs: 1 })).toThrow(/playcn MemoryGrid/);
    expect(assertRound({ size: 4, lit: [9, 2], showMs: 1 }).lit).toEqual([2, 9]);
  });
});
