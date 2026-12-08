// playcn · quick maths, the rules. Pure: no React, no timers. One sum (add, take away, multiply or divide) and a
// few answers to choose from. The wrong ones are the slips people really make: off by one, off by ten, the next
// fact in the times table, or the other operation's result. A round is plain data, so you can make one on a
// server, store it, or replay it from its seed.

export type MathsOp = '+' | '-' | '×' | '÷';

export interface MathsRound {
  /** The first number. */
  a: number;
  /** The second number. */
  b: number;
  /** What to do with them. */
  op: MathsOp;
  /** The right choice: `a op b`. */
  answer: number;
  /** The choices, shuffled. Holds the answer exactly once. */
  choices: number[];
}

export interface MathsRoundOptions {
  /** Same seed, same round. Leave out for a random one. */
  seed?: number;
  /** Operations to draw from: any of '+', '-', '×', '÷'. Default: all four. */
  ops?: readonly MathsOp[];
  /** The largest number in a sum: both numbers in + and −, both factors in ×, the divisor and the answer in ÷. 2 to 99, default 12. */
  max?: number;
  /** How many choices, 2 to 4. Default 4. */
  choices?: number;
}

export interface MathsResult {
  correct: boolean;
  /** The number the player chose, or null if time ran out. */
  picked: number | null;
  answer: number;
  /** Milliseconds from the sum appearing to the finger going down; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

export const MATHS_OPS = ['+', '-', '×', '÷'] as const;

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
const int = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const isOp = (op: unknown): op is MathsOp => MATHS_OPS.includes(op as MathsOp);

function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** `a op b`. Dividing by zero gives NaN. */
export function work(a: number, op: MathsOp, b: number): number {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '×') return a * b;
  return b === 0 ? NaN : a / b;
}

/** The slips for a sum, most telling first: the other operation, the next fact along, off by one, off by ten. */
function slips(a: number, op: MathsOp, b: number, answer: number): number[] {
  if (op === '+') return [Math.abs(a - b), answer + 1, answer - 1, answer + 10, answer - 10];
  if (op === '-') return [a + b, answer + 1, answer - 1, answer + 10, answer - 10];
  if (op === '×') return [a + b, a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, answer + 1, answer - 1, answer + 10, answer - 10];
  return [a - b, answer + 1, answer - 1, answer + 2, answer + 10];
}

/** `count` wrong answers: whole, never negative, never the answer, never repeated. */
function wrongAnswers(rng: () => number, a: number, op: MathsOp, b: number, answer: number, count: number): number[] {
  const out = new Set<number>();
  for (const n of shuffle(rng, slips(a, op, b, answer))) {
    if (out.size === count) break;
    if (Number.isInteger(n) && n >= 0 && n !== answer) out.add(n);
  }
  // Too few slips survived (small numbers): fill with the next numbers up, which are always free in the end.
  for (let n = answer + 2; out.size < count; n++) out.add(n);
  return [...out];
}

export function createMathsRound(options: MathsRoundOptions = {}): MathsRound {
  const ops = [...new Set(options.ops ?? MATHS_OPS)].filter(isOp);
  if (ops.length < 1) throw new Error("playcn QuickMaths: ops needs at least one of '+', '-', '×', '÷'");
  const rng = seeded(finite(options.seed) ?? Math.floor(Math.random() * 2 ** 32));
  const max = clamp(Math.round(finite(options.max) ?? 12), 2, 99);
  const count = clamp(Math.round(finite(options.choices) ?? 4), 2, 4);
  const op = ops[Math.floor(rng() * ops.length)];
  let a: number;
  let b: number;
  if (op === '+') {
    a = int(rng, 1, max);
    b = int(rng, 1, max);
  } else if (op === '-') {
    // The smaller number is taken from the larger, so the answer is 1 or more.
    a = int(rng, 2, max);
    b = int(rng, 1, a - 1);
  } else if (op === '×') {
    a = int(rng, 2, max);
    b = int(rng, 2, max);
  } else {
    // Built backwards from a times-table fact, so it always divides exactly.
    b = int(rng, 2, max);
    a = b * int(rng, 2, max);
  }
  const answer = work(a, op, b);
  return { a, b, op, answer, choices: shuffle(rng, [answer, ...wrongAnswers(rng, a, op, b, answer, count - 1)]) };
}

/** Why a round cannot be played, or null if it can. A round you write may go below zero; a made one never does. */
export function roundProblem(round: MathsRound): string | null {
  if (!round || !isOp(round.op)) return `op must be one of '+', '-', '×', '÷', got ${String(round?.op)}`;
  if (!Number.isSafeInteger(round.a) || !Number.isSafeInteger(round.b)) return 'a and b must be whole numbers';
  if (round.op === '÷' && (round.b === 0 || round.a % round.b !== 0)) return 'a ÷ b must come out whole';
  const answer = work(round.a, round.op, round.b);
  if (round.answer !== answer) return `answer must be ${numberText(answer)}, which is ${sumText(round)}`;
  if (!Array.isArray(round.choices) || round.choices.length < 2 || round.choices.length > 6) return 'choices must hold 2 to 6 numbers';
  if (!round.choices.every((n) => Number.isSafeInteger(n))) return 'choices must be whole numbers';
  if (new Set(round.choices).size !== round.choices.length) return 'choices must not repeat';
  if (!round.choices.includes(round.answer)) return 'choices must include the answer';
  return null;
}

export function assertRound(round: MathsRound): MathsRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn QuickMaths: invalid round: ${problem}`);
  return round;
}

export function scoreMaths(round: MathsRound, picked: number | null, ms: number): MathsResult {
  return { correct: picked === round.answer, picked, answer: round.answer, ms: Math.max(0, Math.round(ms)), timedOut: picked === null };
}

/** A number as printed: a real minus sign below zero. */
export function numberText(n: number): string {
  return n < 0 ? `−${-n}` : String(n);
}

/** The sum as printed: "7 × 8", "9 − 4". */
export function sumText(round: Pick<MathsRound, 'a' | 'b' | 'op'>): string {
  return `${numberText(round.a)} ${round.op === '-' ? '−' : round.op} ${numberText(round.b)}`;
}

const WORDS: Record<MathsOp, string> = { '+': 'plus', '-': 'minus', '×': 'times', '÷': 'divided by' };

/** A number as spoken: "minus 3" below zero. */
export function numberSpoken(n: number): string {
  return n < 0 ? `minus ${-n}` : String(n);
}

/** The sum as spoken, for screen readers: "7 times 8". */
export function sumSpoken(round: Pick<MathsRound, 'a' | 'b' | 'op'>): string {
  return `${numberSpoken(round.a)} ${WORDS[round.op]} ${numberSpoken(round.b)}`;
}

/** The whole sum, for after the answer: "7 × 8 = 56." */
export function explain(round: MathsRound): string {
  return `${sumText(round)} = ${numberText(round.answer)}.`;
}
