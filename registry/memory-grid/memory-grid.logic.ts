// playcn · memory grid, the rules. Pure: no React, no timers. Squares light up, go dark, and are tapped from
// memory. A round is plain data, so you can make one on a server, store it, or replay it from its seed.

export interface MemoryRound {
  /** Squares per side. The grid has size × size cells, numbered left to right, top to bottom, from 0. */
  size: number;
  /** The cells that light up, sorted. */
  lit: number[];
  /** How long the lit squares stay on screen, in milliseconds. */
  showMs: number;
}

export interface MemoryRoundOptions {
  /** Same seed, same round. Leave out for a random one. */
  seed?: number;
  /** Squares per side, 2 to 8. Default 4. */
  size?: number;
  /** How many squares light up. Default: 4 to 6 on a 4×4 grid, scaled to the grid's area. */
  count?: number;
  /** Override the time on screen. Default: 1100 ms plus 250 ms per lit square. */
  showMs?: number;
}

export type CellResult = 'right' | 'wrong' | 'missed' | 'idle';

export interface MemoryResult {
  /** Every lit square found and nothing else tapped. */
  correct: boolean;
  /** Tapped and lit. */
  right: number[];
  /** Tapped but not lit. */
  wrong: number[];
  /** Lit but not tapped. */
  missed: number[];
  /** What was tapped, sorted. */
  picks: number[];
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

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const sorted = (cells: readonly number[]) => [...cells].sort((a, b) => a - b);
/** A finite number, or undefined so the default applies. NaN and Infinity never reach the round. */
const finite = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);

export function createMemoryRound(options: MemoryRoundOptions = {}): MemoryRound {
  const seed = finite(options.seed);
  const rng = seeded(seed ?? Math.floor(Math.random() * 2 ** 32));
  const size = clamp(Math.round(finite(options.size) ?? 4), 2, 8);
  const cells = size * size;
  // On a 4×4 grid this is 4 to 6 of 16; bigger grids light proportionally more.
  const low = Math.max(1, Math.round(cells * 0.25));
  const high = Math.max(low, Math.round(cells * 0.375));
  const count = clamp(Math.round(finite(options.count) ?? low + Math.floor(rng() * (high - low + 1))), 1, cells - 1);
  const order = Array.from({ length: cells }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const lit = sorted(order.slice(0, count));
  const showMs = finite(options.showMs);
  return { size, lit, showMs: showMs !== undefined && showMs >= 0 ? showMs : 1100 + count * 250 };
}

/** Why a round cannot be played, or null if it can. */
export function roundProblem(round: MemoryRound): string | null {
  const { size, lit, showMs } = round;
  if (!Number.isInteger(size) || size < 2 || size > 8) return `size must be a whole number from 2 to 8, got ${size}`;
  if (!Array.isArray(lit) || lit.length === 0) return 'lit must name at least one cell';
  if (lit.length >= size * size) return `lit must leave at least one cell dark, got ${lit.length} of ${size * size}`;
  if (lit.some((c) => !Number.isInteger(c) || c < 0 || c >= size * size)) return `lit cells must be whole numbers from 0 to ${size * size - 1}`;
  if (new Set(lit).size !== lit.length) return 'lit must not repeat a cell';
  if (!Number.isFinite(showMs) || showMs < 0) return `showMs must be a number of milliseconds, got ${showMs}`;
  return null;
}

/** The round, with its cells sorted, or a clear error if it cannot be played. */
export function assertRound(round: MemoryRound): MemoryRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn MemoryGrid: invalid round: ${problem}`);
  return { ...round, lit: sorted(round.lit) };
}

export function scoreRound(round: Pick<MemoryRound, 'lit'>, picks: readonly number[]): MemoryResult {
  const lit = new Set(round.lit);
  const chosen = new Set(picks);
  const right = sorted([...chosen].filter((c) => lit.has(c)));
  const wrong = sorted([...chosen].filter((c) => !lit.has(c)));
  const missed = sorted(round.lit.filter((c) => !chosen.has(c)));
  return { correct: wrong.length === 0 && missed.length === 0, right, wrong, missed, picks: sorted([...chosen]) };
}

export function cellResult(cell: number, round: Pick<MemoryRound, 'lit'>, picks: readonly number[]): CellResult {
  const isLit = round.lit.includes(cell);
  const picked = picks.includes(cell);
  if (isLit && picked) return 'right';
  if (picked) return 'wrong';
  if (isLit) return 'missed';
  return 'idle';
}
