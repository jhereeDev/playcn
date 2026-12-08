// playcn · word scramble. A word's letters sit shuffled on tiles under a row of empty slots. Tapping a tile moves
// it into the next empty slot; tapping a filled slot sends that letter back. The round is scored once, when the
// last slot fills. With a time limit, a fuse burns down and running out counts as a miss.
//
// Copy this file, word-scramble.logic.ts, answer-clock.tsx and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';
import { assertRound, createScrambleRound, explain, scoreScramble, type ScrambleResult, type ScrambleRound, type ScrambleRoundOptions } from './word-scramble.logic';

export interface WordScrambleProps extends ScrambleRoundOptions {
  /** Play this exact round instead of making one. Change it (or the `key`) to start a new round. */
  round?: ScrambleRound;
  /** Called once per round: when the last slot fills, or when time runs out. */
  onAnswer?: (result: ScrambleResult) => void;
  /** Milliseconds to finish the word before it counts as a miss. Default: no limit. */
  timeLimitMs?: number;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system, for apps with a fixed look. */
  scheme?: PlaycnScheme;
  /** A tick per tap and a buzz for right or wrong. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;
const GAP = 8;
const MIN_TILE = 30;
const MAX_TILE = 52;

function Mark({ kind, size, color }: { kind: 'tick' | 'cross'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={kind === 'tick' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** A pressable that sinks under the finger and springs back. */
function Squish({ style, to = 0.92, children, onPressIn, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; to?: number; children?: ReactNode }) {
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

type SlotTone = 'empty' | 'filled' | 'right' | 'answer';

function Slot({ letter, tone, size, label, disabled, theme, onPress }: { letter: string | null; tone: SlotTone; size: number; label: string; disabled: boolean; theme: PlaycnTheme; onPress: () => void }) {
  const t = theme;
  const pop = useSharedValue(1);
  useEffect(() => {
    if (tone !== 'empty') pop.set(withSequence(withTiming(1.08, { duration: 90 }), withSpring(1, SPRING)));
  }, [tone, letter, pop]);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const fill = tone === 'right' ? t.right : tone === 'answer' ? t.accentSoft : tone === 'filled' ? t.surface : 'transparent';
  const edge = tone === 'right' ? t.right : tone === 'answer' ? t.accent : t.border;
  const ring = tone === 'empty' || tone === 'answer' ? 2.5 : 0;
  return (
    <Animated.View style={look}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={disabled ? undefined : 'Sends this letter back to the tiles'}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: fill, borderWidth: ring, borderColor: edge, borderBottomWidth: tone === 'empty' ? ring : 5, borderBottomColor: edge, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: tone === 'right' ? t.onRight : t.text, fontSize: size * 0.5, fontWeight: '800' }}>{letter ?? ''}</Text>
      </Squish>
    </Animated.View>
  );
}

function Tile({ letter, placed, faded, size, disabled, theme, onPressIn, onPress }: { letter: string; placed: boolean; faded: boolean; size: number; disabled: boolean; theme: PlaycnTheme; onPressIn: () => void; onPress: () => void }) {
  const t = theme;
  return (
    <View style={{ opacity: placed ? 0.25 : faded ? 0.45 : 1 }}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={placed ? `letter ${letter}, placed` : `letter ${letter}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: placed ? 'transparent' : t.surface, borderWidth: placed ? 2.5 : 0, borderColor: t.border, borderBottomWidth: placed ? 2.5 : 5, borderBottomColor: t.border, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: t.text, fontSize: size * 0.5, fontWeight: '800' }}>{placed ? '' : letter}</Text>
      </Squish>
    </View>
  );
}

/** The slot row; it shakes once when the round ends wrong. */
function Shake({ on, children }: { on: boolean; children: ReactNode }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    const d = { duration: 55 };
    x.set(withSequence(withTiming(-8, d), withTiming(8, d), withTiming(-5, d), withTiming(5, d), withTiming(0, d)));
  }, [on, x]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={[{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: GAP }, move]}>{children}</Animated.View>;
}

/** A given round or a seed is used straight away; otherwise the random round is made after mount (no hydration mismatch). */
function useRound(given: ScrambleRound | undefined, options: ScrambleRoundOptions): ScrambleRound | null {
  // Keyed on content, so inline literals (round={{ … }}, words={[…]}) do not restart the round on every render.
  const givenKey = given ? JSON.stringify(given) : '';
  const optionKey = JSON.stringify({ words: options.words });
  const seed = options.seed;
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as ScrambleRound);
    return seed !== undefined ? createScrambleRound({ ...(JSON.parse(optionKey) as ScrambleRoundOptions), seed }) : null;
  }, [givenKey, optionKey, seed]);
  const [random, setRandom] = useState<ScrambleRound | null>(null);
  useEffect(() => {
    if (fixed) return;
    setRandom(createScrambleRound(JSON.parse(optionKey) as ScrambleRoundOptions));
  }, [fixed, optionKey]);
  return fixed ?? random;
}

/** Which tile sits in each slot (an index into `round.tiles`), or null for an empty slot. Belongs to its round. */
type Placed = { round: ScrambleRound; slots: (number | null)[] };

export function WordScramble({ round: given, seed, words, onAnswer, timeLimitMs, theme: overrides, scheme, haptics = true, style }: WordScrambleProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const round = useRound(given, { seed, words });

  // Placements and the result belong to their round, so the first render of a new round never draws the last one's.
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [answered, setAnswered] = useState<{ round: ScrambleRound; result: ScrambleResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  // The truth for taps lives in refs, updated synchronously, so two taps before a render cannot place one tile
  // twice or pull a letter out of a word that is already scored. The state above only draws it.
  const placedRef = useRef<Placed | null>(null);
  const endedRef = useRef<ScrambleRound | null>(null);
  const fingerDown = useRef(false);
  const clock = useAnswerClock(round, timeLimitMs);
  const [room, setRoom] = useState<number | null>(null);

  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a round ends: the last slot fills, or the deadline (null). A fill after the deadline is a timeout. */
  const finish = (attempt: string | null) => {
    if (!round) return;
    const ended = clock.end(attempt === null);
    if (!ended) return;
    endedRef.current = round;
    const res = scoreScramble(round, ended.timedOut ? null : attempt, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : res.timedOut ? `Time. It was ${round.word}` : `Wrong. It was ${round.word}`);
    onAnswer?.(res);
  };

  // The deadline passed before the word was finished. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  const slotsNow = (r: ScrambleRound) => (placedRef.current && placedRef.current.round === r ? placedRef.current.slots : r.tiles.map(() => null));
  const put = (r: ScrambleRound, slots: (number | null)[]) => {
    const next = { round: r, slots };
    placedRef.current = next;
    setPlaced(next);
  };

  /** Tile → the next empty slot. The tap that fills the last slot ends the round. */
  const place = (tile: number) => {
    if (!round || endedRef.current === round) return;
    const now = slotsNow(round);
    const at = now.indexOf(null);
    if (at < 0 || now.includes(tile)) return;
    const next = [...now];
    next[at] = tile;
    put(round, next);
    feel('tap');
    if (next.includes(null)) return;
    finish(next.map((i) => round.tiles[i as number]).join(''));
  };

  /** Slot → back to the tiles. */
  const takeBack = (slot: number) => {
    if (!round || endedRef.current === round) return;
    const now = slotsNow(round);
    if (now[slot] === null) return;
    const next = [...now];
    next[slot] = null;
    put(round, next);
    feel('tap');
  };

  if (!round) return <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[{ alignSelf: 'stretch', minHeight: 260 }, style]} />;

  const count = round.tiles.length;
  const slots = placed && placed.round === round ? placed.slots : round.tiles.map(() => null);
  const done = result !== null;
  const missed = done && !result.correct;
  // Tiles fit the width this component is given, not the window's.
  const fit = room === null ? 44 : Math.floor((room - (count - 1) * GAP) / count);
  const size = Math.max(MIN_TILE, Math.min(MAX_TILE, fit));
  // After a miss the slots show the word itself; otherwise what the player has placed.
  const shown = missed ? Array.from(round.word) : slots.map((i) => (i === null ? null : round.tiles[i]));
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      <Text accessibilityRole="header" style={heading}>
        Unscramble the word
      </Text>

      <Shake on={missed}>
        {shown.map((letter, i) => (
          <Slot
            key={i}
            letter={letter}
            tone={letter === null ? 'empty' : missed ? 'answer' : done ? 'right' : 'filled'}
            size={size}
            label={`Slot ${i + 1} of ${count}, ${letter === null ? 'empty' : `letter ${letter}`}`}
            disabled={done || letter === null}
            theme={t}
            onPress={() => takeBack(i)}
          />
        ))}
      </Shake>

      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}

      <View key={round.tiles.join('')} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: GAP }}>
        {round.tiles.map((letter, i) => {
          const isPlaced = slots.includes(i);
          return (
            <Tile
              key={i}
              letter={letter}
              placed={isPlaced}
              faded={done}
              size={size}
              disabled={done || isPlaced}
              theme={t}
              onPressIn={() => {
                fingerDown.current = true;
                clock.press();
              }}
              onPress={() => {
                // A press with no finger-down first (a screen reader's activate) is timed from here instead.
                if (!fingerDown.current) clock.press();
                fingerDown.current = false;
                place(i);
              }}
            />
          );
        })}
      </View>

      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Mark kind={result.correct ? 'tick' : 'cross'} size={20} color={result.correct ? t.right : t.wrong} />
              <Text accessibilityLiveRegion="polite" style={heading}>
                {result.correct ? `Right · ${(result.ms / 1000).toFixed(2)}s` : result.timedOut ? "Time's up" : 'Not quite'}
              </Text>
            </View>
            <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>{explain(round, result)}</Text>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
