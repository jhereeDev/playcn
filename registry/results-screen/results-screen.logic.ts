// playcn · results screen logic. The sums behind the end-of-run screen: stars from a score, a headline, the stat
// rows, whether it is a new best, and a plain line to share. Pure functions, no React.
//
// Copy this file with results-screen.tsx and theme.ts into the same folder. MIT licence, https://playcn.jhere.site

/** What a run came to. A game session's summary fits: pass its `best` as `bestStreak`. */
export interface ResultsInput {
  /** Rounds answered right. */
  correct: number;
  /** Rounds in the run. */
  rounds: number;
  /** Longest run of right answers. Leave out to hide the row. */
  bestStreak?: number;
  /** Mean answer time in milliseconds. Leave out, or pass null, to hide the row. */
  averageMs?: number | null;
  /** The most rounds the player got right before this run. Beating it earns the "New best" badge. */
  previousBest?: number | null;
  /** The game's name, shown above the headline and used in the share line. */
  title?: string;
}

/** The share of the rounds needed for one, two and three stars, each from 0 to 1. */
export type StarThresholds = readonly [one: number, two: number, three: number];

/** One star from 40% right, two from 70%, three from 90%. */
export const DEFAULT_THRESHOLDS: StarThresholds = [0.4, 0.7, 0.9];

/** One row of the results. */
export interface ResultStat {
  key: 'right' | 'streak' | 'time' | 'best';
  label: string;
  value: string;
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Whole, non-negative counts, with `correct` held to 0..rounds. Anything that is not a finite number counts as 0. */
export function tally(correct: number, rounds: number): { correct: number; rounds: number } {
  const r = finite(rounds) ? Math.max(0, Math.round(rounds)) : 0;
  const c = finite(correct) ? Math.max(0, Math.round(correct)) : 0;
  return { correct: Math.min(c, r), rounds: r };
}

/**
 * Thresholds made safe: each held to 0..1, a missing or junk one replaced by its default, then sorted, so they
 * can be passed in any order. A threshold of 0 gives that star to every run that has rounds.
 */
export function cleanThresholds(thresholds?: readonly number[]): StarThresholds {
  const list = Array.isArray(thresholds) ? thresholds : [];
  const safe = DEFAULT_THRESHOLDS.map((fallback, i) => (finite(list[i]) ? Math.min(1, Math.max(0, list[i])) : fallback)).sort((a, b) => a - b);
  return [safe[0], safe[1], safe[2]];
}

/** Stars for a run, 0 to 3: one for each threshold the share of right answers reaches. No rounds, no stars. */
export function starsFor(correct: number, rounds: number, thresholds?: readonly number[]): 0 | 1 | 2 | 3 {
  const n = tally(correct, rounds);
  if (n.rounds === 0) return 0;
  const share = n.correct / n.rounds;
  // The small allowance keeps a share such as 7/10 from falling under 0.7 through float rounding.
  return cleanThresholds(thresholds).filter((need) => share + 1e-9 >= need).length as 0 | 1 | 2 | 3;
}

/** What a screen reader hears for the stars: "2 of 3 stars". */
export function starsLabel(stars: number): string {
  const n = finite(stars) ? Math.min(3, Math.max(0, Math.round(stars))) : 0;
  return `${n} of 3 stars`;
}

/** A word or two for the top of the screen. The bands are fixed: every round, 70%, 40%, below. */
export function resultHeadline(correct: number, rounds: number): string {
  const n = tally(correct, rounds);
  if (n.rounds === 0) return 'Nothing played';
  if (n.correct === n.rounds) return 'Clean sweep';
  const share = n.correct / n.rounds + 1e-9;
  if (share >= 0.7) return 'Strong run';
  if (share >= 0.4) return 'Getting there';
  return 'Keep at it';
}

/** Milliseconds as seconds with two decimals, "0.84s". Null, negative or junk gives a dash. */
export function formatMs(ms: number | null | undefined): string {
  return finite(ms) && ms >= 0 ? `${(ms / 1000).toFixed(2)}s` : '–';
}

/** True when `previousBest` is given and this run got more right. */
export function isNewBest(input: ResultsInput): boolean {
  const n = tally(input.correct, input.rounds);
  return finite(input.previousBest) && n.rounds > 0 && n.correct > Math.max(0, Math.round(input.previousBest));
}

/** The rows to show: Right always; Best streak and Average time when given; Personal best when it was beaten. */
export function resultStats(input: ResultsInput): ResultStat[] {
  const n = tally(input.correct, input.rounds);
  const rows: ResultStat[] = [{ key: 'right', label: 'Right', value: `${n.correct} of ${n.rounds}` }];
  if (finite(input.bestStreak)) rows.push({ key: 'streak', label: 'Best streak', value: String(Math.max(0, Math.round(input.bestStreak))) });
  if (finite(input.averageMs) && input.averageMs >= 0) rows.push({ key: 'time', label: 'Average time', value: formatMs(input.averageMs) });
  if (isNewBest(input)) rows.push({ key: 'best', label: 'Personal best', value: `Up from ${Math.max(0, Math.round(input.previousBest as number))}` });
  return rows;
}

/** One plain line for the Share API: "I got 8 of 10 in Colour clash." */
export function shareText(input: ResultsInput): string {
  const n = tally(input.correct, input.rounds);
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const line = `I got ${n.correct} of ${n.rounds}${title ? ` in ${title}` : ''}.`;
  return isNewBest(input) ? `${line} A new personal best.` : line;
}
