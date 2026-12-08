// playcn · glyphs. The shapes some playcn games are made of, as plain data: a shape, an ink and a fill. Pure: no
// React. Shared by odd one out and what comes next; every copy of this file is identical.

export const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon', 'cross'] as const;
export const GLYPH_INKS = ['red', 'blue', 'green', 'purple', 'orange'] as const;
export const FILLS = ['solid', 'outline'] as const;

export type Shape = (typeof SHAPES)[number];
export type Fill = (typeof FILLS)[number];

export interface Glyph {
  shape: Shape;
  /** An ink name. The defaults have colours; any other name needs one passed in `inkColors`. */
  ink: string;
  fill: Fill;
}

export type Trait = 'shape' | 'ink' | 'fill';
export const TRAITS: readonly Trait[] = ['shape', 'ink', 'fill'];

export function isGlyph(value: unknown): value is Glyph {
  if (!value || typeof value !== 'object') return false;
  const g = value as Glyph;
  return SHAPES.includes(g.shape) && typeof g.ink === 'string' && g.ink.length > 0 && FILLS.includes(g.fill);
}

/** One string per distinct glyph, for keys and comparisons. */
export const glyphKey = (g: Glyph): string => `${g.shape}.${g.ink}.${g.fill}`;
export const sameGlyph = (a: Glyph, b: Glyph): boolean => glyphKey(a) === glyphKey(b);

/** How a glyph is said aloud: "solid blue star", "outlined red circle". */
export const glyphName = (g: Glyph): string => `${g.fill === 'solid' ? 'solid' : 'outlined'} ${g.ink} ${g.shape}`;

/** "stars", "crosses". */
export const plural = (shape: Shape): string => (shape.endsWith('s') ? `${shape}es` : `${shape}s`);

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

/** The seeded generator for a round: `seed` when it is a finite number, otherwise a random one. */
export const rngFor = (seed: number | undefined) => seeded(typeof seed === 'number' && Number.isFinite(seed) ? seed : Math.floor(Math.random() * 2 ** 32));

export function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const pick = <T>(rng: () => number, items: readonly T[]): T => items[Math.floor(rng() * items.length)];
export const int = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
