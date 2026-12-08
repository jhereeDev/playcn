import { glyphKey, type Glyph } from './glyphs';
import { assertRound, createOddRound, explain, oddIndex, roundProblem, scoreOdd, type OddRound } from './odd-one-out.logic';

const g = (shape: Glyph['shape'], ink: string, fill: Glyph['fill']): Glyph => ({ shape, ink, fill });

it('every seeded round has exactly one odd shape, by the trait it names, and no repeats', () => {
  for (let seed = 0; seed < 3000; seed++) {
    const count = 3 + (seed % 4);
    const r = createOddRound({ seed, count });
    expect(r.items).toHaveLength(count);
    expect(new Set(r.items.map(glyphKey)).size).toBe(count);
    expect(oddIndex(r.items)).toBe(r.answer);
    expect(roundProblem(r)).toBeNull();
  }
});

it('the same seed makes the same round', () => {
  expect(createOddRound({ seed: 42, count: 5 })).toEqual(createOddRound({ seed: 42, count: 5 }));
});

it('respects traits, shapes and inks', () => {
  for (let seed = 0; seed < 300; seed++) {
    const r = createOddRound({ seed, traits: ['ink'], shapes: ['star', 'circle'], inks: ['red', 'blue', 'green'] });
    expect(r.trait).toBe('ink');
    expect(r.items.every((x) => ['star', 'circle'].includes(x.shape) && ['red', 'blue', 'green'].includes(x.ink))).toBe(true);
  }
});

it('clamps count and refuses options that cannot make a fair round', () => {
  expect(createOddRound({ seed: 1, count: 99 }).items).toHaveLength(6);
  expect(createOddRound({ seed: 1, count: 1 }).items).toHaveLength(3);
  expect(createOddRound({ seed: 1, count: NaN }).items).toHaveLength(4);
  expect(() => createOddRound({ seed: 1, traits: ['shape'], shapes: ['star'] })).toThrow(/no trait/);
  expect(() => createOddRound({ seed: 1, shapes: [] })).toThrow(/at least 1 shape/);
  expect(() => createOddRound({ seed: 1, count: 6, shapes: ['star'], inks: ['red'] })).toThrow(/more shapes or inks/);
});

it('finds the odd one, and refuses rows with none or with two', () => {
  // Two items stand out (blue ink, outline fill): not a fair row.
  const row = [g('star', 'red', 'solid'), g('star', 'blue', 'solid'), g('star', 'red', 'outline'), g('star', 'red', 'solid')];
  expect(oddIndex(row)).toBe(-1);
  const fair = [g('star', 'red', 'solid'), g('star', 'blue', 'solid'), g('circle', 'blue', 'solid'), g('circle', 'red', 'outline')];
  expect(oddIndex(fair)).toBe(3);
  expect(oddIndex(fair.slice(0, 2))).toBe(-1);
});

it('validates given rounds', () => {
  const ok: OddRound = { items: [g('star', 'red', 'solid'), g('circle', 'red', 'solid'), g('star', 'blue', 'outline'), g('circle', 'red', 'outline')], answer: 2, trait: 'ink' };
  expect(roundProblem(ok)).toBeNull();
  expect(roundProblem({ ...ok, answer: 0 })).toMatch(/exactly one item/);
  expect(roundProblem({ ...ok, trait: 'shape' })).toMatch(/by its shape/);
  expect(roundProblem({ ...ok, items: [ok.items[0], ok.items[0], ok.items[2]] })).toMatch(/look different/);
  expect(roundProblem({ ...ok, items: [{ shape: 'blob', ink: 'red', fill: 'solid' } as never, ...ok.items.slice(1)] })).toMatch(/glyph/);
  expect(() => assertRound({ ...ok, answer: 9 })).toThrow(/invalid round: answer/);
});

it('scores and explains', () => {
  const r = createOddRound({ seed: 7 });
  expect(scoreOdd(r, r.answer, 812.4)).toEqual({ correct: true, picked: r.answer, answer: r.answer, ms: 812, timedOut: false });
  expect(scoreOdd(r, null, 3000)).toMatchObject({ correct: false, picked: null, timedOut: true });
  expect(scoreOdd(r, (r.answer + 1) % 4, -5)).toMatchObject({ correct: false, ms: 0 });
  const crosses: OddRound = { items: [g('cross', 'red', 'solid'), g('cross', 'blue', 'solid'), g('star', 'green', 'solid')], answer: 2, trait: 'shape' };
  expect(explain(crosses)).toBe('The others are all crosses.');
  const fills: OddRound = { items: [g('cross', 'red', 'outline'), g('star', 'red', 'solid'), g('circle', 'red', 'solid')], answer: 0, trait: 'fill' };
  expect(explain(fills)).toBe('The others are all filled in.');
});

it('tight but valid options never crash: an impossible trait gives way to a possible one', () => {
  for (let seed = 0; seed < 500; seed++) {
    const r = createOddRound({ seed, count: 3, shapes: ['circle', 'star'], inks: ['red', 'blue', 'green'] });
    expect(roundProblem(r)).toBeNull();
  }
});

it('a shape odd in two ways at once is not a fair round', () => {
  const two: OddRound = { items: [g('circle', 'red', 'solid'), g('square', 'red', 'solid'), g('star', 'blue', 'outline')], answer: 2, trait: 'ink' };
  expect(oddIndex(two.items)).toBe(-1);
  expect(roundProblem(two)).toMatch(/exactly one item/);
});
