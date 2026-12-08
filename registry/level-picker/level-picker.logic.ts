// playcn · level picker logic. Works out which levels are done, open or locked from plain progress data, finds
// the next level to play, counts stars, records a result and words each tile for a screen reader. Pure functions,
// no React.
//
// Copy this file with level-picker.tsx and theme.ts into the same folder. MIT licence, https://playcn.jhere.site

/** The most stars a level can hold. */
export const MAX_STARS = 3;

/** The most levels one picker shows. */
export const MAX_LEVELS = 500;

/** Progress keyed by level number, starting at 1. Plain data: keep it wherever you keep saves. */
export type LevelProgress = Record<number, { stars?: number; done?: boolean }>;

export type LevelState = 'done' | 'open' | 'locked';

export interface LevelItem {
  /** The level number, starting at 1. */
  level: number;
  state: LevelState;
  /** Stars earned, 0 to 3. */
  stars: number;
}

export interface LevelOptions {
  /** 'order' (default): a level opens when the one before it is done. 'all': every level is open. */
  unlock?: 'order' | 'all';
  /** Open this many levels past each done one (and at the start), so a player can skip a level they are stuck on. Default 1. */
  unlockAhead?: number;
}

function whole(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** How many levels to show: a whole number from 1 to 500. Anything else becomes 1. */
export function levelCount(count: number): number {
  return whole(count, 1, MAX_LEVELS, 1);
}

/** One level's stars and whether it is done, with junk read as nothing. Stars above 0 mean done. */
function read(progress: LevelProgress | null | undefined, level: number): { stars: number; done: boolean } {
  const entry: unknown = progress && typeof progress === 'object' ? (progress as Record<number, unknown>)[level] : undefined;
  if (!entry || typeof entry !== 'object') return { stars: 0, done: false };
  const { stars: rawStars, done: rawDone } = entry as { stars?: unknown; done?: unknown };
  const stars = whole(rawStars, 0, MAX_STARS, 0);
  return { stars, done: rawDone === true || stars > 0 };
}

/**
 * Every level from 1 to `count` with its state and stars. A level is open when it is level 1 or the level before
 * it is done. `unlock: 'all'` opens everything; `unlockAhead: n` opens the n levels after each done one.
 */
export function levelStates(count: number, progress: LevelProgress | null | undefined, options: LevelOptions = {}): LevelItem[] {
  const n = levelCount(count);
  const entries = Array.from({ length: n }, (_, i) => read(progress, i + 1));
  // 1 is the default rule: only the level straight after a done one opens.
  const ahead = whole(options.unlockAhead, 1, MAX_LEVELS, 1);
  return entries.map((e, i) => {
    const level = i + 1;
    if (e.done) return { level, state: 'done', stars: e.stars };
    const open = options.unlock === 'all' || level <= ahead || entries.slice(Math.max(0, i - ahead), i).some((before) => before.done);
    return { level, state: open ? 'open' : 'locked', stars: 0 };
  });
}

/** The first level that is not done yet (it is always open), or null when every level is done. */
export function nextLevel(count: number, progress: LevelProgress | null | undefined): number | null {
  const n = levelCount(count);
  for (let level = 1; level <= n; level++) if (!read(progress, level).done) return level;
  return null;
}

/** Stars earned across levels 1 to `count`. */
export function totalStars(count: number, progress: LevelProgress | null | undefined): number {
  const n = levelCount(count);
  let sum = 0;
  for (let level = 1; level <= n; level++) sum += read(progress, level).stars;
  return sum;
}

/**
 * A new progress object with `level` marked done and its best star count kept: a worse replay never lowers it.
 * The object passed in is not changed. A level that is not a whole number from 1 up returns an unchanged copy.
 */
export function withResult(progress: LevelProgress | null | undefined, level: number, stars = 0): LevelProgress {
  const next: LevelProgress = progress && typeof progress === 'object' ? { ...progress } : {};
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1) return next;
  const best = Math.max(read(progress, level).stars, whole(stars, 0, MAX_STARS, 0));
  next[level] = { stars: best, done: true };
  return next;
}

/** What a screen reader hears for a tile: "Level 3, done, 2 of 3 stars", "Level 4, open", "Level 5, locked". */
export function levelLabel(item: LevelItem, showStars = true): string {
  if (item.state !== 'done') return `Level ${item.level}, ${item.state}`;
  return showStars ? `Level ${item.level}, done, ${whole(item.stars, 0, MAX_STARS, 0)} of ${MAX_STARS} stars` : `Level ${item.level}, done`;
}
