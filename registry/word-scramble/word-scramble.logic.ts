// playcn · word scramble, the rules. Pure: no React, no timers. A word's letters are shuffled onto tiles and the
// player puts them back in order. Another word from the same list that uses the same letters counts too. A round
// is plain data, so you can make one on a server, store it, or replay it from its seed.

export interface ScrambleRound {
  /** The word to find: upper-case letters only. */
  word: string;
  /** The word's letters, shuffled, one per tile. Never in the word's own order. */
  tiles: string[];
  /** Other words from the same list that use exactly these letters. Spelling one of them is right too. */
  accepted: string[];
}

export interface ScrambleRoundOptions {
  /** Same seed (and same words), same round. Leave out for a random one. */
  seed?: number;
  /** Words to draw from: letters only, each with at least two different letters. Default: DEFAULT_WORDS. */
  words?: readonly string[];
}

export interface ScrambleResult {
  correct: boolean;
  /** What the player spelled, or null if time ran out. */
  given: string | null;
  /** The round's word. */
  answer: string;
  /** Milliseconds from the tiles appearing to the finger going down on the last tile; the limit itself on a timeout. */
  ms: number;
  timedOut: boolean;
}

// Common words of 4 to 7 letters. Apart from LEMON and MELON, which accept each other, none has an everyday anagram.
export const DEFAULT_WORDS: readonly string[] = [
  'FROG', 'JUMP', 'MILK', 'BIRD', 'DUCK', 'GIFT', 'FISH', 'GOLD', 'DESK', 'WIND', 'CAKE', 'DRUM',
  'APPLE', 'HOUSE', 'RIVER', 'MUSIC', 'TIGER', 'PIANO', 'HONEY', 'LEMON', 'MELON', 'CHAIR', 'WATER', 'ROBOT', 'JUICE', 'TRAIN',
  'ORANGE', 'PLANET', 'WINDOW', 'BRIDGE', 'YELLOW', 'MARKET', 'POCKET', 'BUTTON', 'PENCIL', 'ROCKET', 'BASKET', 'JUNGLE',
  'RAINBOW', 'BLANKET', 'CHICKEN', 'JOURNEY', 'LIBRARY', 'MORNING', 'BALLOON', 'DOLPHIN',
];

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

const finite = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);

function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Trimmed, upper-cased and composed (NFC), so "é" typed as two code points is still one letter. */
const tidy = (raw: string) => raw.normalize('NFC').trim().toUpperCase().normalize('NFC');
/** Letters by code point, so a letter outside the basic plane is one tile, not two halves. */
const lettersOf = (word: string) => Array.from(word);
/** The same for every word made of the same letters. */
const signature = (letters: readonly string[]) => [...letters].sort().join('');

/** Why this cannot be a word to scramble, or null if it can. */
export function wordProblem(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'a word must be a string';
  const word = tidy(raw);
  if (!word) return 'a word must not be empty';
  if (!/^\p{L}+$/u.test(word)) return `"${raw}" must hold letters only (no spaces, digits or punctuation)`;
  if (new Set(lettersOf(word)).size < 2) return `"${raw}" needs at least two different letters, or it cannot be shuffled`;
  return null;
}

/** The word as the game uses it: trimmed and upper-case. Throws for anything that cannot be scrambled. */
export function normaliseWord(raw: string): string {
  const problem = wordProblem(raw);
  if (problem) throw new Error(`playcn WordScramble: ${problem}`);
  return tidy(raw);
}

export function createScrambleRound(options: ScrambleRoundOptions = {}): ScrambleRound {
  const source = options.words ?? DEFAULT_WORDS;
  if (!Array.isArray(source)) throw new Error('playcn WordScramble: words must be a list of words');
  const list = [...new Set(source.map(normaliseWord))];
  if (!list.length) throw new Error('playcn WordScramble: words needs at least 1 word');
  const rng = seeded(finite(options.seed) ?? Math.floor(Math.random() * 2 ** 32));
  const word = list[Math.floor(rng() * list.length)];
  const letters = lettersOf(word);
  const same = signature(letters);
  const accepted = list.filter((w) => w !== word && signature(lettersOf(w)) === same);
  // The tiles should not already spell the word or a word that counts. Shuffle again a few times if they do.
  const spelled = new Set([word, ...accepted]);
  let tiles = shuffle(rng, letters);
  for (let tries = 0; tries < 20 && spelled.has(tiles.join('')); tries++) tiles = shuffle(rng, letters);
  // Out of tries (or every order spells something, as with ON and NO): at least never the word itself.
  if (tiles.join('') === word) {
    const other = tiles.findIndex((l) => l !== tiles[0]);
    [tiles[0], tiles[other]] = [tiles[other], tiles[0]];
  }
  return { word, tiles, accepted };
}

/** Why a round cannot be played, or null if it can. Letter case and surrounding spaces do not matter. */
export function roundProblem(round: ScrambleRound): string | null {
  if (!round || typeof round !== 'object') return 'a round must be an object';
  const bad = wordProblem(round.word);
  if (bad) return bad;
  const word = tidy(round.word);
  const same = signature(lettersOf(word));
  if (!Array.isArray(round.tiles)) return 'tiles must be a list of letters';
  if (round.tiles.some((l) => typeof l !== 'string' || lettersOf(tidy(l)).length !== 1)) return 'each tile must be one letter';
  const tiles = round.tiles.map(tidy);
  if (signature(tiles) !== same) return `tiles must be the letters of ${word}, each used once`;
  if (tiles.join('') === word) return 'tiles must not already spell the word';
  if (round.accepted === undefined) return null;
  if (!Array.isArray(round.accepted)) return 'accepted must be a list of words';
  for (const other of round.accepted) {
    const problem = wordProblem(other);
    if (problem) return `accepted: ${problem}`;
    if (signature(lettersOf(tidy(other))) !== same) return `accepted: "${other}" must use exactly the letters of ${word}`;
  }
  return null;
}

/** Checks a hand-written round and returns it normalised: upper-case, `accepted` without repeats or the word itself. */
export function assertRound(round: ScrambleRound): ScrambleRound {
  const problem = roundProblem(round);
  if (problem) throw new Error(`playcn WordScramble: invalid round: ${problem}`);
  const word = tidy(round.word);
  return { word, tiles: round.tiles.map(tidy), accepted: [...new Set((round.accepted ?? []).map(tidy))].filter((w) => w !== word) };
}

/** `attempt` is what the player spelled, or null if time ran out. Right when it is the word or one of `accepted`. */
export function scoreScramble(round: ScrambleRound, attempt: string | null, ms: number): ScrambleResult {
  const given = attempt === null ? null : tidy(attempt);
  const correct = given !== null && (given === round.word || round.accepted.includes(given));
  return { correct, given, answer: round.word, ms: Math.max(0, Math.round(ms)), timedOut: given === null };
}

/** One line on what happened, for after the answer. */
export function explain(round: ScrambleRound, result: ScrambleResult): string {
  const { word } = round;
  const others = round.accepted.filter((w) => w !== result.given);
  const also = others.length ? ` ${others.join(' and ')} would count too.` : '';
  if (result.correct) return result.given === word ? `${word} is the word.${also}` : `${result.given} counts: it uses the same letters as ${word}.`;
  if (result.given === null) return `The word was ${word}.${also}`;
  return `The word was ${word}, not ${result.given}.${also}`;
}
