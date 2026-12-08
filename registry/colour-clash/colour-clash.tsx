// playcn · colour clash. A colour's name is printed in another colour's ink, and the player names the ink (or
// the word) before the reading habit wins. One answer per round; the round reports whether it was right and how
// fast. With a time limit, a fuse burns down and running out counts as a miss.
//
// Copy this file, colour-clash.logic.ts, answer-clock.tsx and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { assertRound, createClashRound, explain, scoreClash, type ClashResult, type ClashRound, type ClashRoundOptions } from './colour-clash.logic';
import { usePlaycnScheme, usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

/** An ink's colour: one value, or one per scheme so it reads on both light and dark surfaces. */
export type InkColor = string | { light: string; dark: string };

// Each light ink is at least 3:1 on the white surface, each dark ink at least 5:1 on the dark one (WCAG large text).
export const DEFAULT_INK_COLORS: Record<string, InkColor> = {
  red: { light: '#E5432F', dark: '#FF6B57' },
  blue: { light: '#2F6FE4', dark: '#6F9BFF' },
  green: { light: '#1F9D55', dark: '#3DBE72' },
  purple: { light: '#8B4FD9', dark: '#B48CFF' },
  orange: { light: '#C96A00', dark: '#FFA54A' },
};

export interface ColourClashProps extends ClashRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: ClashRound;
  /** Called once per round: on the first choice, or when time runs out. */
  onAnswer?: (result: ClashResult) => void;
  /** Milliseconds to answer before it counts as a miss. Default: no limit. */
  timeLimitMs?: number;
  /** Colour for each ink name. Required for any ink not in the defaults; a missing one throws. */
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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

function Choice({ label, tone, disabled, theme, onPressIn, onPress }: { label: string; tone: Tone; disabled: boolean; theme: PlaycnTheme; onPressIn: () => void; onPress: () => void }) {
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
  const fill = tone === 'right' ? t.right : tone === 'wrong' ? t.wrongSoft : t.surface;
  const edge = tone === 'right' ? t.right : tone === 'wrong' ? t.wrong : t.border;
  const ink = tone === 'right' ? t.onRight : t.text;
  return (
    <Animated.View style={[{ width: '48%', opacity: tone === 'faded' ? 0.45 : 1 }, move]}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={tone === 'right' ? `${label}, right answer` : tone === 'wrong' ? `${label}, wrong` : label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{ minHeight: 58, borderRadius: 16, backgroundColor: fill, borderWidth: tone === 'wrong' ? 2.5 : 0, borderColor: edge, borderBottomWidth: tone === 'wrong' ? 2.5 : 5, borderBottomColor: edge, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 }}
      >
        <Text style={{ color: ink, fontSize: 18, fontWeight: '800' }}>{cap(label)}</Text>
        {tone === 'right' ? <Mark kind="tick" size={20} color={t.onRight} /> : tone === 'wrong' ? <Mark kind="cross" size={20} color={t.wrong} /> : null}
      </Squish>
    </Animated.View>
  );
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: ClashRound | undefined, options: ClashRoundOptions): ClashRound | null {
  // Keyed on content, so inline literals (round={{ … }}, inks={[…]}) do not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const optionKey = JSON.stringify({ inks: options.inks, ask: options.ask, choices: options.choices, matchChance: options.matchChance });
  const seed = options.seed;
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as ClashRound);
    return seed !== undefined ? createClashRound({ ...(JSON.parse(optionKey) as ClashRoundOptions), seed }) : null;
  }, [givenKey, optionKey, seed]);
  const [random, setRandom] = useState<ClashRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createClashRound(JSON.parse(optionKey) as ClashRoundOptions));
  }, [fixed, optionKey]);
  return fixed ?? random;
}

/** Ink names with no colour. Every ink a round can show needs one, or two inks could look alike and the round be unsolvable. */
function missingInks(names: readonly string[], colors: Record<string, InkColor>): string[] {
  return [...new Set(names)].filter((n) => colors[n] === undefined);
}

export function ColourClash({ round: given, seed, inks, ask, choices, matchChance, onAnswer, timeLimitMs, inkColors, theme: overrides, scheme: forced, haptics = true, style }: ColourClashProps) {
  const t = usePlaycnTheme(overrides, forced);
  const scheme = usePlaycnScheme(forced);
  const round = useRound(given, { seed, inks, ask, choices, matchChance });
  const colors = useMemo(() => ({ ...DEFAULT_INK_COLORS, ...inkColors }), [inkColors]);
  const missing = missingInks([...(inks ?? []), ...(round ? [round.word, round.ink, ...round.options] : [])], colors);
  if (missing.length) throw new Error(`playcn ColourClash: no colour for ${missing.map((m) => `"${m}"`).join(', ')}. Pass inkColors={{ ${missing[0]}: '#hex' }}.`);

  // A result belongs to its round, so the first render of a new round never draws the last one's.
  const [answered, setAnswered] = useState<{ round: ClashRound; result: ClashResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  const clock = useAnswerClock(round, timeLimitMs);
  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a round ends: a choice, or the deadline (null). A choice after the deadline is a timeout. */
  const finish = (picked: string | null) => {
    if (!round) return;
    const ended = clock.end(picked === null);
    if (!ended) return;
    const res = scoreClash(round, ended.timedOut ? null : picked, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : res.timedOut ? `Time. It was ${round.answer}` : `Wrong. It was ${round.answer}`);
    onAnswer?.(res);
  };

  // The deadline passed with no answer. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: 300 }, style]} />;

  const raw = colors[round.ink];
  const inkColor = typeof raw === 'string' ? raw : raw[scheme];
  const done = result !== null;
  const why = done ? explain(round) : '';
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" style={heading}>
        {round.ask === 'ink' ? 'What colour is the ink?' : 'What does the word say?'}
      </Text>

      {/* Screen readers hear the word and the ink: an adapted version of the game, since the visual clash cannot be
          spoken. Reaction times from it are not comparable with sighted play. */}
      <Animated.View
        key={`${round.word}-${round.ink}-${round.ask}`}
        entering={FadeIn.duration(180)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`The word ${round.word}, printed in ${round.ink} ink`}
        style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderRadius: 24, paddingVertical: 30, borderBottomWidth: 5, borderBottomColor: t.border }}
      >
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: inkColor, fontSize: 56, lineHeight: 64, fontWeight: '900', letterSpacing: 2, paddingHorizontal: 16 }}>
          {round.word.toUpperCase()}
        </Text>
      </Animated.View>

      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {round.options.map((option) => {
          const tone: Tone = !done ? 'plain' : option === round.answer ? 'right' : option === result?.picked ? 'wrong' : 'faded';
          return (
            <Choice
              key={option}
              label={option}
              tone={tone}
              disabled={done}
              theme={t}
              onPressIn={clock.press}
              onPress={() => {
                if (!done) feel('tap');
                finish(option);
              }}
            />
          );
        })}
      </View>

      <View style={{ minHeight: 44, justifyContent: 'center' }}>
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ gap: 2 }}>
            <Text accessibilityLiveRegion="polite" style={heading}>
              {result?.correct ? `Right · ${((result?.ms ?? 0) / 1000).toFixed(2)}s` : result?.timedOut ? "Time's up" : 'Not quite'}
            </Text>
            {why ? <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{why}</Text> : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
