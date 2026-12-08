import { assertRound, createMathsRound, explain, MATHS_OPS, numberSpoken, numberText, roundProblem, scoreMaths, sumSpoken, sumText, work, type MathsOp, type MathsRound } from './quick-maths.logic';

describe('createMathsRound', () => {
  it('is the same round for the same seed', () => {
    expect(createMathsRound({ seed: 11 })).toEqual(createMathsRound({ seed: 11 }));
    expect(createMathsRound({ seed: 11, ops: ['÷'], max: 20, choices: 3 })).toEqual(createMathsRound({ seed: 11, ops: ['÷'], max: 20, choices: 3 }));
  });

  it('always makes a playable round: right answer, once, among distinct whole choices, nothing below zero', () => {
    for (let seed = 0; seed < 3000; seed++) {
      const r = createMathsRound({ seed });
      expect(roundProblem(r)).toBeNull();
      expect(r.answer).toBe(work(r.a, r.op, r.b));
      expect(r.choices).toHaveLength(4);
      expect(new Set(r.choices).size).toBe(4);
      expect(r.choices.filter((n) => n === r.answer)).toHaveLength(1);
      for (const n of [r.a, r.b, r.answer, ...r.choices]) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
      }
      if (r.op === '÷') {
        expect(r.a % r.b).toBe(0);
        expect(r.b).toBeLessThanOrEqual(12);
        expect(r.answer).toBeLessThanOrEqual(12);
      } else {
        expect(Math.max(r.a, r.b)).toBeLessThanOrEqual(12);
      }
    }
  });

  it('stays playable at every size and number of choices', () => {
    for (const max of [2, 3, 5, 50, 99]) {
      for (const choices of [2, 3, 4]) {
        for (let seed = 0; seed < 200; seed++) {
          const r = createMathsRound({ seed, max, choices });
          expect(roundProblem(r)).toBeNull();
          expect(r.choices).toHaveLength(choices);
          expect(Math.min(...r.choices)).toBeGreaterThanOrEqual(0);
          expect(Math.max(r.b, r.op === '÷' ? r.answer : r.a)).toBeLessThanOrEqual(max);
        }
      }
    }
  });

  it('uses every operation, about equally', () => {
    const rounds = Array.from({ length: 2000 }, (_, seed) => createMathsRound({ seed }));
    for (const op of MATHS_OPS) {
      const share = rounds.filter((r) => r.op === op).length / rounds.length;
      expect(share).toBeGreaterThan(0.2);
      expect(share).toBeLessThan(0.3);
    }
  });

  it('offers the slips people make: the other operation, the next fact along, off by one, off by ten', () => {
    const wrong = (op: MathsOp) => {
      const seen = { other: 0, one: 0, ten: 0, table: 0 };
      for (let seed = 0; seed < 500; seed++) {
        const r = createMathsRound({ seed, ops: [op] });
        const other = op === '+' ? Math.abs(r.a - r.b) : op === '÷' ? r.a - r.b : r.a + r.b;
        const rest = r.choices.filter((n) => n !== r.answer);
        if (rest.includes(other)) seen.other++;
        if (rest.some((n) => Math.abs(n - r.answer) === 1)) seen.one++;
        if (rest.some((n) => Math.abs(n - r.answer) === 10)) seen.ten++;
        if (rest.some((n) => [r.a * (r.b + 1), r.a * (r.b - 1), (r.a + 1) * r.b, (r.a - 1) * r.b].includes(n))) seen.table++;
      }
      return seen;
    };
    for (const op of MATHS_OPS) {
      const seen = wrong(op);
      expect(seen.other).toBeGreaterThan(100);
      expect(seen.one).toBeGreaterThan(100);
      expect(seen.ten).toBeGreaterThan(100);
    }
    expect(wrong('×').table).toBeGreaterThan(300);
  });

  it('honours ops, max and choices, and clamps them', () => {
    for (let seed = 0; seed < 100; seed++) {
      expect(createMathsRound({ seed, ops: ['×'] }).op).toBe('×');
      expect(['+', '-']).toContain(createMathsRound({ seed, ops: ['+', '-'] }).op);
      const sub = createMathsRound({ seed, ops: ['-'] });
      expect(sub.a).toBeGreaterThan(sub.b);
      const small = createMathsRound({ seed, ops: ['+'], max: -5 });
      expect(Math.max(small.a, small.b)).toBeLessThanOrEqual(2);
      const big = createMathsRound({ seed, ops: ['+'], max: 5000 });
      expect(Math.max(big.a, big.b)).toBeLessThanOrEqual(99);
    }
    expect(createMathsRound({ seed: 1, choices: 2 }).choices).toHaveLength(2);
    expect(createMathsRound({ seed: 1, choices: 0 }).choices).toHaveLength(2);
    expect(createMathsRound({ seed: 1, choices: 99 }).choices).toHaveLength(4);
    expect(createMathsRound({ seed: 1, choices: 2.6 }).choices).toHaveLength(3);
    expect(Array.from({ length: 200 }, (_, seed) => createMathsRound({ seed, ops: ['+'], max: 99 })).some((r) => r.a > 50)).toBe(true);
  });

  it('rejects no operations, drops unknown and repeated ones, and ignores non-finite numbers', () => {
    expect(() => createMathsRound({ ops: [] })).toThrow(/at least one/);
    expect(() => createMathsRound({ ops: ['%' as never] })).toThrow(/playcn QuickMaths/);
    expect(createMathsRound({ seed: 3, ops: ['÷', '÷', '^' as never] }).op).toBe('÷');
    const r = createMathsRound({ seed: NaN, max: NaN, choices: NaN });
    expect(r.choices).toHaveLength(4);
    expect(roundProblem(r)).toBeNull();
    expect(roundProblem(createMathsRound())).toBeNull();
  });
});

describe('rounds, scoring and explanations', () => {
  const round: MathsRound = { a: 7, b: 8, op: '×', answer: 56, choices: [54, 56, 48, 63] };

  it('scores a pick, a miss and a timeout', () => {
    expect(scoreMaths(round, 56, 812.4)).toEqual({ correct: true, picked: 56, answer: 56, ms: 812, timedOut: false });
    expect(scoreMaths(round, 54, 500)).toMatchObject({ correct: false, picked: 54, timedOut: false });
    expect(scoreMaths(round, null, 3000)).toMatchObject({ correct: false, timedOut: true, picked: null, answer: 56, ms: 3000 });
    expect(scoreMaths(round, 56, -4).ms).toBe(0);
  });

  it('works out and writes each operation', () => {
    expect([work(7, '+', 8), work(7, '-', 8), work(7, '×', 8), work(56, '÷', 8)]).toEqual([15, -1, 56, 7]);
    expect(work(5, '÷', 0)).toBeNaN();
    expect(explain(round)).toBe('7 × 8 = 56.');
    expect(explain({ a: 9, b: 4, op: '-', answer: 5, choices: [5, 13] })).toBe('9 − 4 = 5.');
    expect(explain({ a: 3, b: 5, op: '-', answer: -2, choices: [-2, 2] })).toBe('3 − 5 = −2.');
    expect(explain({ a: 56, b: 8, op: '÷', answer: 7, choices: [7, 8] })).toBe('56 ÷ 8 = 7.');
    expect(sumText({ a: 6, b: 9, op: '+' })).toBe('6 + 9');
    expect(numberText(-12)).toBe('−12');
  });

  it('says the sum in words', () => {
    expect(sumSpoken(round)).toBe('7 times 8');
    expect(sumSpoken({ a: 9, b: 4, op: '-' })).toBe('9 minus 4');
    expect(sumSpoken({ a: 6, b: 9, op: '+' })).toBe('6 plus 9');
    expect(sumSpoken({ a: 56, b: 8, op: '÷' })).toBe('56 divided by 8');
    expect(numberSpoken(-2)).toBe('minus 2');
  });

  it('rejects broken rounds with a reason', () => {
    expect(roundProblem(round)).toBeNull();
    expect(roundProblem({ a: 3, b: 5, op: '-', answer: -2, choices: [-2, 2, 8] })).toBeNull();
    expect(roundProblem({ ...round, answer: 54 })).toMatch(/answer must be 56/);
    expect(roundProblem({ ...round, a: 7.5 })).toMatch(/whole numbers/);
    expect(roundProblem({ ...round, op: '÷' })).toMatch(/come out whole/);
    expect(roundProblem({ a: 4, b: 0, op: '÷', answer: 0, choices: [0, 4] })).toMatch(/come out whole/);
    expect(roundProblem({ ...round, choices: [56] })).toMatch(/2 to 6/);
    expect(roundProblem({ ...round, choices: [56, 1, 2, 3, 4, 5, 6] })).toMatch(/2 to 6/);
    expect(roundProblem({ ...round, choices: [56, 55.5] })).toMatch(/whole numbers/);
    expect(roundProblem({ ...round, choices: [56, 56] })).toMatch(/repeat/);
    expect(roundProblem({ ...round, choices: [54, 48] })).toMatch(/include the answer/);
    expect(() => assertRound({ ...round, op: '^' as never })).toThrow(/playcn QuickMaths: invalid round/);
    expect(assertRound(round)).toBe(round);
  });
});
