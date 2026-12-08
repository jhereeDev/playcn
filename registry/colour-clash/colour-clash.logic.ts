// playcn · colour clash, the rules. Pure: no React, no timers. A colour's name is printed in another colour's
// ink (the Stroop effect); the player says either the ink or the word. A round is plain data, so you can make
// one on a server, store it, or replay it from its seed.

export type ClashAsk = 'ink' | 'word';

export interface ClashRound {
  /** The colour name that is printed. */
  word: string;
  /** The colour it is printed in. */
  ink: string;
  /** What the player is asked for. */
  ask: ClashAsk;
  /** The choices, shuffled. Always holds the answer and, when they differ, the other reading as a trap. */
  options: string[];
  /** The right choice: `ink` or `word`, depending on `ask`. */
  answer: string;
}

export interface ClashRoundOptions {
  /** Same seed, same round. Leave out for a random one. */
  seed?: number;
  /** Colour names to draw from, at least 2. Default: red, blue, green, purple, orange. */
  inks?: readonly string[];
  /** Ask for the ink, the word, or either ('mixed', 70% ink). Default 'mixed'. */
  ask?: ClashAsk | 'mixed';
  /** How many choices, 2 up to the number of inks. Default 4. */
  choices?: number;
  /** How often the word and its ink agree, 0 to 1, so the ink cannot be guessed as "not the word". Default 0.2. */
  matchChance?: number;
}

export interface ClashResult {
  correct: boolean;
  /** What the player chose, or null if time ran out. */
  picked: string | null;
  answer: string;
  /** Milliseconds from the word appearing to the finger going down; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

export const DEFAULT_INKS = ['red', 'blue', 'green', 'purple', 'orange'] as const;

/** A small, fast seeded random number generator (mulberry32). Returns numbers in [0, 1). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const finite = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createClashRound(options: ClashRoundOptions = {}): ClashRound {
  const inks = [...new Set(options.inks ?? DEFAULT_INKS)];
  if (inks.length < 2) throw new Error('playcn ColourClash: inks needs at least 2 different colours');
  const rng = seeded(finite(options.seed) ?? Math.floor(Math.random() * 2 ** 32));
  const [word, other, ...rest] = shuffle(rng, inks);
  const ink = rng() < clamp(finite(options.matchChance) ?? 0.2, 0, 1) ? word : other;
  const mode = options.ask ?? 'mixed';
  const ask: ClashAsk = mode === 'mixed' ? (rng() < 0.7 ? 'ink' : 'word') : mode;
  const answer = ask === 'ink' ? ink : word;
  const trap = ask === 'ink' ? word : ink;
  const count = clamp(Math.round(finite(options.choices) ?? 4), 2, inks.length);
  // The answer, then the trap (the other reading of the same word), then fillers.
  const pool = [answer, ...(trap !== answer ? [trap] : []), ...shuffle(rng, [other, ...rest].filter((c) => c !== answer && c !== trap))];
  return { word, ink, ask, answer, options: shuffle(rng, pool.slice(0, count)) };
}

/** Why a round cannot be played, or null if it can. */
export function roundProblem(round: ClashRound): string | null {
  if (round.ask !== 'ink' && round.ask !== 'word') return `ask must be 'ink' or 'word', got ${String(round.ask)}`;
  if (round.answer !== (round.ask === 'ink' ? round.ink : round.word)) return 'answer must be the ink when asking for the ink, or the word when asking for the word';
  if (!Array.isArray(round.options) || round.options.length < 2) return 'options must hold at least 2 choices';
  if (new Set(round.options).size !== round.options.length) return 'options must not repeat';
  if (!round.options.includes(round.answer)) return 'options must include the answer';
  return null;
}

export function assertRound(round: ClashRound): ClashRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn ColourClash: invalid round: ${problem}`);
  return round;
}

export function scoreClash(round: ClashRound, picked: string | null, ms: number): ClashResult {
  return { correct: picked === round.answer, picked, answer: round.answer, ms: Math.max(0, Math.round(ms)), timedOut: picked === null };
}

/** One line on why, for after the answer. Empty when the word and ink agree. */
export function explain(round: ClashRound): string {
  if (round.word === round.ink) return '';
  return round.ask === 'ink' ? `The word says ${round.word}, but it is printed in ${round.ink}.` : `It is printed in ${round.ink}, but the word says ${round.word}.`;
}
