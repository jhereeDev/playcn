import { levelCount, levelLabel, levelStates, nextLevel, totalStars, withResult, type LevelProgress } from './level-picker.logic';

const states = (count: number, progress: LevelProgress | null | undefined, options?: Parameters<typeof levelStates>[2]) => levelStates(count, progress, options).map((i) => i.state);

it('opens level 1 only when nothing is done', () => {
  expect(levelStates(3, {})).toEqual([
    { level: 1, state: 'open', stars: 0 },
    { level: 2, state: 'locked', stars: 0 },
    { level: 3, state: 'locked', stars: 0 },
  ]);
});

it('opens a level when the one before it is done', () => {
  expect(states(5, { 1: { done: true }, 2: { stars: 2 } })).toEqual(['done', 'done', 'open', 'locked', 'locked']);
  expect(levelStates(5, { 1: { done: true }, 2: { stars: 2 } })[1]).toEqual({ level: 2, state: 'done', stars: 2 });
});

it('handles a gap: a done level opens the one after it, and nothing more', () => {
  expect(states(6, { 1: { done: true }, 4: { done: true } })).toEqual(['done', 'open', 'locked', 'done', 'open', 'locked']);
  expect(states(4, { 3: { done: true } })).toEqual(['open', 'locked', 'done', 'open']);
});

it("opens every level with unlock: 'all', keeping done ones done", () => {
  expect(states(4, {}, { unlock: 'all' })).toEqual(['open', 'open', 'open', 'open']);
  expect(states(4, { 2: { stars: 1 } }, { unlock: 'all' })).toEqual(['open', 'done', 'open', 'open']);
  expect(states(3, {}, { unlock: 'order' })).toEqual(['open', 'locked', 'locked']);
});

it('opens the n levels after each done one with unlockAhead', () => {
  expect(states(6, {}, { unlockAhead: 2 })).toEqual(['open', 'open', 'locked', 'locked', 'locked', 'locked']);
  expect(states(6, { 1: { done: true } }, { unlockAhead: 2 })).toEqual(['done', 'open', 'open', 'locked', 'locked', 'locked']);
  expect(states(6, { 1: { done: true }, 3: { done: true } }, { unlockAhead: 2 })).toEqual(['done', 'open', 'done', 'open', 'open', 'locked']);
  expect(states(4, { 1: { done: true } }, { unlockAhead: 99 })).toEqual(['done', 'open', 'open', 'open']);
});

it('treats unlockAhead of 1, 0 or junk as the default order', () => {
  const p = { 1: { done: true } };
  const base = states(5, p);
  expect(states(6, { 1: { done: true }, 4: { done: true } }, { unlockAhead: 1 })).toEqual(['done', 'open', 'locked', 'done', 'open', 'locked']);
  expect(states(5, p, { unlockAhead: 1 })).toEqual(base);
  expect(states(5, p, { unlockAhead: 0 })).toEqual(base);
  expect(states(5, p, { unlockAhead: -3 })).toEqual(base);
  expect(states(5, p, { unlockAhead: NaN })).toEqual(base);
  expect(states(5, p, { unlockAhead: '2' as unknown as number })).toEqual(base);
});

it('holds the count between 1 and 500', () => {
  expect(levelCount(0)).toBe(1);
  expect(levelCount(-9)).toBe(1);
  expect(levelCount(NaN)).toBe(1);
  expect(levelCount(Infinity)).toBe(1);
  expect(levelCount(7.6)).toBe(8);
  expect(levelCount(9999)).toBe(500);
  expect(levelStates(0, {})).toHaveLength(1);
  expect(levelStates(9999, {})).toHaveLength(500);
  expect(levelStates('4' as unknown as number, {})).toHaveLength(1);
});

it('ignores junk progress', () => {
  expect(states(3, null)).toEqual(['open', 'locked', 'locked']);
  expect(states(3, undefined)).toEqual(['open', 'locked', 'locked']);
  expect(states(3, 'nope' as unknown as LevelProgress)).toEqual(['open', 'locked', 'locked']);
  const junk = { 1: null, 2: 'done', 3: { done: 'yes' }, 0: { done: true }, 9: { done: true }, x: { done: true } } as unknown as LevelProgress;
  expect(states(4, junk)).toEqual(['open', 'locked', 'locked', 'locked']);
  expect(totalStars(4, junk)).toBe(0);
  expect(nextLevel(4, junk)).toBe(1);
});

it('clamps stars to 0..3 and reads any stars as done', () => {
  const p = { 1: { stars: 9 }, 2: { stars: -2 }, 3: { stars: NaN }, 4: { stars: 1.4, done: false }, 5: { stars: 0, done: true } } as LevelProgress;
  expect(levelStates(6, p)).toEqual([
    { level: 1, state: 'done', stars: 3 },
    { level: 2, state: 'open', stars: 0 },
    { level: 3, state: 'locked', stars: 0 },
    { level: 4, state: 'done', stars: 1 },
    { level: 5, state: 'done', stars: 0 },
    { level: 6, state: 'open', stars: 0 },
  ]);
});

it('finds the next level to play, or null when all are done', () => {
  expect(nextLevel(3, {})).toBe(1);
  expect(nextLevel(3, { 1: { done: true } })).toBe(2);
  expect(nextLevel(4, { 1: { done: true }, 3: { stars: 3 } })).toBe(2);
  expect(nextLevel(2, { 1: { done: true }, 2: { stars: 1 } })).toBeNull();
  expect(nextLevel(2, { 1: { done: true }, 2: { done: true }, 3: {} })).toBeNull();
  expect(nextLevel(3, null)).toBe(1);
});

it('the next level is always an open one', () => {
  const p = { 1: { done: true }, 2: { done: true }, 5: { done: true } };
  const next = nextLevel(6, p);
  expect(next).toBe(3);
  expect(levelStates(6, p)[2].state).toBe('open');
});

it('adds up the stars inside the count', () => {
  expect(totalStars(5, {})).toBe(0);
  expect(totalStars(5, { 1: { stars: 3 }, 2: { stars: 2 }, 3: { done: true } })).toBe(5);
  expect(totalStars(2, { 1: { stars: 3 }, 2: { stars: 2 }, 3: { stars: 3 } })).toBe(5);
  expect(totalStars(2, { 1: { stars: 50 }, 2: { stars: -1 } })).toBe(3);
});

it('records a result: done, with the stars clamped', () => {
  expect(withResult({}, 1, 2)).toEqual({ 1: { stars: 2, done: true } });
  expect(withResult({}, 2, 9)).toEqual({ 2: { stars: 3, done: true } });
  expect(withResult({}, 2, -1)).toEqual({ 2: { stars: 0, done: true } });
  expect(withResult({}, 2)).toEqual({ 2: { stars: 0, done: true } });
  expect(withResult(null, 1, 1)).toEqual({ 1: { stars: 1, done: true } });
});

it('keeps the best star count and never lowers it', () => {
  const first = withResult({}, 3, 3);
  expect(withResult(first, 3, 1)).toEqual({ 3: { stars: 3, done: true } });
  expect(withResult(first, 3, 0)).toEqual({ 3: { stars: 3, done: true } });
  expect(withResult({ 3: { stars: 1 } }, 3, 2)).toEqual({ 3: { stars: 2, done: true } });
  expect(withResult({ 3: { done: true } }, 3, 2)).toEqual({ 3: { stars: 2, done: true } });
});

it('returns a new object and leaves the old one alone', () => {
  const before: LevelProgress = { 1: { stars: 1, done: true } };
  const frozen = Object.freeze({ ...before, 1: Object.freeze({ ...before[1] }) });
  const after = withResult(frozen, 2, 3);
  expect(after).not.toBe(frozen);
  expect(frozen).toEqual(before);
  expect(after).toEqual({ 1: { stars: 1, done: true }, 2: { stars: 3, done: true } });
  const again = withResult(frozen, 1, 3);
  expect(frozen[1]).toEqual({ stars: 1, done: true });
  expect(again[1]).toEqual({ stars: 3, done: true });
});

it('a level that is not a whole number from 1 up changes nothing', () => {
  const p = { 1: { done: true } };
  for (const bad of [0, -1, 1.5, NaN, Infinity, '2' as unknown as number]) {
    const out = withResult(p, bad, 3);
    expect(out).toEqual(p);
    expect(out).not.toBe(p);
  }
});

it('a recorded result unlocks the level after it', () => {
  let p: LevelProgress = {};
  expect(states(3, p)).toEqual(['open', 'locked', 'locked']);
  p = withResult(p, 1, 2);
  expect(states(3, p)).toEqual(['done', 'open', 'locked']);
  p = withResult(p, 2, 0);
  expect(states(3, p)).toEqual(['done', 'done', 'open']);
  expect(totalStars(3, p)).toBe(2);
});

it('words each tile for screen readers', () => {
  expect(levelLabel({ level: 3, state: 'done', stars: 2 })).toBe('Level 3, done, 2 of 3 stars');
  expect(levelLabel({ level: 3, state: 'done', stars: 0 })).toBe('Level 3, done, 0 of 3 stars');
  expect(levelLabel({ level: 3, state: 'done', stars: 8 })).toBe('Level 3, done, 3 of 3 stars');
  expect(levelLabel({ level: 4, state: 'open', stars: 0 })).toBe('Level 4, open');
  expect(levelLabel({ level: 5, state: 'locked', stars: 0 })).toBe('Level 5, locked');
  expect(levelLabel({ level: 3, state: 'done', stars: 2 }, false)).toBe('Level 3, done');
});
