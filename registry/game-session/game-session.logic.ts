// playcn · game session, the rules. Pure: no React, no timers. A session is a fixed number of rounds of any
// game; each round reports right or wrong (and optionally how fast). The state is plain data, so a run can be
// saved, resumed or sent to a server.

export interface SessionAnswer {
  correct: boolean;
  /** Milliseconds the round took, if the game reports it. */
  ms?: number;
}

export interface SessionState {
  /** How many rounds the session has. */
  rounds: number;
  /** One entry per finished round, in order. */
  answers: SessionAnswer[];
  /** Right answers in a row, counting back from the latest. */
  streak: number;
  /** Longest run of right answers so far. */
  best: number;
}

export interface SessionSummary {
  rounds: number;
  correct: number;
  best: number;
  /** Mean time of the right answers that reported one, rounded; null if none did. */
  averageMs: number | null;
  answers: SessionAnswer[];
}

export function startSession(rounds: number): SessionState {
  const n = typeof rounds === 'number' && Number.isFinite(rounds) ? Math.round(rounds) : 10;
  return { rounds: Math.min(100, Math.max(1, n)), answers: [], streak: 0, best: 0 };
}

export const isDone = (s: SessionState): boolean => s.answers.length >= s.rounds;

/** The state after one more round. A finished session ignores further answers. */
export function record(s: SessionState, answer: SessionAnswer): SessionState {
  if (isDone(s)) return s;
  const ms = typeof answer.ms === 'number' && Number.isFinite(answer.ms) && answer.ms >= 0 ? Math.round(answer.ms) : undefined;
  const entry: SessionAnswer = ms === undefined ? { correct: !!answer.correct } : { correct: !!answer.correct, ms };
  const streak = entry.correct ? s.streak + 1 : 0;
  return { ...s, answers: [...s.answers, entry], streak, best: Math.max(s.best, streak) };
}

export function summarize(s: SessionState): SessionSummary {
  const correct = s.answers.filter((a) => a.correct).length;
  const times = s.answers.filter((a) => a.correct && a.ms !== undefined).map((a) => a.ms as number);
  const averageMs = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  return { rounds: s.rounds, correct, best: s.best, averageMs, answers: s.answers };
}

/** A short headline for the end of a run. */
export function headline(sum: SessionSummary): string {
  if (sum.correct === sum.rounds) return 'Perfect run';
  const share = sum.correct / sum.rounds;
  if (share >= 0.8) return 'Sharp';
  if (share >= 0.5) return 'Good run';
  return 'Warming up';
}
