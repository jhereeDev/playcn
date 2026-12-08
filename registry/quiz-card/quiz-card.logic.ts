// playcn · quiz card, the rules. Pure: no React, no timers. A question is plain data you write: a prompt, the
// answer, and optionally wrong answers, other accepted spellings and a line on why. It plays as multiple choice
// (when it has wrong answers) or typed. Typed answers forgive case, accents, punctuation, a leading article and
// small typos in long answers, and stay strict about numbers and short answers, where one character matters.

export interface QuizQuestion {
  prompt: string;
  answer: string;
  /** Wrong answers to choose between. With none, the question is typed. */
  wrong?: readonly string[];
  /** Other spellings accepted when typed: "USA" for "United States". */
  also?: readonly string[];
  /** Shown after the answer. */
  why?: string;
}

export type QuizMode = 'choice' | 'type';

export interface QuizRound {
  prompt: string;
  answer: string;
  also: string[];
  why?: string;
  mode: QuizMode;
  /** The choices, shuffled, answer included. Empty when typed. */
  options: string[];
}

export interface QuizRoundOptions {
  /** Same seed, same order of choices. Leave out for a random one. */
  seed?: number;
  /** 'choice' or 'type'. Default 'choice' when the question has wrong answers, otherwise 'type'. */
  mode?: QuizMode;
  /** How many choices, 2 up to 1 + the wrong answers. Default 4. */
  choices?: number;
}

export interface QuizResult {
  correct: boolean;
  /** The choice tapped or the text typed; null if time ran out. */
  given: string | null;
  answer: string;
  /** Milliseconds from the question appearing to the answer; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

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

/** Lower-case, strip accents and punctuation, collapse spaces, drop a leading article. */
export function normalize(text: string): string {
  const base = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    // A typographic minus is a minus: "−2" must not become "2".
    .replace(/[\u2212\u2012\u2013\uFE63\uFF0D]/g, '-')
    // "%" stays, so "2%" is not "2".
    .replace(/[^\p{L}\p{N}\s.\-/%]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Keep "." and "-" only where they are part of a number (3.5, -2); elsewhere they are punctuation.
  const cleaned = base
    .replace(/(?<![0-9])\.(?![0-9])/g, ' ')
    .replace(/(?<![0-9])\.(?=[0-9])/g, '0.')
    .replace(/-(?![0-9])/g, ' ')
    .replace(/(?<=[\p{L}\p{N}])-(?=[0-9])/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.replace(/^(the|a|an) (?=\S)/, '');
}

/** Edit distance, stopping early once it passes `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = row[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

const NUMERIC = /^-?[0-9]+([./][0-9]+)?$/;

/** Typos allowed for an answer: none if it has a digit or is under 5 letters, one up to 9, two beyond. */
function tolerance(expected: string): number {
  if (/[0-9]/.test(expected)) return 0;
  if (expected.length < 5) return 0;
  return expected.length < 10 ? 1 : 2;
}

/** A decimal or fraction as an exact ratio of big integers, so 0.5 = 1/2 and no two different numbers round together. */
function ratio(text: string): [bigint, bigint] | null {
  if (!NUMERIC.test(text)) return null;
  const neg = text.startsWith('-');
  const t = neg ? text.slice(1) : text;
  let n: bigint;
  let d: bigint;
  if (t.includes('/')) {
    const [a, b] = t.split('/');
    n = BigInt(a);
    d = BigInt(b);
  } else {
    const [whole, frac = ''] = t.split('.');
    n = BigInt(whole + frac);
    d = 10n ** BigInt(frac.length);
  }
  if (d === 0n) return null;
  return [neg ? -n : n, d];
}

function sameNumber(a: string, b: string): boolean {
  const x = ratio(a);
  const y = ratio(b);
  return x !== null && y !== null && x[0] * y[1] === y[0] * x[1];
}

/** One key per meaning: the same number written two ways ("0.5", "1/2") gets one key. */
function meaning(text: string): string {
  const key = normalize(text);
  const r = ratio(key);
  if (!r) return key;
  const [n, d] = r;
  const abs = (v: bigint) => (v < 0n ? -v : v);
  let a = abs(n);
  let b = d;
  while (b) [a, b] = [b, a % b];
  const g = a || 1n;
  return `#${n / g}/${d / g}`;
}

/** Whether typed text matches the answer or one of its accepted alternatives. */
export function matches(typed: string, answer: string, also: readonly string[] = []): boolean {
  const given = normalize(typed);
  if (!given) return false;
  return [answer, ...also].some((candidate) => {
    const expected = normalize(candidate);
    if (!expected) return false;
    if (given === expected) return true;
    if (NUMERIC.test(expected) && NUMERIC.test(given)) return sameNumber(given, expected);
    return distance(given, expected, tolerance(expected)) <= tolerance(expected);
  });
}

/** Why a question cannot be asked, or null if it can. */
export function questionProblem(q: QuizQuestion): string | null {
  if (!q || typeof q.prompt !== 'string' || !q.prompt.trim()) return 'prompt must be a non-empty string';
  if (typeof q.answer !== 'string' || !normalize(q.answer)) return 'answer must be a non-empty string';
  if (q.wrong !== undefined && (!Array.isArray(q.wrong) || q.wrong.some((w) => typeof w !== 'string'))) return 'wrong must be an array of strings';
  if (q.also !== undefined && (!Array.isArray(q.also) || q.also.some((w) => typeof w !== 'string'))) return 'also must be an array of strings';
  return null;
}

/** Wrong answers that are really the answer (or each other) are dropped, so a choice is never right twice. */
function distinctWrong(q: QuizQuestion): string[] {
  const taken = new Set([q.answer, ...(q.also ?? [])].map(meaning));
  const out: string[] = [];
  for (const w of q.wrong ?? []) {
    const key = meaning(w);
    if (!key || taken.has(key)) continue;
    taken.add(key);
    out.push(w.trim());
  }
  return out;
}

export function createQuizRound(question: QuizQuestion, options: QuizRoundOptions = {}): QuizRound {
  const problem = questionProblem(question);
  if (problem) throw new Error(`playcn QuizCard: invalid question: ${problem}`);
  const wrong = distinctWrong(question);
  const mode: QuizMode = options.mode === 'type' || wrong.length === 0 ? 'type' : 'choice';
  const base = { prompt: question.prompt.trim(), answer: question.answer.trim(), also: [...(question.also ?? [])], why: question.why, mode };
  if (mode === 'type') return { ...base, options: [] };
  const rng = seeded(finite(options.seed) ?? Math.floor(Math.random() * 2 ** 32));
  const count = clamp(Math.round(finite(options.choices) ?? 4), 2, wrong.length + 1);
  return { ...base, options: shuffle(rng, [base.answer, ...shuffle(rng, wrong).slice(0, count - 1)]) };
}

/** Why a round cannot be played, or null if it can. */
export function roundProblem(round: QuizRound): string | null {
  const q = questionProblem(round);
  if (q) return q;
  if (round.mode !== 'choice' && round.mode !== 'type') return `mode must be 'choice' or 'type', got ${String(round.mode)}`;
  if (!Array.isArray(round.options)) return 'options must be an array';
  if (round.mode === 'type') return round.options.length === 0 ? null : 'a typed round has no options';
  if (round.options.length < 2) return 'a choice round needs at least 2 options';
  if (round.options.filter((o) => o === round.answer).length !== 1) return 'options must hold the answer exactly once';
  const keys = round.options.map(meaning);
  if (new Set(keys).size !== keys.length) return 'options must all differ, as written and in meaning (0.5 and 1/2 are the same)';
  const right = new Set([round.answer, ...round.also].map(meaning));
  if (round.options.some((o) => o !== round.answer && right.has(meaning(o)))) return 'no wrong option may mean the answer or one of its other spellings';
  return null;
}

export function assertRound(round: QuizRound): QuizRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn QuizCard: invalid round: ${problem}`);
  return round;
}

export function scoreQuiz(round: QuizRound, given: string | null, ms: number): QuizResult {
  const correct = given !== null && (round.mode === 'choice' ? given === round.answer : matches(given, round.answer, round.also));
  return { correct, given, answer: round.answer, ms: Math.max(0, Math.round(ms)), timedOut: given === null };
}
