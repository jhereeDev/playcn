// playcn · odd one out. A row of shapes; exactly one differs from the rest by its shape, its ink or its fill. One
// tap answers the round, which then shows which it was and why, and reports how fast.
//
// Copy this file, odd-one-out.logic.ts, glyphs.ts, glyph.tsx, answer-clock.tsx and theme.ts into the same folder. Needs
// react-native-reanimated (with react-native-worklets), react-native-svg and expo-haptics.
// MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { GLYPH_INK_COLORS, GlyphShape, inkColorFor, missingInks, type InkColor } from './glyph';
import { glyphKey, glyphName } from './glyphs';
import { assertRound, createOddRound, explain, scoreOdd, type OddResult, type OddRound, type OddRoundOptions } from './odd-one-out.logic';
import { usePlaycnScheme, usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface OddOneOutProps extends OddRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: OddRound;
  /** Called once per round: on the first tap, or when time runs out. */
  onAnswer?: (result: OddResult) => void;
  /** Milliseconds to answer before it counts as a miss; shows a fuse. Default: no limit. */
  timeLimitMs?: number;
  /** Colour for each ink name. Required for any ink not in the defaults; a missing one throws. */
  inkColors?: Record<string, InkColor>;
  /** The question above the shapes. Default "Which one is the odd one out?". */
  prompt?: string;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. Picks both the surfaces and the inks. */
  scheme?: PlaycnScheme;
  /** A tick per tap and a buzz for right or wrong. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;

function Mark({ kind, size, color }: { kind: 'tick' | 'cross'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={kind === 'tick' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function Squish({ style, to = 0.95, children, onPressIn, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; to?: number; children?: ReactNode }) {
  const scale = useSharedValue(1);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      onPressIn={(e) => {
        scale.set(withTiming(to, { duration: 90 }));
        onPressIn?.(e);
      }}
      onPressOut={() => scale.set(withSpring(1, SPRING))}
      {...rest}
    >
      <Animated.View style={[style, look]}>{children}</Animated.View>
    </Pressable>
  );
}

type Tone = 'plain' | 'right' | 'wrong' | 'faded';

function Tile({ label, tone, width, disabled, theme, children, onPressIn, onPress }: { label: string; tone: Tone; width: `${number}%`; disabled: boolean; theme: PlaycnTheme; children: ReactNode; onPressIn: () => void; onPress: () => void }) {
  const t = theme;
  const x = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    if (tone === 'wrong') {
      const d = { duration: 55 };
      x.set(withSequence(withTiming(-8, d), withTiming(8, d), withTiming(-5, d), withTiming(5, d), withTiming(0, d)));
    }
    if (tone === 'right') s.set(withSequence(withTiming(1.06, { duration: 110 }), withSpring(1, SPRING)));
  }, [tone, x, s]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: s.get() }] }));
  const edge = tone === 'right' ? t.right : tone === 'wrong' ? t.wrong : t.border;
  return (
    <Animated.View style={[{ width, marginHorizontal: width === '48%' ? '1%' : '0.875%', opacity: tone === 'faded' ? 0.4 : 1 }, move]}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={tone === 'right' ? `${label}, the odd one out` : tone === 'wrong' ? `${label}, your answer, wrong` : label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{
          aspectRatio: 1.15,
          borderRadius: 20,
          backgroundColor: tone === 'wrong' ? t.wrongSoft : t.surface,
          borderWidth: tone === 'plain' || tone === 'faded' ? 0 : 3,
          borderColor: edge,
          borderBottomWidth: tone === 'plain' || tone === 'faded' ? 5 : 3,
          borderBottomColor: edge,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
        {tone === 'right' || tone === 'wrong' ? (
          <View style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: tone === 'right' ? t.right : t.wrong, alignItems: 'center', justifyContent: 'center' }}>
            <Mark kind={tone === 'right' ? 'tick' : 'cross'} size={18} color={tone === 'right' ? t.onRight : '#FFFFFF'} />
          </View>
        ) : null}
      </Squish>
    </Animated.View>
  );
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: OddRound | undefined, options: OddRoundOptions): OddRound | null {
  const { seed, count, traits, shapes, inks } = options;
  // Keyed on content, so inline literals (round={{ … }}, inks={[…]}) do not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const optionKey = JSON.stringify({ count, traits, shapes, inks });
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as OddRound);
    return seed !== undefined ? createOddRound({ ...(JSON.parse(optionKey) as OddRoundOptions), seed }) : null;
  }, [givenKey, optionKey, seed]);
  const [random, setRandom] = useState<OddRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createOddRound(JSON.parse(optionKey) as OddRoundOptions));
  }, [fixed, optionKey]);
  return fixed ?? random;
}

export function OddOneOut({ round: given, seed, count, traits, shapes, inks, onAnswer, timeLimitMs, inkColors, prompt = 'Which one is the odd one out?', theme: overrides, scheme: forced, haptics = true, style }: OddOneOutProps) {
  const t = usePlaycnTheme(overrides, forced);
  const scheme = usePlaycnScheme(forced);
  const round = useRound(given, { seed, count, traits, shapes, inks });
  const colors = useMemo(() => ({ ...GLYPH_INK_COLORS, ...inkColors }), [inkColors]);
  const missing = missingInks([...(inks ?? []), ...(round ? round.items.map((g) => g.ink) : [])], colors);
  if (missing.length) throw new Error(`playcn OddOneOut: no colour for ${missing.map((m) => `"${m}"`).join(', ')}. Pass inkColors={{ ${missing[0]}: '#hex' }}.`);

  // A result belongs to its round, so the first render of a new round never draws the last one's.
  const [answered, setAnswered] = useState<{ round: OddRound; result: OddResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  const clock = useAnswerClock(round, timeLimitMs);
  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a round ends: a tap, or the deadline (picked null). */
  const finish = (picked: number | null) => {
    if (!round) return;
    const ended = clock.end(picked === null);
    if (!ended) return;
    const res = scoreOdd(round, ended.timedOut ? null : picked, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : `${res.timedOut ? 'Time' : 'Wrong'}. It was the ${glyphName(round.items[round.answer])}`);
    onAnswer?.(res);
  };

  // The deadline passed with no answer. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: 280 }, style]} />;

  const n = round.items.length;
  const cols = n === 4 ? 2 : 3;
  // Percentage widths and margins: rows stay centred, so five shapes sit three over two.
  const width: `${number}%` = cols === 2 ? '48%' : '31.5%';
  const done = result !== null;
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  const choose = (i: number) => {
    if (!done) feel('tap');
    finish(i);
  };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" style={heading}>
        {prompt}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12 }}>
        {round.items.map((g, i) => {
          const tone: Tone = !done ? 'plain' : i === round.answer ? 'right' : i === result?.picked ? 'wrong' : 'faded';
          return (
            <Tile
              key={`${glyphKey(g)}-${i}`}
              label={glyphName(g)}
              tone={tone}
              width={width}
              disabled={done}
              theme={t}
              onPressIn={clock.press}
              onPress={() => choose(i)}
            >
              <GlyphShape glyph={g} size={cols === 2 ? 64 : 52} color={inkColorFor(colors, g.ink, scheme) ?? t.text} />
            </Tile>
          );
        })}
      </View>
      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}
      <View style={{ minHeight: 44, justifyContent: 'center' }}>
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ gap: 2 }}>
            <Text accessibilityLiveRegion="polite" style={heading}>
              {result?.correct ? `Right · ${((result?.ms ?? 0) / 1000).toFixed(2)}s` : result?.timedOut ? "Time's up" : 'Not quite'}
            </Text>
            <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{explain(round)}</Text>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
