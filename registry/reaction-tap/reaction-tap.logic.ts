// playcn · reaction tap, the rules. Pure: no React, no timers. The player waits a random time for a signal and
// taps as soon as it shows; a tap before it is a jump start. A round is plain data (how long to wait), so you
// can make one on a server, store it, or replay it from its seed.

export interface ReactionRound {
  /** Milliseconds from the round starting to the signal. */
  waitMs: number;
}

export interface ReactionRoundOptions {
  /** Same seed (and the same wait range), same round. Leave out for a random one. */
  seed?: number;
  /** Shortest wait before the signal, in ms. Never below 300. Default 1200. */
  minWaitMs?: number;
  /** Longest wait before the signal, in ms. Raised to `minWaitMs` if it is smaller; never above 60000. Default 3500. */
  maxWaitMs?: number;
}

export interface ReactionResult {
  /** True for a tap after the signal (and inside the time limit, if there is one). */
  correct: boolean;
  /** True for a jump start: the tap came before the signal. */
  early: boolean;
  /** True when there was no tap in time after the signal. */
  timedOut: boolean;
  /** Milliseconds from the signal to the tap. Null on a jump start or a timeout: there is no reaction to time. */
  ms: number | null;
}

export type ReactionRating = 'lightning' | 'quick' | 'steady' | 'slow';

export const DEFAULT_MIN_WAIT_MS = 1200;
export const DEFAULT_MAX_WAIT_MS = 3500;
/** A wait is never shorter than this: below it the signal can be hit by tapping blind. */
export const WAIT_FLOOR_MS = 300;
/** A wait is never longer than this. */
export const WAIT_CEILING_MS = 60000;

/** Upper bounds, in ms, for each rating: under 200 is lightning, under 300 quick, under 450 steady, the rest slow. */
export const RATING_LIMITS = { lightning: 200, quick: 300, steady: 450 } as const;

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

const finite = (n: number | undefined | null) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** The wait range actually used: defaults for missing or non-finite numbers, clamped, and max at least min. */
export function waitRange(options: ReactionRoundOptions = {}): { minWaitMs: number; maxWaitMs: number } {
  const minWaitMs = clamp(Math.round(finite(options.minWaitMs) ?? DEFAULT_MIN_WAIT_MS), WAIT_FLOOR_MS, WAIT_CEILING_MS);
  const maxWaitMs = clamp(Math.round(finite(options.maxWaitMs) ?? DEFAULT_MAX_WAIT_MS), minWaitMs, WAIT_CEILING_MS);
  return { minWaitMs, maxWaitMs };
}

export function createReactionRound(options: ReactionRoundOptions = {}): ReactionRound {
  const { minWaitMs, maxWaitMs } = waitRange(options);
  const rng = seeded(finite(options.seed) ?? Math.floor(Math.random() * 2 ** 32));
  return { waitMs: Math.round(minWaitMs + rng() * (maxWaitMs - minWaitMs)) };
}

/** Why a round cannot be played, or null if it can. */
export function roundProblem(round: ReactionRound): string | null {
  if (!round || typeof round !== 'object') return 'a round is an object like { waitMs: 2000 }';
  if (finite(round.waitMs) === undefined) return `waitMs must be a number of milliseconds, got ${String(round.waitMs)}`;
  if (round.waitMs <= 0) return `waitMs must be more than 0, got ${round.waitMs}`;
  return null;
}

export function assertRound(round: ReactionRound): ReactionRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn ReactionTap: invalid round: ${problem}`);
  return round;
}

/**
 * Score one round. `tappedAtMs` is when the finger went down, in ms from the round starting, or null for no tap.
 * Before `round.waitMs` it is a jump start. From there on, `ms` is the tap time minus the signal time. With a
 * `limitMs`, a tap more than that long after the signal is a timeout, the same as no tap.
 */
export function scoreReaction(round: ReactionRound, tappedAtMs: number | null, limitMs?: number): ReactionResult {
  const tapped = finite(tappedAtMs);
  if (tapped === undefined) return { correct: false, early: false, timedOut: true, ms: null };
  if (tapped < round.waitMs) return { correct: false, early: true, timedOut: false, ms: null };
  const elapsed = tapped - round.waitMs;
  const limit = finite(limitMs);
  // The deadline is judged on the real time; only the reported figure is rounded.
  if (limit !== undefined && limit > 0 && elapsed > limit) return { correct: false, early: false, timedOut: true, ms: null };
  return { correct: true, early: false, timedOut: false, ms: Math.round(elapsed) };
}

/** A plain word for a reaction time. The bounds are in RATING_LIMITS. */
export function rate(ms: number): ReactionRating {
  if (ms < RATING_LIMITS.lightning) return 'lightning';
  if (ms < RATING_LIMITS.quick) return 'quick';
  if (ms < RATING_LIMITS.steady) return 'steady';
  return 'slow';
}

/** One line on what happened, for after the round. */
export function explain(result: ReactionResult): string {
  if (result.early) return 'You tapped before the signal.';
  if (result.timedOut || result.ms === null) return 'No tap in time after the signal.';
  return `${result.ms} ms from the signal to your tap: ${rate(result.ms)}.`;
}
