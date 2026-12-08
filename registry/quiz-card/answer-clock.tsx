// playcn · answer clock. The timing every one-answer game shares: when the round started, when the finger went
// down, an optional deadline with a burning fuse, and a lock so a round ends exactly once. Shared by odd one out,
// what comes next and quiz card; every copy of this file is identical.

import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import type { PlaycnTheme } from './theme';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export interface AnswerClock {
  /** Note that the finger went down. Call from onPressIn: reaction time stops here, not on release. */
  press: () => void;
  /**
   * End the round, once. `timeout` is for the deadline itself. A choice made after the deadline is a timeout too,
   * whatever order the callbacks arrive in. Returns null if the round has already ended.
   */
  end: (timeout?: boolean) => { ms: number; timedOut: boolean } | null;
  /** 1 at the start, 0 at the deadline. */
  fuse: SharedValue<number>;
  /** True once the deadline passed with no answer: end the round with end(true). */
  expired: boolean;
}

/**
 * A new `round` (by identity) restarts the clock. Changing `timeLimitMs` mid-round moves the deadline; it never
 * restarts the clock, unlocks an answered round or hands out a fresh full time. `expired` turns true if the
 * deadline passes first.
 */
export function useAnswerClock(round: object | null, timeLimitMs: number | undefined): AnswerClock {
  const lock = useRef(false);
  const start = useRef(0);
  const down = useRef<number | null>(null);
  const deadline = useRef<number | null>(null);
  // The round the refs above belong to. Effects can run again for the same round (StrictMode, Fast Refresh, a
  // hidden screen shown again); only a new round may unlock and restart the clock.
  const owner = useRef<object | null>(null);
  // Expiry belongs to the round and the limit it happened under: a new round never inherits it, and a limit raised
  // before the round ended takes it back.
  const [expiry, setExpiry] = useState<{ round: object; limit: number } | null>(null);
  const fuse = useSharedValue(1);

  useEffect(() => {
    if (!round || owner.current === round) return;
    owner.current = round;
    lock.current = false;
    down.current = null;
    start.current = now();
  }, [round]);

  useEffect(() => {
    if (!round) return;
    if (!timeLimitMs || !(timeLimitMs > 0)) {
      deadline.current = null;
      return;
    }
    const at = start.current + timeLimitMs;
    deadline.current = at;
    if (lock.current) return;
    const left = Math.max(0, at - now());
    fuse.set(left / timeLimitMs);
    fuse.set(withTiming(0, { duration: left, easing: Easing.linear }));
    const id = setTimeout(() => {
      if (!lock.current) setExpiry({ round, limit: timeLimitMs });
    }, left);
    return () => clearTimeout(id);
  }, [round, timeLimitMs, fuse]);

  const press = () => {
    down.current = now();
  };

  const end = (timeout = false) => {
    if (lock.current) return null;
    lock.current = true;
    cancelAnimation(fuse);
    const limit = deadline.current;
    const at = timeout ? (limit ?? now()) : (down.current ?? now());
    const late = timeout || (limit !== null && at > limit);
    const stop = late && limit !== null ? limit : at;
    return { ms: Math.max(0, Math.round(stop - start.current)), timedOut: late };
  };

  const expired = round !== null && expiry !== null && expiry.round === round && expiry.limit === timeLimitMs;
  return { press, end, fuse, expired };
}

/** The fuse: a bar that burns down to the deadline, dimmed once the round is over. */
export function Fuse({ fuse, done, theme }: { fuse: SharedValue<number>; done: boolean; theme: PlaycnTheme }) {
  const burn = useAnimatedStyle(() => ({ width: `${fuse.get() * 100}%` }));
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.border, overflow: 'hidden', opacity: done ? 0.4 : 1 }}>
      <Animated.View style={[{ height: 6, backgroundColor: theme.accent }, burn]} />
    </View>
  );
}
