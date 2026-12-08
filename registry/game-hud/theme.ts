// playcn · theme. Every playcn component reads its colours from here, so one object restyles them all.
// Light and dark follow the system unless you pass a theme. Right and wrong never rely on colour alone:
// each also gets a tick, a cross, or a border.

import { useEffect, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

export interface PlaycnTheme {
  /** Raised surfaces: a cell at rest. */
  surface: string;
  /** The lower edge of a raised surface, and grid lines. */
  border: string;
  /** Main text. */
  text: string;
  /** Secondary text. */
  muted: string;
  /** The thing to look at: a lit cell, progress. */
  accent: string;
  /** The lower edge of an accent fill. */
  accentEdge: string;
  /** A soft wash of the accent: a missed cell. */
  accentSoft: string;
  /** Right. */
  right: string;
  /** Wrong. */
  wrong: string;
  /** A soft wash of wrong. */
  wrongSoft: string;
  /** Icons drawn on a `right` fill. */
  onRight: string;
}

export const lightTheme: PlaycnTheme = {
  surface: '#FFFFFF',
  border: '#DCDDD5',
  text: '#17181A',
  muted: '#5A5F66',
  accent: '#FFC72C',
  accentEdge: '#D99E00',
  accentSoft: '#FFF1BF',
  right: '#1F8A4C',
  wrong: '#C7321F',
  wrongSoft: '#FCE4DF',
  onRight: '#FFFFFF',
};

export const darkTheme: PlaycnTheme = {
  surface: '#212724',
  border: '#343B37',
  text: '#F2F3EE',
  muted: '#9BA6A0',
  accent: '#FFC72C',
  accentEdge: '#B88500',
  accentSoft: '#4A3D12',
  right: '#3DBE72',
  wrong: '#FF6B57',
  wrongSoft: '#4A231D',
  onRight: '#0F1311',
};

export type PlaycnScheme = 'light' | 'dark';

/**
 * 'light' or 'dark', following the system unless `force` is given. On web the first render is always 'light' and
 * the system scheme applies right after mount: a statically rendered page cannot know the visitor's scheme, and
 * React does not patch mismatched styles during hydration, so guessing would leave the wrong colours on screen.
 */
export function usePlaycnScheme(force?: PlaycnScheme): PlaycnScheme {
  const system = useColorScheme();
  const [mounted, setMounted] = useState(Platform.OS !== 'web');
  useEffect(() => setMounted(true), []);
  if (force) return force;
  return mounted && system === 'dark' ? 'dark' : 'light';
}

/**
 * The light or dark theme, with any colours you pass laid over it. `force` pins the scheme: an app that is always
 * light should pass 'light', so every colour a component picks (inks included) matches its surfaces.
 */
export function usePlaycnTheme(overrides?: Partial<PlaycnTheme>, force?: PlaycnScheme): PlaycnTheme {
  const base = usePlaycnScheme(force) === 'dark' ? darkTheme : lightTheme;
  return overrides ? { ...base, ...overrides } : base;
}
