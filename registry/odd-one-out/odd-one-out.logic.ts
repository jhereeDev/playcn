// playcn · odd one out, the rules. Pure: no React, no timers. A row of shapes where exactly one differs from all
// the others in exactly one way: its shape, its ink or its fill. Every other trait is dealt so it singles nobody
// out (all the same, in groups of two or more, or all different), so there is only ever one defensible answer.

import { GLYPH_INKS, glyphKey, int, isGlyph, pick, plural, rngFor, SHAPES, shuffle, TRAITS, type Fill, type Glyph, type Shape, type Trait } from './glyphs';

export interface OddRound {
  /** The shapes, in the order shown. */
  items: Glyph[];
  /** Index of the odd one in `items`. */
  answer: number;
  /** What makes it odd. */
  trait: Trait;
}

export interface OddRoundOptions {
  /** Same seed, same round. Leave out for a random one. */
  seed?: number;
  /** How many shapes, 3 to 6. Default 4. */
  count?: number;
  /** Which traits may make the odd one odd. Default all three. */
  traits?: readonly Trait[];
  /** Shapes to draw from. Default all seven. */
  shapes?: readonly Shape[];
  /** Ink names to draw from. Default red, blue, green, purple, orange. */
  inks?: readonly string[];
}

export interface OddResult {
  correct: boolean;
  /** Index the player picked, or null if time ran out. */
  picked: number | null;
  answer: number;
  /** Milliseconds from the round appearing to the finger going down; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

const FILL_VALUES: readonly Fill[] = ['solid', 'outline'];
const finite = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** The one index whose `trait` differs from all the others, which agree. -1 if there is none. */
function singledBy(items: readonly Glyph[], trait: Trait): number {
  const vals = items.map((g) => g[trait]);
  for (let i = 0; i < vals.length; i++) {
    const others = vals.filter((_, j) => j !== i);
    if (others.every((v) => v === others[0]) && vals[i] !== others[0]) return i;
  }
  return -1;
}

/**
 * The one shape that differs from the rest, in exactly one trait. -1 unless exactly one trait singles out exactly
 * one shape: a shape odd by both its ink and its fill differs in two ways, which is not a fair round either.
 */
export function oddIndex(items: readonly Glyph[]): number {
  if (items.length < 3) return -1;
  const singled = TRAITS.map((t) => singledBy(items, t)).filter((i) => i >= 0);
  return singled.length === 1 ? singled[0] : -1;
}

/**
 * `n` values for a trait that single nobody out: all the same, groups of at least two, or (when there are enough
 * values) all different.
 */
function dealEven(rng: () => number, values: readonly string[], n: number): string[] {
  const all = shuffle(rng, values);
  const plans: ('same' | 'groups' | 'different')[] = ['same'];
  if (n >= 4 && all.length >= 2) plans.push('groups');
  if (all.length >= n) plans.push('different');
  const plan = pick(rng, plans);
  if (plan === 'same') return Array(n).fill(all[0]);
  if (plan === 'different') return all.slice(0, n);
  const k = int(rng, 2, Math.min(all.length, Math.floor(n / 2)));
  const out = all.slice(0, k).flatMap((v) => [v, v]);
  while (out.length < n) out.push(pick(rng, all.slice(0, k)));
  return shuffle(rng, out);
}

export function createOddRound(options: OddRoundOptions = {}): OddRound {
  const rng = rngFor(options.seed);
  const n = clamp(Math.round(finite(options.count) ?? 4), 3, 6);
  const shapes = [...new Set(options.shapes ?? SHAPES)].filter((s) => SHAPES.includes(s));
  const inks = [...new Set(options.inks ?? GLYPH_INKS)].filter((s) => typeof s === 'string' && s.length > 0);
  if (shapes.length === 0) throw new Error('playcn OddOneOut: shapes needs at least 1 shape');
  if (inks.length === 0) throw new Error('playcn OddOneOut: inks needs at least 1 ink');
  const pool: Record<Trait, readonly string[]> = { shape: shapes, ink: inks, fill: FILL_VALUES };
  const allowed = [...new Set(options.traits ?? TRAITS)].filter((t) => TRAITS.includes(t) && pool[t].length >= 2);
  if (allowed.length === 0) throw new Error('playcn OddOneOut: no trait can make an odd one; give at least 2 shapes or 2 inks, or allow fill');
  // A row of identical-but-one shapes needs enough distinct looks for every item to differ from every other.
  const looks = shapes.length * inks.length * FILL_VALUES.length;
  if (looks < n) throw new Error(`playcn OddOneOut: ${n} different shapes need more shapes or inks`);

  // Some traits cannot make a fair round under tight options (the others lack the values to keep every shape
  // different), so each allowed trait is tried in random order before giving up.
  for (const trait of shuffle(rng, allowed)) {
    const [common, other] = shuffle(rng, pool[trait]);
    const at = int(rng, 0, n - 1);
    for (let tries = 0; tries < 120; tries++) {
      const cols = {} as Record<Trait, string[]>;
      for (const t of TRAITS) cols[t] = t === trait ? Array.from({ length: n }, (_, i) => (i === at ? other : common)) : dealEven(rng, pool[t], n);
      const items = Array.from({ length: n }, (_, i): Glyph => ({ shape: cols.shape[i] as Shape, ink: cols.ink[i], fill: cols.fill[i] as Fill }));
      if (new Set(items.map(glyphKey)).size === n && oddIndex(items) === at) return { items, answer: at, trait };
    }
  }
  throw new Error('playcn OddOneOut: could not make a fair round from these shapes and inks; give more of either');
}

/** Why a round cannot be played, or null if it can. */
export function roundProblem(round: OddRound): string | null {
  if (!round || !Array.isArray(round.items)) return 'items must be an array of glyphs';
  if (round.items.length < 3 || round.items.length > 8) return 'items must hold 3 to 8 glyphs';
  if (!round.items.every(isGlyph)) return 'every item must be a glyph: { shape, ink, fill }';
  if (new Set(round.items.map(glyphKey)).size !== round.items.length) return 'items must all look different';
  if (!TRAITS.includes(round.trait)) return `trait must be shape, ink or fill, got ${String(round.trait)}`;
  if (!Number.isInteger(round.answer) || round.answer < 0 || round.answer >= round.items.length) return 'answer must be an index into items';
  if (oddIndex(round.items) !== round.answer) return 'exactly one item, the answer, must differ from all the others in exactly one way';
  if (singledBy(round.items, round.trait) !== round.answer) return `the answer must differ from the others by its ${round.trait}`;
  return null;
}

export function assertRound(round: OddRound): OddRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn OddOneOut: invalid round: ${problem}`);
  return round;
}

export function scoreOdd(round: OddRound, picked: number | null, ms: number): OddResult {
  return { correct: picked === round.answer, picked, answer: round.answer, ms: Math.max(0, Math.round(ms)), timedOut: picked === null };
}

/** One line on why, for after the answer: "The others are all stars." */
export function explain(round: OddRound): string {
  const common = round.items[round.answer === 0 ? 1 : 0];
  if (round.trait === 'shape') return `The others are all ${plural(common.shape)}.`;
  if (round.trait === 'ink') return `The others are all ${common.ink}.`;
  return `The others are all ${common.fill === 'solid' ? 'filled in' : 'outlines'}.`;
}
