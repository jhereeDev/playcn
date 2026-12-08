import { assertRound, createScrambleRound, DEFAULT_WORDS, explain, normaliseWord, roundProblem, scoreScramble, wordProblem } from './word-scramble.logic';

const sorted = (letters: readonly string[]) => [...letters].sort().join('');

describe('createScrambleRound', () => {
  it('is the same round for the same seed', () => {
    expect(createScrambleRound({ seed: 11 })).toEqual(createScrambleRound({ seed: 11 }));
    expect(createScrambleRound({ seed: 11, words: ['listen', 'silent', 'apple'] })).toEqual(createScrambleRound({ seed: 11, words: ['listen', 'silent', 'apple'] }));
  });

  it('always makes a playable round: the tiles are the word shuffled, never the word itself', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 5000; seed++) {
      const r = createScrambleRound({ seed });
      expect(roundProblem(r)).toBeNull();
      expect(DEFAULT_WORDS).toContain(r.word);
      expect(sorted(r.tiles)).toBe(sorted(Array.from(r.word)));
      expect(r.tiles.join('')).not.toBe(r.word);
      expect(r.accepted).not.toContain(r.tiles.join(''));
      seen.add(r.word);
    }
    expect(seen.size).toBe(DEFAULT_WORDS.length);
  });

  it('never deals the word itself, even when there is only one other order', () => {
    for (let seed = 0; seed < 2000; seed++) {
      expect(createScrambleRound({ seed, words: ['on'] }).tiles).toEqual(['N', 'O']);
      const r = createScrambleRound({ seed, words: ['eel', 'no', 'on'] });
      expect(r.tiles.join('')).not.toBe(r.word);
      expect(sorted(r.tiles)).toBe(sorted(Array.from(r.word)));
    }
  });

  it('keeps the default list to plain words of 4 to 7 letters, with no repeats', () => {
    expect(new Set(DEFAULT_WORDS).size).toBe(DEFAULT_WORDS.length);
    for (const w of DEFAULT_WORDS) {
      expect(w).toMatch(/^[A-Z]{4,7}$/);
      expect(normaliseWord(w)).toBe(w);
    }
    for (const length of [4, 5, 6, 7]) expect(DEFAULT_WORDS.filter((w) => w.length === length).length).toBeGreaterThanOrEqual(8);
  });

  it('stores the other words with the same letters, and avoids dealing them as the tiles', () => {
    const words = ['listen', 'Silent', ' enlist ', 'apple'];
    for (let seed = 0; seed < 2000; seed++) {
      const r = createScrambleRound({ seed, words });
      if (r.word === 'APPLE') expect(r.accepted).toEqual([]);
      else expect([r.word, ...r.accepted].sort()).toEqual(['ENLIST', 'LISTEN', 'SILENT']);
      expect(r.accepted).not.toContain(r.word);
      expect(['LISTEN', 'SILENT', 'ENLIST', 'APPLE']).not.toContain(r.tiles.join(''));
    }
    expect(createScrambleRound({ seed: 3, words: ['melon', 'MELON', ' melon'] }).accepted).toEqual([]);
  });

  it('normalises words: trimmed, upper-case, and letters counted by code point', () => {
    expect(createScrambleRound({ seed: 1, words: ['  frog '] }).word).toBe('FROG');
    const accent = createScrambleRound({ seed: 1, words: ['étés'] });
    expect(accent.word).toBe('ÉTÉS');
    expect(accent.tiles).toHaveLength(4);
    // Deseret letters live outside the basic plane: two UTF-16 units each, one tile each.
    const astral = createScrambleRound({ seed: 1, words: ['\u{10428}\u{10429}\u{1042A}'] });
    expect(astral.word).toBe('\u{10400}\u{10401}\u{10402}');
    expect(astral.tiles).toHaveLength(3);
    expect(sorted(astral.tiles)).toBe(sorted(['\u{10400}', '\u{10401}', '\u{10402}']));
  });

  it('rejects words it cannot scramble, with a reason', () => {
    expect(() => createScrambleRound({ words: [] })).toThrow(/at least 1 word/);
    expect(() => createScrambleRound({ words: ['frog', ''] })).toThrow(/playcn WordScramble: a word must not be empty/);
    expect(() => createScrambleRound({ words: ['   '] })).toThrow(/must not be empty/);
    expect(() => createScrambleRound({ words: ['ice cream'] })).toThrow(/"ice cream" must hold letters only/);
    expect(() => createScrambleRound({ words: ['r2d2'] })).toThrow(/letters only/);
    expect(() => createScrambleRound({ words: ["don't"] })).toThrow(/letters only/);
    expect(() => createScrambleRound({ words: ['aaa'] })).toThrow(/"aaa" needs at least two different letters/);
    expect(() => createScrambleRound({ words: ['a'] })).toThrow(/two different letters/);
    expect(() => createScrambleRound({ words: [7 as never] })).toThrow(/must be a string/);
    expect(() => createScrambleRound({ words: 'frog' as never })).toThrow(/must be a list/);
    expect(wordProblem('frog')).toBeNull();
  });

  it('ignores a non-finite seed', () => {
    expect(roundProblem(createScrambleRound({ seed: NaN }))).toBeNull();
  });
});

describe('rounds, scoring and explanations', () => {
  const round = { word: 'LISTEN', tiles: ['T', 'I', 'L', 'N', 'E', 'S'], accepted: ['SILENT'] };
  const plain = { word: 'FROG', tiles: ['G', 'O', 'R', 'F'], accepted: [] };

  it('scores the word, an accepted anagram, a miss and a timeout', () => {
    expect(scoreScramble(round, 'LISTEN', 812.4)).toEqual({ correct: true, given: 'LISTEN', answer: 'LISTEN', ms: 812, timedOut: false });
    expect(scoreScramble(round, 'SILENT', 900)).toEqual({ correct: true, given: 'SILENT', answer: 'LISTEN', ms: 900, timedOut: false });
    expect(scoreScramble(round, ' silent ', 900).correct).toBe(true);
    expect(scoreScramble(round, 'ENLIST', 500)).toMatchObject({ correct: false, given: 'ENLIST', timedOut: false });
    expect(scoreScramble(round, 'TILNES', 500).correct).toBe(false);
    expect(scoreScramble(round, null, 3000)).toEqual({ correct: false, given: null, answer: 'LISTEN', ms: 3000, timedOut: true });
    expect(scoreScramble(round, 'LISTEN', -5).ms).toBe(0);
  });

  it('explains each ending in plain words', () => {
    expect(explain(plain, scoreScramble(plain, 'FROG', 1))).toBe('FROG is the word.');
    expect(explain(plain, scoreScramble(plain, 'GORF', 1))).toBe('The word was FROG, not GORF.');
    expect(explain(plain, scoreScramble(plain, null, 1))).toBe('The word was FROG.');
    expect(explain(round, scoreScramble(round, 'LISTEN', 1))).toBe('LISTEN is the word. SILENT would count too.');
    expect(explain(round, scoreScramble(round, 'SILENT', 1))).toBe('SILENT counts: it uses the same letters as LISTEN.');
    expect(explain(round, scoreScramble(round, 'TILNES', 1))).toBe('The word was LISTEN, not TILNES. SILENT would count too.');
    expect(explain(round, scoreScramble(round, null, 1))).toBe('The word was LISTEN. SILENT would count too.');
  });

  it('rejects broken rounds with a reason', () => {
    expect(roundProblem(round)).toBeNull();
    expect(roundProblem({ ...round, tiles: ['L', 'I', 'S', 'T', 'E', 'N'] })).toMatch(/already spell/);
    expect(roundProblem({ ...round, tiles: ['T', 'I', 'L', 'N', 'E'] })).toMatch(/letters of LISTEN/);
    expect(roundProblem({ ...round, tiles: ['T', 'I', 'L', 'N', 'E', 'E'] })).toMatch(/letters of LISTEN/);
    expect(roundProblem({ ...round, tiles: ['TI', 'L', 'N', 'E', 'S'] })).toMatch(/one letter/);
    expect(roundProblem({ ...round, tiles: 'TILNES' as never })).toMatch(/tiles must be a list/);
    expect(roundProblem({ ...round, word: 'LIS TEN' })).toMatch(/letters only/);
    expect(roundProblem({ ...round, word: '' })).toMatch(/empty/);
    expect(roundProblem({ ...round, accepted: ['APPLE'] })).toMatch(/exactly the letters of LISTEN/);
    expect(roundProblem({ ...round, accepted: 'SILENT' as never })).toMatch(/accepted must be a list/);
    expect(roundProblem(null as never)).toMatch(/object/);
    expect(() => assertRound({ ...round, tiles: ['L', 'I', 'S', 'T', 'E', 'N'] })).toThrow(/playcn WordScramble: invalid round/);
  });

  it('normalises a hand-written round', () => {
    expect(assertRound({ word: ' listen', tiles: ['t', 'i', 'l', 'n', 'e', 's'], accepted: ['silent', 'SILENT', 'listen'] })).toEqual(round);
    expect(assertRound({ word: 'frog', tiles: ['g', 'o', 'r', 'f'] } as never)).toEqual(plain);
  });
});
