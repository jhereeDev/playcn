import { clampInt, countdownSteps, formatClock, livesLabel, roundsLabel } from './game-hud.logic';

it('clamps to whole numbers and falls back on junk', () => {
  expect(clampInt(2.6, 0, 5, 1)).toBe(3);
  expect(clampInt(-4, 0, 5, 1)).toBe(0);
  expect(clampInt(99, 0, 5, 1)).toBe(5);
  expect(clampInt(NaN, 0, 5, 1)).toBe(1);
  expect(clampInt(Infinity, 0, 5, 1)).toBe(1);
});

it('lists the countdown steps, with or without a last word', () => {
  expect(countdownSteps()).toEqual(['3', '2', '1', 'Go']);
  expect(countdownSteps(5, 'Play')).toEqual(['5', '4', '3', '2', '1', 'Play']);
  expect(countdownSteps(2, '')).toEqual(['2', '1']);
  expect(countdownSteps(0)).toEqual(['1', 'Go']);
  expect(countdownSteps(50)).toHaveLength(10);
  expect(countdownSteps(NaN)).toEqual(['3', '2', '1', 'Go']);
});

it('shows 0:00 only when no time is left', () => {
  expect(formatClock(65000)).toBe('1:05');
  expect(formatClock(1)).toBe('0:01');
  expect(formatClock(0)).toBe('0:00');
  expect(formatClock(-500)).toBe('0:00');
  expect(formatClock(NaN)).toBe('0:00');
  expect(formatClock(600000)).toBe('10:00');
});

it('words the lives and the rounds for screen readers', () => {
  expect(livesLabel(2, 3)).toBe('2 of 3 lives left');
  expect(livesLabel(9, 3)).toBe('3 of 3 lives left');
  expect(livesLabel(0, 1)).toBe('0 of 1 life left');
  expect(roundsLabel(5, [true, false])).toBe('Round 3 of 5. 1 right, 1 wrong.');
  expect(roundsLabel(2, [true, true, true])).toBe('Round 2 of 2. 2 right, 0 wrong.');
  expect(roundsLabel(3, [])).toBe('Round 1 of 3. 0 right, 0 wrong.');
});
