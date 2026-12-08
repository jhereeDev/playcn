import { glyphKey } from './glyphs';
import { assertRound, createSequenceRound, roundProblem, scoreSequence, type NumberSequence, type SequenceRound } from './what-comes-next.logic';

it('every seeded round is playable, with distinct near-miss choices and the answer among them', () => {
  for (let seed = 0; seed < 3000; seed++) {
    const r = createSequenceRound({ seed });
    expect(roundProblem(r)).toBeNull();
    expect(r.options).toHaveLength(4);
    expect(r.why).toBeTruthy();
    if (r.kind === 'numbers') {
      expect(r.items).toHaveLength(5);
      // Never offers the last number shown: that is a guess, not a near miss.
      expect(r.options.filter((o, i) => i !== r.answer)).not.toContain(r.items[4]);
    } else {
      expect(r.items).toHaveLength(6);
      expect(new Set(r.options.map(glyphKey)).size).toBe(4);
    }
  }
});

it('number rounds follow their stated rule', () => {
  for (let seed = 0; seed < 500; seed++) {
    const r = createSequenceRound({ seed, kind: 'numbers' }) as NumberSequence;
    const [a, b, c, d, e] = r.items;
    const next = r.options[r.answer];
    const add = r.why!.match(/^Add (\d+)/);
    if (add) expect([b - a, c - b, d - c, e - d, next - e]).toEqual(Array(5).fill(Number(add[1])));
    const times = r.why!.match(/^Multiply by (\d)/);
    if (times) expect(next).toBe(e * Number(times[1]));
    if (r.why!.startsWith('Each number')) expect(next).toBe(d + e);
  }
});

it('shape rounds repeat: the answer is the item one period back', () => {
  for (let seed = 0; seed < 500; seed++) {
    const r = createSequenceRound({ seed, kind: 'shapes' });
    if (r.kind !== 'shapes') throw new Error('expected shapes');
    const period = r.why!.startsWith('Two shapes') ? 2 : r.why!.startsWith('They come in pairs') ? 4 : 3;
    // Item 6 (the answer) equals item 6 - period.
    expect(glyphKey(r.options[r.answer])).toBe(glyphKey(r.items[6 - period]));
  }
});

it('same seed, same round; kind and choices are honoured', () => {
  expect(createSequenceRound({ seed: 5 })).toEqual(createSequenceRound({ seed: 5 }));
  expect(createSequenceRound({ seed: 5, kind: 'shapes' }).kind).toBe('shapes');
  expect(createSequenceRound({ seed: 5, choices: 2 }).options).toHaveLength(2);
  expect(createSequenceRound({ seed: 5, choices: 99 }).options).toHaveLength(4);
});

it('validates given rounds', () => {
  const ok: SequenceRound = { kind: 'numbers', items: [2, 4, 6], options: [8, 7], answer: 0, why: 'Add 2.' };
  expect(roundProblem(ok)).toBeNull();
  expect(roundProblem({ ...ok, options: [8, 8] })).toMatch(/differ/);
  expect(roundProblem({ ...ok, answer: 2 })).toMatch(/index/);
  expect(roundProblem({ ...ok, items: [2, NaN, 6] })).toMatch(/finite/);
  expect(roundProblem({ kind: 'shapes', items: [{ shape: 'star', ink: 'red', fill: 'solid' }, 3 as never], options: [], answer: 0 })).toMatch(/options/);
  expect(() => assertRound({ ...ok, kind: 'words' as never })).toThrow(/invalid round: kind/);
});

it('scores', () => {
  const r = createSequenceRound({ seed: 1 });
  expect(scoreSequence(r, r.answer, 99.6)).toEqual({ correct: true, picked: r.answer, answer: r.answer, ms: 100, timedOut: false });
  expect(scoreSequence(r, null, 3000)).toMatchObject({ correct: false, picked: null, timedOut: true });
  expect(scoreSequence(r, (r.answer + 1) % 4, 0).correct).toBe(false);
});
