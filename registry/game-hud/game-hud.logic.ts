// playcn · game HUD logic. The small sums behind the HUD parts: whole-number clamping, the countdown's steps, a
// clock label and the words a screen reader hears. Pure functions, no React.
//
// Copy this file with game-hud.tsx and theme.ts into the same folder. MIT licence, https://playcn.jhere.site

/** A whole number between `min` and `max`; anything that is not a finite number becomes `fallback`. */
export function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** The steps a countdown shows: from 3, with "Go" last, gives ['3', '2', '1', 'Go']. `from` is held to 1..9. */
export function countdownSteps(from = 3, goLabel = 'Go'): string[] {
  const n = clampInt(from, 1, 9, 3);
  const steps = Array.from({ length: n }, (_, i) => String(n - i));
  return goLabel ? [...steps, goLabel] : steps;
}

/** Milliseconds as m:ss, rounded up so the clock shows 0:00 only when no time is left. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** What a screen reader hears for the lives row: "2 of 3 lives left". */
export function livesLabel(lives: number, max: number): string {
  const m = clampInt(max, 1, 10, 3);
  const n = clampInt(lives, 0, m, m);
  return `${n} of ${m} ${m === 1 ? 'life' : 'lives'} left`;
}

/** What a screen reader hears for the round dots: "Round 3 of 5. 1 right, 1 wrong." */
export function roundsLabel(total: number, results: readonly (boolean | null | undefined)[]): string {
  const t = clampInt(total, 1, 500, 1);
  const played = results.slice(0, t).filter((r) => r === true || r === false);
  const right = played.filter((r) => r).length;
  const at = Math.min(played.length + 1, t);
  return `Round ${at} of ${t}. ${right} right, ${played.length - right} wrong.`;
}
