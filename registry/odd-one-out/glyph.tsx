// playcn · glyph. Draws one glyph (a shape, an ink and a fill) as SVG. Shared by odd one out and what comes next;
// every copy of this file is identical. Needs react-native-svg.

import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Glyph, Shape } from './glyphs';
import type { PlaycnScheme } from './theme';

/** An ink's colour: one value, or one per scheme so it reads on both light and dark surfaces. */
export type InkColor = string | { light: string; dark: string };

// Each light ink is at least 3:1 on the white surface, each dark ink at least 5:1 on the dark one.
export const GLYPH_INK_COLORS: Record<string, InkColor> = {
  red: { light: '#E5432F', dark: '#FF6B57' },
  blue: { light: '#2F6FE4', dark: '#6F9BFF' },
  green: { light: '#1F9D55', dark: '#3DBE72' },
  purple: { light: '#8B4FD9', dark: '#B48CFF' },
  orange: { light: '#C96A00', dark: '#FFA54A' },
};

const STAR = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 20 : 8.5;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(24 + r * Math.cos(a)).toFixed(1)} ${(25 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
})();

const PATHS: Record<Exclude<Shape, 'circle' | 'square'>, string> = {
  triangle: 'M24 6 L43 40 H5 Z',
  diamond: 'M24 4 L43 24 L24 44 L5 24 Z',
  star: STAR,
  hexagon: 'M24 4 L41 14 V34 L24 44 L7 34 V14 Z',
  cross: 'M18 6 H30 V18 H42 V30 H30 V42 H18 V30 H6 V18 H18 Z',
};

/** The colour for an ink in this scheme, or undefined when the ink has none. */
export function inkColorFor(colors: Record<string, InkColor>, ink: string, scheme: PlaycnScheme): string | undefined {
  const c = colors[ink];
  return c === undefined ? undefined : typeof c === 'string' ? c : c[scheme];
}

/** Ink names with no colour. Two inks without colours would look alike and could make a round unsolvable. */
export function missingInks(names: readonly string[], colors: Record<string, InkColor>): string[] {
  return [...new Set(names)].filter((n) => colors[n] === undefined);
}

/** One glyph. `color` is the ink's resolved colour; outlines get a thicker stroke so they read as outlines. */
export function GlyphShape({ glyph, size, color }: { glyph: Glyph; size: number; color: string }) {
  const look = { fill: glyph.fill === 'solid' ? color : 'none', stroke: color, strokeWidth: glyph.fill === 'solid' ? 3 : 5, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {glyph.shape === 'circle' ? (
        <Circle cx={24} cy={24} r={17} {...look} />
      ) : glyph.shape === 'square' ? (
        <Rect x={8} y={8} width={32} height={32} rx={5} {...look} />
      ) : (
        <Path d={PATHS[glyph.shape]} {...look} />
      )}
    </Svg>
  );
}
