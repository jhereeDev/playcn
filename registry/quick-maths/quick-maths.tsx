// playcn · quick maths. One sum, shown large, and a few answers to choose from; the wrong ones are the slips
// people really make. One answer per round; the round reports whether it was right and how fast. With a time
// limit, a fuse burns down and running out counts as a miss.
//
// Copy this file, quick-maths.logic.ts, answer-clock.tsx and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { assertRound, createMathsRound, explain, numberSpoken, numberText, scoreMaths, sumSpoken, sumText, type MathsResult, type MathsRound, type MathsRoundOptions } from './quick-maths.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface QuickMathsProps extends MathsRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: MathsRound;
  /** Called once per round: on the first choice, or when time runs out. */
  onAnswer?: (result: MathsResult) => void;
  /** Milliseconds to answer before it counts as a miss. Default: no limit. */
  timeLimitMs?: number;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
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

function Choice({ value, tone, disabled, theme, onPressIn, onPress }: { value: number; tone: Tone; disabled: boolean; theme: PlaycnTheme; onPressIn: () => void; onPress: () => void }) {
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
  const said = numberSpoken(value);
  return (
    <Animated.View style={[{ width: '48%', opacity: tone === 'faded' ? 0.45 : 1 }, move]}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={tone === 'right' ? `${said}, right answer` : tone === 'wrong' ? `${said}, wrong` : said}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{ minHeight: 58, borderRadius: 16, backgroundColor: fill, borderWidth: tone === 'wrong' ? 2.5 : 0, borderColor: edge, borderBottomWidth: tone === 'wrong' ? 2.5 : 5, borderBottomColor: edge, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 }}
      >
        <Text style={{ color: ink, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{numberText(value)}</Text>
        {tone === 'right' ? <Mark kind="tick" size={20} color={t.onRight} /> : tone === 'wrong' ? <Mark kind="cross" size={20} color={t.wrong} /> : null}
      </Squish>
    </Animated.View>
  );
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: MathsRound | undefined, options: MathsRoundOptions): MathsRound | null {
  // Keyed on content, so inline literals (round={{ … }}, ops={[…]}) do not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const optionKey = JSON.stringify({ ops: options.ops, max: options.max, choices: options.choices });
  const seed = options.seed;
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as MathsRound);
    return seed !== undefined ? createMathsRound({ ...(JSON.parse(optionKey) as MathsRoundOptions), seed }) : null;
  }, [givenKey, optionKey, seed]);
  const [random, setRandom] = useState<MathsRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createMathsRound(JSON.parse(optionKey) as MathsRoundOptions));
  }, [fixed, optionKey]);
  return fixed ?? random;
}

export function QuickMaths({ round: given, seed, ops, max, choices, onAnswer, timeLimitMs, theme: overrides, scheme: forced, haptics = true, style }: QuickMathsProps) {
  const t = usePlaycnTheme(overrides, forced);
  const round = useRound(given, { seed, ops, max, choices });

  // A result belongs to its round, so the first render of a new round never draws the last one's.
  const [answered, setAnswered] = useState<{ round: MathsRound; result: MathsResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  const clock = useAnswerClock(round, timeLimitMs);
  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a round ends: a choice, or the deadline (null). A choice after the deadline is a timeout. */
  const finish = (picked: number | null) => {
    if (!round) return;
    const ended = clock.end(picked === null);
    if (!ended) return;
    const res = scoreMaths(round, ended.timedOut ? null : picked, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    const answer = numberSpoken(round.answer);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : res.timedOut ? `Time. It was ${answer}` : `Wrong. It was ${answer}`);
    onAnswer?.(res);
  };

  // The deadline passed with no answer. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: 300 }, style]} />;

  const done = result !== null;
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" style={heading}>
        What is the answer?
      </Text>

      {/* Screen readers hear the sum in words ("7 times 8"), not symbol by symbol. */}
      <Animated.View
        key={`${round.a}-${round.op}-${round.b}`}
        entering={FadeIn.duration(180)}
        accessible
        accessibilityRole="text"
        accessibilityLabel={sumSpoken(round)}
        style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderRadius: 24, paddingVertical: 30, borderBottomWidth: 5, borderBottomColor: t.border }}
      >
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: t.text, fontSize: 56, lineHeight: 64, fontWeight: '900', letterSpacing: 1, fontVariant: ['tabular-nums'], paddingHorizontal: 16 }}>
          {sumText(round)}
        </Text>
      </Animated.View>

      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {round.choices.map((value) => {
          const tone: Tone = !done ? 'plain' : value === round.answer ? 'right' : value === result?.picked ? 'wrong' : 'faded';
          return (
            <Choice
              key={value}
              value={value}
              tone={tone}
              disabled={done}
              theme={t}
              onPressIn={clock.press}
              onPress={() => {
                if (!done) feel('tap');
                finish(value);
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
            <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{explain(round)}</Text>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
