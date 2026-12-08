// playcn · what comes next, the rules. Pure: no React, no timers. A sequence with its last item missing: numbers
// that follow a rule (add, take away, multiply, a growing step, two steps taking turns, squares, each the sum of
// the two before) or shapes that repeat in a pattern. The wrong choices are near misses, never random noise.

import { GLYPH_INKS, glyphKey, int, isGlyph, pick, rngFor, SHAPES, shuffle, type Fill, type Glyph } from './glyphs';

export type SequenceKind = 'numbers' | 'shapes';

interface Base {
  /** Index of the right choice in `options`. */
  answer: number;
  /** The rule, said plainly, for after the answer. */
  why?: string;
}
export interface NumberSequence extends Base {
  kind: 'numbers';
  items: number[];
  options: number[];
}
export interface ShapeSequence extends Base {
  kind: 'shapes';
  items: Glyph[];
  options: Glyph[];
}
export type SequenceRound = NumberSequence | ShapeSequence;

export interface SequenceRoundOptions {
  /** Same seed, same round. Leave out for a random one. */
  seed?: number;
  /** 'numbers', 'shapes' or 'mixed' (either, half the time each). Default 'mixed'. */
  kind?: SequenceKind | 'mixed';
  /** How many choices, 2 to 4. Default 4. */
  choices?: number;
}

export interface SequenceResult {
  correct: boolean;
  /** Index of the choice tapped, or null if time ran out. */
  picked: number | null;
  answer: number;
  /** Milliseconds from the round appearing to the finger going down; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

const finite = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Three numbers near the answer, never the answer, never repeated. */
function near(rng: () => number, answer: number, deltas: number[]): number[] {
  const out = new Set<number>();
  for (const d of shuffle(rng, deltas)) {
    if (d !== 0) out.add(answer + d);
    if (out.size === 3) break;
  }
  for (let step = 1; out.size < 3; step++) {
    out.add(answer + step * (out.size % 2 ? -1 : 1) * 3);
    out.delete(answer);
  }
  return [...out].slice(0, 3);
}

function numbers(rng: () => number): { items: number[]; answer: number; wrong: number[]; why: string } {
  const kind = pick(rng, ['add', 'take', 'times', 'grow', 'two-step', 'squares', 'sum'] as const);
  let terms: number[];
  let why: string;
  if (kind === 'add') {
    const d = int(rng, 2, 12);
    const a = int(rng, 1, 30);
    terms = Array.from({ length: 6 }, (_, i) => a + d * i);
    why = `Add ${d} each time.`;
  } else if (kind === 'take') {
    const d = int(rng, 2, 9);
    const a = int(rng, 60, 99);
    terms = Array.from({ length: 6 }, (_, i) => a - d * i);
    why = `Take away ${d} each time.`;
  } else if (kind === 'times') {
    const r = pick(rng, [2, 2, 3] as const);
    const a = int(rng, 1, 5);
    terms = Array.from({ length: 6 }, (_, i) => a * r ** i);
    why = `Multiply by ${r} each time.`;
  } else if (kind === 'grow') {
    const a = int(rng, 1, 12);
    const first = int(rng, 1, 3);
    terms = [a];
    for (let i = 0; i < 5; i++) terms.push(terms[i] + first + i);
    why = `The step grows by one: +${first}, +${first + 1}, +${first + 2} and so on.`;
  } else if (kind === 'two-step') {
    const a = int(rng, 2, 20);
    const up = int(rng, 3, 9);
    let down = int(rng, 1, 5);
    if (down === up) down = up - 1;
    terms = [a];
    for (let i = 0; i < 5; i++) terms.push(terms[i] + (i % 2 === 0 ? up : -down));
    why = `Two steps take turns: +${up}, then −${down}.`;
  } else if (kind === 'squares') {
    const from = int(rng, 1, 6);
    terms = Array.from({ length: 6 }, (_, i) => (from + i) ** 2);
    why = `Square numbers: ${from}², ${from + 1}², ${from + 2}² and so on.`;
  } else {
    const a = int(rng, 1, 5);
    const b = int(rng, 1, 6);
    terms = [a, b];
    for (let i = 2; i < 6; i++) terms.push(terms[i - 1] + terms[i - 2]);
    why = 'Each number is the two before it added together.';
  }
  const answer = terms[5];
  const step = answer - terms[4];
  // Near misses: the step again or undone, off by one or two, off by ten. Never the last number shown.
  const wrong = near(rng, answer, [step, -step, 1, -1, 2, -2, 10, -10].filter((d) => answer + d !== terms[4]));
  return { items: terms.slice(0, 5), answer, wrong, why };
}

function shapes(rng: () => number): { items: Glyph[]; answer: Glyph; wrong: Glyph[]; why: string } {
  const kind = pick(rng, ['two', 'three', 'pair-then-one', 'pairs'] as const);
  const ss = shuffle(rng, SHAPES);
  const inks = shuffle(rng, GLYPH_INKS);
  const fill = pick(rng, ['solid', 'outline'] as const satisfies readonly Fill[]);
  const g = (i: number): Glyph => ({ shape: ss[i], ink: inks[i], fill });
  let at: (i: number) => Glyph;
  let why: string;
  if (kind === 'two') {
    at = (i) => g(i % 2);
    why = 'Two shapes take turns.';
  } else if (kind === 'three') {
    at = (i) => g(i % 3);
    why = 'The same three repeat in order.';
  } else if (kind === 'pair-then-one') {
    at = (i) => g(i % 3 === 2 ? 1 : 0);
    why = 'Two of one, then one of the other, again and again.';
  } else {
    at = (i) => g(i % 4 < 2 ? 0 : 1);
    why = 'They come in pairs: two of one, then two of the other.';
  }
  const items = Array.from({ length: 6 }, (_, i) => at(i));
  const answer = at(6);
  const wrong = new Map<string, Glyph>();
  const add = (x: Glyph) => {
    if (glyphKey(x) !== glyphKey(answer) && wrong.size < 3) wrong.set(glyphKey(x), x);
  };
  // Near misses first: something already shown, the right shape in the wrong ink, the right ink on the wrong shape.
  for (const x of shuffle(rng, items)) if (wrong.size < 2) add(x);
  add({ ...answer, ink: inks.find((k) => k !== answer.ink)! });
  add({ ...answer, shape: ss.find((s) => s !== answer.shape)! });
  for (const s of ss) for (const k of inks) add({ shape: s, ink: k, fill });
  return { items, answer, wrong: [...wrong.values()], why };
}

export function createSequenceRound(options: SequenceRoundOptions = {}): SequenceRound {
  const rng = rngFor(options.seed);
  const mode = options.kind ?? 'mixed';
  const kind: SequenceKind = mode === 'mixed' ? (rng() < 0.5 ? 'numbers' : 'shapes') : mode;
  const count = clamp(Math.round(finite(options.choices) ?? 4), 2, 4);
  if (kind === 'numbers') {
    const s = numbers(rng);
    const opts = shuffle(rng, [s.answer, ...shuffle(rng, s.wrong).slice(0, count - 1)]);
    return { kind, items: s.items, options: opts, answer: opts.indexOf(s.answer), why: s.why };
  }
  const s = shapes(rng);
  const opts = shuffle(rng, [s.answer, ...shuffle(rng, s.wrong).slice(0, count - 1)]);
  return { kind, items: s.items, options: opts, answer: opts.findIndex((x) => glyphKey(x) === glyphKey(s.answer)), why: s.why };
}

/** Why a round cannot be played, or null if it can. The rule itself is yours to get right in a round you write. */
export function roundProblem(round: SequenceRound): string | null {
  if (!round || (round.kind !== 'numbers' && round.kind !== 'shapes')) return "kind must be 'numbers' or 'shapes'";
  if (!Array.isArray(round.items) || round.items.length < 2 || round.items.length > 8) return 'items must hold 2 to 8 entries';
  if (!Array.isArray(round.options) || round.options.length < 2 || round.options.length > 6) return 'options must hold 2 to 6 choices';
  const valid = round.kind === 'numbers' ? (x: unknown) => typeof x === 'number' && Number.isFinite(x) : isGlyph;
  if (![...round.items, ...round.options].every(valid)) return round.kind === 'numbers' ? 'items and options must be finite numbers' : 'items and options must be glyphs: { shape, ink, fill }';
  const keys = round.kind === 'numbers' ? round.options.map(String) : round.options.map(glyphKey);
  if (new Set(keys).size !== keys.length) return 'options must all differ';
  if (!Number.isInteger(round.answer) || round.answer < 0 || round.answer >= round.options.length) return 'answer must be an index into options';
  return null;
}

export function assertRound<R extends SequenceRound>(round: R): R {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn WhatComesNext: invalid round: ${problem}`);
  return round;
}

export function scoreSequence(round: SequenceRound, picked: number | null, ms: number): SequenceResult {
  return { correct: picked === round.answer, picked, answer: round.answer, ms: Math.max(0, Math.round(ms)), timedOut: picked === null };
}
