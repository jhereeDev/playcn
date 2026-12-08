// playcn · memory grid. Some squares light up, a fuse burns down, they go dark, and the player taps the ones
// that were lit. The round ends by itself on the last tap and then marks what was right, wrong and missed.
// With a screen reader on, the squares stay lit until the player says they have them.
//
// Copy this file, memory-grid.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { assertRound, cellResult, createMemoryRound, scoreRound, type CellResult, type MemoryResult, type MemoryRound, type MemoryRoundOptions } from './memory-grid.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface MemoryGridProps extends MemoryRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: MemoryRound;
  /** Called once per round, when the last square is tapped. */
  onComplete?: (result: MemoryResult) => void;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system, for apps with a fixed look. */
  scheme?: PlaycnScheme;
  /** Largest cell size in points. Cells shrink to fit the space they are given, down to 32. Default 68. */
  cellSize?: number;
  /** A tick of haptic feedback per tap, and a buzz at the end. Default true. Ignored on web. */
  haptics?: boolean;
  /**
   * Keep the squares lit until the player says they have them, and say how many there are. Default: on when
   * VoiceOver or TalkBack is running. On web it is off unless you pass true, because react-native-web always
   * reports a screen reader as running; offer your web players a toggle.
   */
  screenReader?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;
const GAP = 10;
const MIN_CELL = 32;

/** true or false once known; null while the native answer is still on its way. */
function useScreenReader(skip: boolean): boolean | null {
  const [on, setOn] = useState<boolean | null>(Platform.OS === 'web' ? false : null);
  useEffect(() => {
    if (skip || Platform.OS === 'web') return;
    let live = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((v) => live && setOn(v))
      .catch(() => live && setOn(false));
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', (v: boolean) => setOn(v));
    return () => {
      live = false;
      sub.remove();
    };
  }, [skip]);
  return on;
}

function Mark({ kind, size, color }: { kind: 'tick' | 'cross'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={kind === 'tick' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** A pressable that sinks under the finger and springs back. */
function Squish({ style, to = 0.92, children, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; to?: number; children?: ReactNode }) {
  const scale = useSharedValue(1);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable onPressIn={() => scale.set(withTiming(to, { duration: 90 }))} onPressOut={() => scale.set(withSpring(1, SPRING))} {...rest}>
      <Animated.View style={[style, look]}>{children}</Animated.View>
    </Pressable>
  );
}

function Cell({ lit, state, index, size, disabled, label, theme, onPress }: { lit: boolean; state: CellResult | 'picked'; index: number; size: number; disabled: boolean; label: string; theme: PlaycnTheme; onPress: () => void }) {
  const pop = useSharedValue(1);
  const on = lit || state !== 'idle';
  useEffect(() => {
    pop.set(withSequence(withTiming(on ? 1.08 : 0.94, { duration: 90 }), withSpring(1, SPRING)));
  }, [on, state, pop]);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const t = theme;
  const fill = state === 'right' ? t.right : state === 'wrong' ? t.wrongSoft : state === 'missed' ? t.accentSoft : on ? t.accent : t.surface;
  const edge = state === 'right' ? t.right : state === 'wrong' ? t.wrong : state === 'missed' ? t.accent : on ? t.accentEdge : t.border;
  const ring = state === 'missed' || state === 'wrong' ? 2.5 : 0;
  return (
    <Animated.View entering={FadeIn.delay(index * 18).duration(160)} style={look}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: state === 'picked', disabled }}
        disabled={disabled}
        onPress={onPress}
        style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: fill, borderWidth: ring, borderColor: edge, borderBottomWidth: Math.max(ring, 5), borderBottomColor: edge, alignItems: 'center', justifyContent: 'center' }}
      >
        {state === 'right' ? <Mark kind="tick" size={size * 0.46} color={t.onRight} /> : state === 'wrong' ? <Mark kind="cross" size={size * 0.46} color={t.wrong} /> : null}
      </Squish>
    </Animated.View>
  );
}

/**
 * Which round to play. A given round or a seed is used straight away. With neither, the random round is made
 * after mount, so a server render and the browser's first render agree (no hydration mismatch).
 */
function useRound(given: MemoryRound | undefined, options: MemoryRoundOptions): MemoryRound | null {
  const { seed, size, count, showMs } = options;
  // Keyed on content, so an inline round={{ … }} does not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as MemoryRound);
    return seed !== undefined ? createMemoryRound({ seed, size, count, showMs }) : null;
  }, [givenKey, seed, size, count, showMs]);
  const [random, setRandom] = useState<MemoryRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createMemoryRound({ size, count, showMs }));
  }, [fixed, size, count, showMs]);
  return fixed ?? random;
}

export function MemoryGrid({ round: given, seed, size: sizeOption, count, showMs: showOption, onComplete, theme: overrides, scheme, cellSize = 68, haptics = true, screenReader, style }: MemoryGridProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const detected = useScreenReader(screenReader !== undefined);
  const reader = screenReader ?? detected;
  const round = useRound(given, { seed, size: sizeOption, count, showMs: showOption });

  const [stage, setStage] = useState<'show' | 'recall' | 'done'>('show');
  const [picks, setPicks] = useState<number[]>([]);
  // The truth for taps lives in refs, updated synchronously, so two taps before a render cannot both count
  // and the result cannot be sent twice. The state above only draws it.
  const picksRef = useRef<number[]>([]);
  const lockRef = useRef(false);
  const sending = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The latest callback and haptics setting, read when the result is sent rather than when the last tap landed.
  const latest = useRef({ onComplete, haptics });
  useEffect(() => {
    latest.current = { onComplete, haptics };
  });

  // A new round: drop any result still on its way from the old one and start over.
  useEffect(() => {
    if (sending.current) clearTimeout(sending.current);
    sending.current = null;
    picksRef.current = [];
    lockRef.current = false;
    setPicks([]);
    setStage('show');
    return () => {
      if (sending.current) clearTimeout(sending.current);
      sending.current = null;
    };
  }, [round]);

  const fuse = useSharedValue(1);
  useEffect(() => {
    // Wait until we know whether a screen reader is on, so a VoiceOver user never loses the reveal.
    if (!round || reader !== false || stage !== 'show') return;
    fuse.set(1);
    fuse.set(withDelay(250, withTiming(0, { duration: Math.max(0, round.showMs - 250), easing: Easing.linear })));
    const id = setTimeout(() => setStage('recall'), round.showMs);
    return () => clearTimeout(id);
  }, [reader, stage, round, fuse]);
  const burn = useAnimatedStyle(() => ({ width: `${fuse.get() * 100}%` }));

  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!latest.current.haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const press = (cell: number) => {
    if (!round || stage !== 'recall' || lockRef.current) return;
    const now = picksRef.current;
    const next = now.includes(cell) ? now.filter((c) => c !== cell) : [...now, cell];
    picksRef.current = next;
    setPicks(next);
    feel('tap');
    if (next.length < round.lit.length) return;
    lockRef.current = true;
    const result = scoreRound(round, next);
    sending.current = setTimeout(() => {
      sending.current = null;
      setStage('done');
      feel(result.correct ? 'right' : 'wrong');
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(result.correct ? 'All of them!' : `${result.right.length} of ${round.lit.length} found`);
      latest.current.onComplete?.(result);
    }, 220);
  };

  // Cells fit the width this component is given, not the window's.
  const [room, setRoom] = useState<number | null>(null);
  const size = round?.size ?? sizeOption ?? 4;
  const fit = room === null ? cellSize : Math.floor((room - (size - 1) * GAP) / size);
  const cell = Math.max(MIN_CELL, Math.min(cellSize, fit));
  const span = size * cell + (size - 1) * GAP;

  if (!round) return <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[{ alignSelf: 'stretch', minHeight: span + 44 }, style]} />;

  const { lit } = round;
  const left = lit.length - picks.length;
  const done = stage === 'done';
  const result = done ? scoreRound(round, picks) : null;
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[{ alignSelf: 'stretch', alignItems: 'center', gap: 14 }, style]}>
      <View style={{ height: 30, justifyContent: 'center', width: span, maxWidth: '100%' }}>
        {stage === 'show' ? (
          reader ? (
            <Text style={heading}>{lit.length} squares are lit.</Text>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={heading}>Watch…</Text>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: t.border, overflow: 'hidden' }}>
                <Animated.View style={[{ height: 5, backgroundColor: t.accent }, burn]} />
              </View>
            </View>
          )
        ) : done ? (
          <Animated.View entering={FadeIn.duration(160)}>
            <Text accessibilityLiveRegion="polite" style={heading}>
              {result?.correct ? 'All of them!' : `${result?.right.length ?? 0} of ${lit.length} found`}
            </Text>
          </Animated.View>
        ) : (
          <Animated.View key="recall" entering={FadeIn.duration(160)}>
            <Text style={heading}>{left === lit.length ? `Tap the ${lit.length} squares` : `${left} to go`}</Text>
          </Animated.View>
        )}
      </View>
      <View style={{ width: span, flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
        {Array.from({ length: size * size }, (_, i) => {
          const isLit = lit.includes(i);
          const picked = picks.includes(i);
          const state: CellResult | 'picked' = done ? cellResult(i, round, picks) : picked ? 'picked' : 'idle';
          const where = `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
          const label = done
            ? `${where}, ${state === 'right' ? 'right' : state === 'wrong' ? 'wrong, was not lit' : state === 'missed' ? 'was lit, missed' : 'not lit'}`
            : stage === 'show'
              ? `${where}, ${isLit ? 'lit' : 'dark'}`
              : `${where}${picked ? ', chosen' : ''}`;
          return <Cell key={i} index={i} size={cell} lit={stage === 'show' && isLit} state={state} disabled={stage !== 'recall'} label={label} theme={t} onPress={() => press(i)} />;
        })}
      </View>
      {stage === 'show' && reader ? (
        <Pressable accessibilityRole="button" onPress={() => setStage('recall')} style={{ paddingVertical: 12, paddingHorizontal: 18, borderRadius: 14, borderWidth: 2, borderColor: t.border }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>I have them. Hide the squares</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
