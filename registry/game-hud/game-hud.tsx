// playcn · game HUD. The small parts every game screen needs around the game itself: lives, a score that pops, a
// streak badge, round dots, a timer bar that can pause, and a 3-2-1 countdown. Each part is its own export; use
// one or all of them. They hold no game state: you pass the numbers in.
//
// Copy this file, game-hud.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets) and react-native-svg. MIT licence, https://playcn.jhere.site

import { useEffect, useRef, useState } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { clampInt, countdownSteps, formatClock, livesLabel, roundsLabel } from './game-hud.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

/** Props every HUD part takes. */
export interface HudPartProps {
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
  scheme?: PlaycnScheme;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 12, stiffness: 240, mass: 0.6 } as const;
const INK_ON_ACCENT = '#17181A';
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const HEART = 'M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z';

/** A scale that pops whenever `value` changes, and rests at 1. */
function usePop(value: number | string) {
  const scale = useSharedValue(1);
  const seen = useRef(value);
  useEffect(() => {
    if (seen.current === value) return;
    seen.current = value;
    scale.set(withSequence(withTiming(1.18, { duration: 90 }), withSpring(1, SPRING)));
  }, [value, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
}

export interface LivesProps extends HudPartProps {
  /** Lives left. */
  lives: number;
  /** Lives at the start, 1 to 10. Default 3. */
  max?: number;
  /** Heart size in points. Default 24. */
  size?: number;
}

/** A row of hearts: filled for a life left, an outline for one lost, so it never relies on colour alone. */
export function Lives({ lives, max = 3, size = 24, theme: overrides, scheme, style }: LivesProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const m = clampInt(max, 1, 10, 3);
  const n = clampInt(lives, 0, m, m);
  const pop = usePop(n);
  return (
    <Animated.View accessible accessibilityRole="text" accessibilityLabel={livesLabel(n, m)} style={[{ flexDirection: 'row', gap: 4 }, style, pop]}>
      {Array.from({ length: m }, (_, i) => (
        <Svg key={i} width={size} height={size} viewBox="0 0 24 24">
          <Path d={HEART} fill={i < n ? t.wrong : 'none'} stroke={i < n ? t.wrong : t.muted} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      ))}
    </Animated.View>
  );
}

export interface ScoreProps extends HudPartProps {
  value: number;
  /** The word under the number. Default "Score". */
  label?: string;
}

/** A number over a small label. The number pops when it changes. */
export function Score({ value, label = 'Score', theme: overrides, scheme, style }: ScoreProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const pop = usePop(value);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`${label} ${value}`} style={[{ alignItems: 'center', minWidth: 56 }, style]}>
      <Animated.Text style={[{ color: t.text, fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] }, pop]}>{value}</Animated.Text>
      <Text style={{ color: t.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' }}>{label}</Text>
    </View>
  );
}

export interface StreakProps extends HudPartProps {
  /** Right answers in a row. */
  count: number;
  /** From this count on, the badge fills with the accent. Default 3. */
  hotAt?: number;
  /** The word before the number. Default "Streak". */
  label?: string;
}

/** A pill with the streak. From `hotAt` it fills with the accent and gains a bolt: a shape as well as a colour. */
export function Streak({ count, hotAt = 3, label = 'Streak', theme: overrides, scheme, style }: StreakProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const n = Math.max(0, clampInt(count, 0, 99999, 0));
  const hot = n >= Math.max(1, clampInt(hotAt, 1, 99999, 3));
  const pop = usePop(n);
  const ink = hot ? INK_ON_ACCENT : t.text;
  return (
    <Animated.View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label} ${n}`}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: hot ? t.accent : t.surface, borderWidth: 1.5, borderColor: hot ? t.accentEdge : t.border }, style, pop]}
    >
      {hot ? (
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d="M13.5 2 5 13.5h5.5L9.5 22 19 10h-5.8z" fill={ink} />
        </Svg>
      ) : null}
      <Text style={{ color: ink, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {label} {n}
      </Text>
    </Animated.View>
  );
}

export interface RoundDotsProps extends HudPartProps {
  /** How many rounds in the run. */
  total: number;
  /** One entry per finished round: true for right, false for wrong. The next round is the current one. */
  results: readonly (boolean | null | undefined)[];
}

/** One segment per round: right, wrong, now, to come. Wrong segments are shorter, so it reads without colour. */
export function RoundDots({ total, results, theme: overrides, scheme, style }: RoundDotsProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const n = clampInt(total, 1, 500, 1);
  const played = results.slice(0, n).filter((r) => r === true || r === false);
  const label = roundsLabel(n, results);
  if (n > 20) {
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[{ height: 8, borderRadius: 4, backgroundColor: t.border, overflow: 'hidden' }, style]}>
        <View style={{ height: 8, width: `${(played.length / n) * 100}%`, backgroundColor: t.accent }} />
      </View>
    );
  }
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[{ flexDirection: 'row', gap: 4, alignItems: 'center', height: 8 }, style]}>
      {Array.from({ length: n }, (_, i) => {
        const r = played[i];
        const color = r === true ? t.right : r === false ? t.wrong : i === played.length ? t.accent : t.border;
        return <View key={i} style={{ flex: 1, height: r === false ? 4 : 8, borderRadius: 4, backgroundColor: color }} />;
      })}
    </View>
  );
}

export interface TimerBarProps extends HudPartProps {
  /** How long the bar takes to empty. Read once: give the bar a new `key` to start again. */
  durationMs: number;
  /** False pauses the bar where it is; true carries on. Default true. */
  running?: boolean;
  /** Called once, when the bar empties. */
  onEnd?: () => void;
  /** Show the time left as m:ss beside the bar. Default false. */
  showClock?: boolean;
}

/**
 * A bar that empties over `durationMs` and calls `onEnd` once. Pausing keeps the time left. The time is kept on
 * the JS clock, so it is right to within a frame or two, not to the millisecond.
 */
export function TimerBar({ durationMs, running = true, onEnd, showClock = false, theme: overrides, scheme, style }: TimerBarProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const [span] = useState(() => (Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0));
  const fuse = useSharedValue(1);
  const left = useRef(span);
  const [shown, setShown] = useState(span);
  const [done, setDone] = useState(false);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);

  // Whether onEnd has been called. Kept apart from the time left: a bar paused with nothing left has still to end.
  const ended = useRef(false);

  useEffect(() => {
    if (!running || ended.current) return;
    const began = now();
    const from = left.current;
    fuse.set(withTiming(0, { duration: from, easing: Easing.linear }));
    // The clock label only needs a tick per quarter second; the bar itself runs on the UI thread.
    const tick = setInterval(() => setShown(Math.max(0, from - (now() - began))), 250);
    const id = setTimeout(() => {
      ended.current = true;
      left.current = 0;
      clearInterval(tick);
      setShown(0);
      setDone(true);
      end.current?.();
    }, from);
    return () => {
      clearTimeout(id);
      clearInterval(tick);
      cancelAnimation(fuse);
      if (!ended.current) {
        left.current = Math.max(0, from - (now() - began));
        setShown(left.current);
      }
    };
  }, [running, fuse]);

  const burn = useAnimatedStyle(() => ({ width: `${fuse.get() * 100}%` }));
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={done ? 'Time is up' : `${formatClock(shown)} left`} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>
      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.border, overflow: 'hidden', opacity: done ? 0.4 : 1 }}>
        <Animated.View style={[{ height: 8, backgroundColor: t.accent }, burn]} />
      </View>
      {showClock ? <Text style={{ color: t.muted, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], minWidth: 38, textAlign: 'right' }}>{formatClock(shown)}</Text> : null}
    </View>
  );
}

export interface CountdownProps extends HudPartProps {
  /** The number to count down from, 1 to 9. Default 3. */
  from?: number;
  /** How long each step stays up. Default 700. */
  stepMs?: number;
  /** The last step's word. Pass an empty string to end on 1. Default "Go". */
  goLabel?: string;
  /** Called once, after the last step. */
  onDone?: () => void;
}

/** 3, 2, 1, Go. Each step is announced to screen readers; after the last one it calls `onDone` and draws nothing. */
export function Countdown({ from = 3, stepMs = 700, goLabel = 'Go', onDone, theme: overrides, scheme, style }: CountdownProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const steps = countdownSteps(from, goLabel);
  const hold = Number.isFinite(stepMs) && stepMs > 0 ? stepMs : 700;
  const [i, setI] = useState(0);
  const told = useRef(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (i >= steps.length) {
      if (!told.current) {
        told.current = true;
        done.current?.();
      }
      return;
    }
    const id = setTimeout(() => setI((n) => n + 1), hold);
    return () => clearTimeout(id);
  }, [i, steps.length, hold]);

  const pop = usePop(i);
  if (i >= steps.length) return null;
  const last = i === steps.length - 1 && goLabel !== '';
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', minHeight: 96 }, style]}>
      <Animated.Text accessibilityRole="timer" accessibilityLiveRegion="assertive" style={[{ color: last ? t.right : t.text, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'] }, pop]}>
        {steps[i]}
      </Animated.Text>
    </View>
  );
}
