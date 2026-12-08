// playcn · what comes next. A row of numbers or shapes with the last one missing; the player picks what fills
// the gap. The gap takes the answer once the round is over, and the rule is said in one line.
//
// Copy this file, what-comes-next.logic.ts, glyphs.ts, glyph.tsx, answer-clock.tsx and theme.ts into the same folder. Needs
// react-native-reanimated (with react-native-worklets), react-native-svg and expo-haptics.
// MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { GLYPH_INK_COLORS, GlyphShape, inkColorFor, missingInks, type InkColor } from './glyph';
import { glyphKey, glyphName, type Glyph } from './glyphs';
import { usePlaycnScheme, usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';
import { assertRound, createSequenceRound, scoreSequence, type SequenceResult, type SequenceRound, type SequenceRoundOptions } from './what-comes-next.logic';

export interface WhatComesNextProps extends SequenceRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: SequenceRound;
  /** Called once per round: on the first tap, or when time runs out. */
  onAnswer?: (result: SequenceResult) => void;
  /** Milliseconds to answer before it counts as a miss; shows a fuse. Default: no limit. */
  timeLimitMs?: number;
  /** Colour for each ink name in shape rounds. Required for any ink not in the defaults; a missing one throws. */
  inkColors?: Record<string, InkColor>;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. Picks both the surfaces and the inks. */
  scheme?: PlaycnScheme;
  /** A tick per tap and a buzz for right or wrong. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;
type Item = number | Glyph;
const said = (x: Item) => (typeof x === 'number' ? String(x) : glyphName(x));
const keyOf = (x: Item) => (typeof x === 'number' ? `n${x}` : glyphKey(x));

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

/** A number or a shape, sized to its cell. */
function Thing({ item, size, color, theme }: { item: Item; size: number; color: (ink: string) => string; theme: PlaycnTheme }) {
  if (typeof item !== 'number') return <GlyphShape glyph={item} size={size} color={color(item.ink)} />;
  const text = String(item);
  return (
    <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: theme.text, fontSize: text.length > 3 ? size * 0.42 : size * 0.55, fontWeight: '800', fontVariant: ['tabular-nums'], paddingHorizontal: 2 }}>
      {text}
    </Text>
  );
}

/** The gap: it pulses while waiting and takes the answer once the round is over. */
function Gap({ answer, right, height, theme, children }: { answer: boolean; right: boolean; height: number; theme: PlaycnTheme; children?: ReactNode }) {
  const t = theme;
  const beat = useSharedValue(0);
  useEffect(() => {
    beat.set(answer ? withTiming(0, { duration: 120 }) : withRepeat(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [answer, beat]);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: 1 + beat.get() * 0.06 }] }));
  return (
    <Animated.View
      style={[
        { flex: 1, height, borderRadius: 14, borderWidth: 2.5, borderStyle: answer ? 'solid' : 'dashed', borderColor: answer ? (right ? t.right : t.accentEdge) : t.accentEdge, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' },
        look,
      ]}
    >
      {answer ? (
        <Animated.View entering={ZoomIn.springify().damping(12)}>{children}</Animated.View>
      ) : (
        <Text style={{ color: t.text, fontSize: height * 0.46, fontWeight: '900' }}>?</Text>
      )}
    </Animated.View>
  );
}

type Tone = 'plain' | 'right' | 'wrong' | 'faded';

function Choice({ label, tone, disabled, theme, children, onPressIn, onPress }: { label: string; tone: Tone; disabled: boolean; theme: PlaycnTheme; children: ReactNode; onPressIn: () => void; onPress: () => void }) {
  const t = theme;
  const x = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    if (tone === 'wrong') {
      const d = { duration: 55 };
      x.set(withSequence(withTiming(-8, d), withTiming(8, d), withTiming(-5, d), withTiming(5, d), withTiming(0, d)));
    }
    if (tone === 'right') s.set(withSequence(withTiming(1.05, { duration: 110 }), withSpring(1, SPRING)));
  }, [tone, x, s]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: s.get() }] }));
  const edge = tone === 'right' ? t.right : tone === 'wrong' ? t.wrong : t.border;
  const marked = tone === 'right' || tone === 'wrong';
  return (
    <Animated.View style={[{ width: '48%', opacity: tone === 'faded' ? 0.45 : 1 }, move]}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={tone === 'right' ? `${label}, right answer` : tone === 'wrong' ? `${label}, your answer, wrong` : label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{ height: 84, borderRadius: 20, backgroundColor: tone === 'wrong' ? t.wrongSoft : t.surface, borderWidth: marked ? 3 : 0, borderColor: edge, borderBottomWidth: marked ? 3 : 5, borderBottomColor: edge, alignItems: 'center', justifyContent: 'center' }}
      >
        {children}
        {marked ? (
          <View style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: tone === 'right' ? t.right : t.wrong, alignItems: 'center', justifyContent: 'center' }}>
            <Mark kind={tone === 'right' ? 'tick' : 'cross'} size={16} color={tone === 'right' ? t.onRight : '#FFFFFF'} />
          </View>
        ) : null}
      </Squish>
    </Animated.View>
  );
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: SequenceRound | undefined, options: SequenceRoundOptions): SequenceRound | null {
  const { seed, kind, choices } = options;
  // Keyed on content, so an inline round={{ … }} does not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as SequenceRound);
    return seed !== undefined ? createSequenceRound({ seed, kind, choices }) : null;
  }, [givenKey, seed, kind, choices]);
  const [random, setRandom] = useState<SequenceRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createSequenceRound({ kind, choices }));
  }, [fixed, kind, choices]);
  return fixed ?? random;
}

export function WhatComesNext({ round: given, seed, kind, choices, onAnswer, timeLimitMs, inkColors, theme: overrides, scheme: forced, haptics = true, style }: WhatComesNextProps) {
  const t = usePlaycnTheme(overrides, forced);
  const scheme = usePlaycnScheme(forced);
  const round = useRound(given, { seed, kind, choices });
  const colors = useMemo(() => ({ ...GLYPH_INK_COLORS, ...inkColors }), [inkColors]);
  const inks = round?.kind === 'shapes' ? [...round.items, ...round.options].map((g) => g.ink) : [];
  const missing = missingInks(inks, colors);
  if (missing.length) throw new Error(`playcn WhatComesNext: no colour for ${missing.map((m) => `"${m}"`).join(', ')}. Pass inkColors={{ ${missing[0]}: '#hex' }}.`);

  // A result belongs to its round, so the first render of a new round never draws the last one's.
  const [answered, setAnswered] = useState<{ round: SequenceRound; result: SequenceResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  const clock = useAnswerClock(round, timeLimitMs);
  const feel = (k: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (k === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(k === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a round ends: a tap, or the deadline (picked null). */
  const finish = (picked: number | null) => {
    if (!round) return;
    const ended = clock.end(picked === null);
    if (!ended) return;
    const res = scoreSequence(round, ended.timedOut ? null : picked, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    const opts: Item[] = round.options;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : `${res.timedOut ? 'Time' : 'Wrong'}. It was ${said(opts[round.answer])}`);
    onAnswer?.(res);
  };

  // The deadline passed with no answer. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: 300 }, style]} />;

  const items: Item[] = round.items;
  const options: Item[] = round.options;
  const color = (ink: string) => inkColorFor(colors, ink, scheme) ?? t.text;
  const done = result !== null;
  const cell = items.length >= 7 ? 44 : 52;
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  const choose = (i: number) => {
    if (!done) feel('tap');
    finish(i);
  };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" style={heading}>
        {round.kind === 'numbers' ? 'What number comes next?' : 'What comes next?'}
      </Text>
      <View accessible accessibilityRole="image" accessibilityLabel={`${items.map(said).join(', ')}, then blank`} style={{ flexDirection: 'row', gap: items.length >= 6 ? 4 : 6 }}>
        {items.map((item, i) => (
          <View key={`${keyOf(item)}-${i}`} style={{ flex: 1, height: cell, borderRadius: 14, backgroundColor: t.surface, borderBottomWidth: 3, borderBottomColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
            <Thing item={item} size={Math.min(cell * 0.72, 40)} color={color} theme={t} />
          </View>
        ))}
        <Gap answer={done} right={result?.correct ?? false} height={cell} theme={t}>
          <Thing item={options[round.answer]} size={Math.min(cell * 0.72, 40)} color={color} theme={t} />
        </Gap>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {options.map((option, i) => (
          <Choice
            key={`${keyOf(option)}-${i}`}
            label={said(option)}
            tone={!done ? 'plain' : i === round.answer ? 'right' : i === result?.picked ? 'wrong' : 'faded'}
            disabled={done}
            theme={t}
            onPressIn={clock.press}
            onPress={() => choose(i)}
          >
            <Thing item={option} size={typeof option === 'number' ? 52 : 48} color={color} theme={t} />
          </Choice>
        ))}
      </View>
      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}
      <View style={{ minHeight: 44, justifyContent: 'center' }}>
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ gap: 2 }}>
            <Text accessibilityLiveRegion="polite" style={heading}>
              {result?.correct ? `Right · ${((result?.ms ?? 0) / 1000).toFixed(2)}s` : result?.timedOut ? "Time's up" : 'Not quite'}
            </Text>
            {round.why ? <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{round.why}</Text> : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
