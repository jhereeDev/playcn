// playcn · daily challenge, the rules. Pure: no React, no clock of its own. A day is a 'YYYY-MM-DD' key; the key
// seeds every round, so everyone who plays that calendar day gets the same run. The days a player has finished
// are a plain list of keys that you store; the streak is worked out from it.
//
// Copy this file with daily-challenge.tsx. MIT licence, https://playcn.jhere.site

export type DailyGame = 'colour-clash' | 'odd-one-out' | 'what-comes-next';

export const DAILY_GAMES: readonly DailyGame[] = ['colour-clash', 'odd-one-out', 'what-comes-next'];

export interface DailyRound {
  game: DailyGame;
  /** The seed to pass to that game. */
  seed: number;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number) => String(n).padStart(2, '0');

/** The day's key, 'YYYY-MM-DD', on the player's own calendar (or UTC, for one worldwide day). */
export function dayKey(date: Date, zone: 'local' | 'utc' = 'local'): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error('playcn daily challenge: date must be a valid Date.');
  return zone === 'utc' ? `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Days since 1970-01-01 for a key, or null if it is not a real calendar day. */
export function dayNumber(key: string): number | null {
  const m = typeof key === 'string' ? KEY.exec(key) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const at = new Date(Date.UTC(y, mo - 1, d));
  if (at.getUTCFullYear() !== y || at.getUTCMonth() !== mo - 1 || at.getUTCDate() !== d) return null;
  return Math.round(at.getTime() / 86400000);
}

/** "Tuesday 8 December" for a key. English, fixed wording: pass your own label to the component to localise. */
export function dayLabel(key: string): string {
  const n = dayNumber(key);
  if (n === null) return key;
  const at = new Date(n * 86400000);
  return `${DAYS[at.getUTCDay()]} ${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`;
}

/** A 32-bit number from any text (FNV-1a). The same text always gives the same number. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The day's run: which game each round plays and the seed it plays with. The same key, games and round count
 * always give the same plan. Games take turns in an order shuffled by the day, so every game appears before any
 * repeats.
 */
export function dailyPlan(key: string, games: readonly DailyGame[] = DAILY_GAMES, rounds = 5): DailyRound[] {
  const pool = [...new Set(games.filter((g) => DAILY_GAMES.includes(g)))];
  if (!pool.length) throw new Error(`playcn daily challenge: games needs at least one of ${DAILY_GAMES.join(', ')}.`);
  const n = typeof rounds === 'number' && Number.isFinite(rounds) ? Math.min(100, Math.max(1, Math.round(rounds))) : 5;
  // Fisher-Yates, driven by hashes of the key so the order is the day's own.
  const order = [...pool];
  for (let i = order.length - 1; i > 0; i--) {
    const j = hashSeed(`${key}/order/${i}`) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return Array.from({ length: n }, (_, i) => ({ game: order[i % order.length], seed: hashSeed(`${key}/round/${i}`) }));
}

/** The list with `key` added: no repeats, real days only, oldest first. Returns a new array. */
export function withDay(history: readonly string[] | undefined, key: string): string[] {
  const days = new Map<number, string>();
  for (const k of [...(history ?? []), key]) {
    const n = dayNumber(k);
    if (n !== null) days.set(n, k);
  }
  return [...days.entries()].sort((a, b) => a[0] - b[0]).map(([, k]) => k);
}

/**
 * Days in a row, ending today or yesterday: a streak is still alive until today ends, so yesterday's run counts
 * before today's is played. Anything older than yesterday is a broken streak: 0.
 */
export function dayStreak(history: readonly string[] | undefined, today: string): number {
  const now = dayNumber(today);
  if (now === null) return 0;
  const played = new Set<number>();
  for (const k of history ?? []) {
    const n = dayNumber(k);
    if (n !== null && n <= now) played.add(n);
  }
  let at = played.has(now) ? now : now - 1;
  let streak = 0;
  while (played.has(at)) {
    streak++;
    at--;
  }
  return streak;
}

/** True if `today` is in the list. */
export function playedOn(history: readonly string[] | undefined, today: string): boolean {
  const now = dayNumber(today);
  return now !== null && (history ?? []).some((k) => dayNumber(k) === now);
}

/** "3 days in a row", "1 day in a row", or a nudge when there is no streak. */
export function streakLabel(streak: number): string {
  if (!(streak > 0)) return 'Start a streak today';
  return `${streak} ${streak === 1 ? 'day' : 'days'} in a row`;
}
