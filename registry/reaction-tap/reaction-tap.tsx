// playcn · reaction tap. One large pad says "Wait…", turns into the signal after a random wait, and the player
// taps as fast as they can. The round reports the time from the signal to the finger going down; a tap before
// the signal is a jump start and ends the round. With a time limit, no tap soon enough after the signal is a miss.
//
// Copy this file, reaction-tap.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { assertRound, createReactionRound, explain, rate, scoreReaction, type ReactionResult, type ReactionRound, type ReactionRoundOptions } from './reaction-tap.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface ReactionTapProps extends ReactionRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: ReactionRound;
  /** Called once per round: on the first tap (early or not), or when the time limit runs out. */
  onResult?: (result: ReactionResult) => void;
  /** Milliseconds to tap after the signal before it counts as a miss. Default: no limit. */
  timeLimitMs?: number;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system, for apps with a fixed look. */
  scheme?: PlaycnScheme;
  /** A buzz for the result. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;
const PAD_HEIGHT = 240;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// One clock for the signal and the tap. This is JavaScript-thread timing: the signal's time is taken when its
// state is set, not when the frame reaches the screen, and the tap's time when the press event reaches JS, not
// when the finger touched the glass. Expect the reported time to be off by a frame or two and by whatever the JS
// thread was busy with. Good for a game, not a measuring instrument.
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function Mark({ kind, size, color }: { kind: 'tick' | 'cross'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={kind === 'tick' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** A pressable that sinks under the finger and springs back. */
function Squish({ style, to = 0.97, children, onPressIn, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; to?: number; children?: ReactNode }) {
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

/** The shape in the pad: a small hollow ring while waiting, a large solid disc for the signal. Not colour alone. */
function Cue({ signal, theme }: { signal: boolean; theme: PlaycnTheme }) {
  const pop = useSharedValue(1);
  useEffect(() => {
    if (signal) pop.set(withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, SPRING)));
  }, [signal, pop]);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const size = signal ? 88 : 36;
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: signal ? 0 : 4, borderColor: theme.muted, backgroundColor: signal ? theme.onRight : 'transparent' }, look]} />;
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: ReactionRound | undefined, options: ReactionRoundOptions): ReactionRound | null {
  const { seed, minWaitMs, maxWaitMs } = options;
  // Keyed on content, so an inline round={{ … }} does not restart the wait on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as ReactionRound);
    return seed !== undefined ? createReactionRound({ seed, minWaitMs, maxWaitMs }) : null;
  }, [givenKey, seed, minWaitMs, maxWaitMs]);
  const [random, setRandom] = useState<ReactionRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createReactionRound({ minWaitMs, maxWaitMs }));
  }, [fixed, minWaitMs, maxWaitMs]);
  return fixed ?? random;
}

export function ReactionTap({ round: given, seed, minWaitMs, maxWaitMs, onResult, timeLimitMs, theme: overrides, scheme, haptics = true, style }: ReactionTapProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const round = useRound(given, { seed, minWaitMs, maxWaitMs });

  // What has happened in a round: nothing yet (waiting), the signal is showing (result null), or it is over.
  // It belongs to its round, so the first render of a new round never draws the last one's.
  const [phase, setPhase] = useState<{ round: ReactionRound; result: ReactionResult | null } | null>(null);
  const live = phase && phase.round === round ? phase : null;
  const result = live ? live.result : null;
  const stage: 'wait' | 'signal' | 'done' = !live ? 'wait' : result ? 'done' : 'signal';

  // The truth for timing lives in refs, written only in effects, timers and press handlers: when the round
  // started, when the signal was set, and a lock so a round ends exactly once.
  const startAt = useRef(0);
  const signalAt = useRef<number | null>(null);
  const lock = useRef(false);
  // The round those refs belong to. Effects can run again for the same round (StrictMode, Fast Refresh, a hidden
  // screen shown again); only a new round may unlock and restart the wait.
  const owner = useRef<ReactionRound | null>(null);
  // The latest callback and settings, read when the round ends rather than when it started.
  const latest = useRef({ onResult, haptics, timeLimitMs });
  useEffect(() => {
    latest.current = { onResult, haptics, timeLimitMs };
  });

  // The wait. A new round starts the clock; the same round run again only waits out what is left.
  useEffect(() => {
    if (!round) return;
    if (owner.current !== round) {
      owner.current = round;
      lock.current = false;
      signalAt.current = null;
      startAt.current = now();
    }
    if (lock.current || signalAt.current !== null) return;
    const left = Math.max(0, round.waitMs - (now() - startAt.current));
    const id = setTimeout(() => {
      // A jump start has already ended the round: the signal never shows.
      if (lock.current) return;
      signalAt.current = now();
      setPhase({ round, result: null });
      // Android and web hear the heading, a live region. A screen reader speaks the signal late, and by a different
      // amount each time, so reaction times with one on are not comparable with sighted play.
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Tap now');
    }, left);
    return () => clearTimeout(id);
  }, [round]);

  /** The one way a round ends: the finger going down (at `tapAt` on the clock), or the limit running out (null). */
  const finish = (tapAt: number | null) => {
    if (!round || lock.current) return;
    lock.current = true;
    const signal = signalAt.current;
    // The logic counts from the round's start with the signal at waitMs. A tap after the signal is placed by its
    // real distance from the moment the signal was set; a tap with no signal on screen is always before it, even
    // if a busy JS thread let the timer run late.
    const tapped = tapAt === null ? null : signal === null ? Math.max(0, Math.min(tapAt - startAt.current, round.waitMs - 1)) : round.waitMs + (tapAt - signal);
    const res = scoreReaction(round, tapped, latest.current.timeLimitMs);
    setPhase({ round, result: res });
    if (latest.current.haptics && Platform.OS !== 'web') Haptics.notificationAsync(res.correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.ms !== null ? `${res.ms} milliseconds, ${rate(res.ms)}` : res.early ? 'Too soon' : 'Too slow');
    latest.current.onResult?.(res);
  };

  // The time limit counts from the signal. Changing it mid-round moves the deadline; it never restarts it. A tap
  // that lands after the deadline but before this timer is scored as a timeout by the logic.
  useEffect(() => {
    if (!round || stage !== 'signal' || signalAt.current === null || !timeLimitMs || !(timeLimitMs > 0)) return;
    const id = setTimeout(() => finish(null), Math.max(0, signalAt.current + timeLimitMs - now()));
    return () => clearTimeout(id);
  }, [round, stage, timeLimitMs, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: PAD_HEIGHT + 90 }, style]} />;

  const done = stage === 'done';
  const failed = done && !result?.correct;
  const title = stage === 'wait' ? 'Wait for the signal' : stage === 'signal' ? 'Now!' : result?.ms != null ? cap(rate(result.ms)) : result?.early ? 'Too soon' : 'Too slow';
  const label = stage === 'wait' ? 'Wait for the signal, then tap' : stage === 'signal' ? 'Tap now' : result?.ms != null ? `${result.ms} milliseconds, ${rate(result.ms)}` : result?.early ? 'Too soon. You tapped before the signal.' : 'Too slow. No tap in time.';
  const fill = stage === 'signal' ? t.right : failed ? t.wrongSoft : t.surface;
  const edge = stage === 'signal' ? t.text : failed ? t.wrong : t.border;
  const ring = stage === 'signal' ? 4 : failed ? 2.5 : 0;
  const ink = stage === 'signal' ? t.onRight : t.text;
  const word = { color: ink, fontSize: 40, lineHeight: 48, fontWeight: '900' as const, textAlign: 'center' as const };
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={heading}>
        {title}
      </Text>

      {/* The time stops when the finger goes down (onPressIn), not when it lifts. onPress is there for activations
          that send no press-in, such as a screen reader's double tap; after a normal touch the round is already over. */}
      <Squish
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: done }}
        disabled={done}
        onPressIn={() => finish(now())}
        onPress={() => finish(now())}
        style={{ height: PAD_HEIGHT, borderRadius: 28, backgroundColor: fill, borderWidth: ring, borderColor: edge, borderBottomWidth: Math.max(ring, 6), borderBottomColor: edge, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 16 }}
      >
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ alignItems: 'center', gap: 8 }}>
            <Mark kind={result?.correct ? 'tick' : 'cross'} size={40} color={result?.correct ? t.right : t.wrong} />
            <Text style={[word, { fontVariant: ['tabular-nums'] }]}>{result?.ms != null ? `${result.ms} ms` : result?.early ? 'Jump start' : 'No tap'}</Text>
          </Animated.View>
        ) : (
          <>
            <Cue signal={stage === 'signal'} theme={t} />
            <Text style={word}>{stage === 'signal' ? 'Tap!' : 'Wait…'}</Text>
          </>
        )}
      </Squish>

      <View style={{ minHeight: 22, justifyContent: 'center' }}>
        {result ? (
          <Animated.View entering={FadeIn.duration(160)}>
            <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{explain(result)}</Text>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
