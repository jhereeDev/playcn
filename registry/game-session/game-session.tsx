// playcn · game session. Turns any playcn game (or your own) into a run of rounds: progress, streak, a Next
// button or auto-advance, and a summary at the end with a Play again. Mix games by picking one per round.
//
// Copy this file, game-session.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { headline, isDone, record, startSession, summarize, type SessionAnswer, type SessionState, type SessionSummary } from './game-session.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface SessionRound {
  /** Pass as the game's `key`, so each round (and each new run) mounts a fresh game. */
  key: string;
  /** This round's index, from 0. Use it to pick a game, a question or a seed. */
  round: number;
  /** Call once from the game's answer callback. Later calls, and calls from an old round, are ignored. */
  report: (correct: boolean, ms?: number) => void;
}

export interface GameSessionProps {
  /** The game for a round. */
  children: (round: SessionRound) => ReactNode;
  /** Rounds in a run, 1 to 100. Default 10. Changing it starts a new run. */
  rounds?: number;
  /** Called once per run, after the last round. */
  onFinish?: (summary: SessionSummary) => void;
  /** Called after each round with its answer and the session so far. */
  onRound?: (answer: SessionAnswer, state: SessionState) => void;
  /** Move on by itself after a right or wrong answer, in ms. false waits for Next. Default { right: 1000, wrong: 2200 }. */
  autoAdvance?: false | { right: number; wrong: number };
  /** Replace the end-of-run screen. */
  renderSummary?: (summary: SessionSummary, playAgain: () => void) => ReactNode;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
  scheme?: PlaycnScheme;
  /** A buzz at the end of a run. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_ADVANCE = { right: 1000, wrong: 2200 };

function Mark({ kind, size, color }: { kind: 'tick' | 'cross'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={kind === 'tick' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function Button({ label, onPress, theme, primary }: { label: string; onPress: () => void; theme: PlaycnTheme; primary?: boolean }) {
  const t = theme;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignSelf: 'center',
        minHeight: 50,
        minWidth: 160,
        paddingHorizontal: 24,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: primary ? t.accent : t.surface,
        borderBottomWidth: pressed ? 2 : 5,
        borderBottomColor: primary ? t.accentEdge : t.border,
        transform: [{ translateY: pressed ? 3 : 0 }],
      })}
    >
      <Text style={{ color: primary ? '#17181A' : t.text, fontSize: 17, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

/** One segment per round: right, wrong, now, to come. Long runs get one continuous bar. */
function Progress({ state, index, theme }: { state: SessionState; index: number; theme: PlaycnTheme }) {
  const t = theme;
  const right = state.answers.filter((a) => a.correct).length;
  const label = `Round ${Math.min(index + 1, state.rounds)} of ${state.rounds}. ${right} right, ${state.answers.length - right} wrong.`;
  if (state.rounds > 20) {
    return (
      <View accessible accessibilityLabel={label} style={{ height: 8, borderRadius: 4, backgroundColor: t.border, overflow: 'hidden' }}>
        <View style={{ height: 8, width: `${(state.answers.length / state.rounds) * 100}%`, backgroundColor: t.accent }} />
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: state.rounds }, (_, i) => {
        const a = state.answers[i];
        const color = a ? (a.correct ? t.right : t.wrong) : i === index ? t.accent : t.border;
        return <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: color }} />;
      })}
    </View>
  );
}

function Summary({ summary, theme, playAgain }: { summary: SessionSummary; theme: PlaycnTheme; playAgain: () => void }) {
  const t = theme;
  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={{ color: t.text, fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </View>
  );
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={{ gap: 18 }}>
      <View style={{ backgroundColor: t.surface, borderRadius: 24, paddingVertical: 26, paddingHorizontal: 18, gap: 16, borderBottomWidth: 5, borderBottomColor: t.border }}>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 28, fontWeight: '900', textAlign: 'center' }}>
          {headline(summary)}
        </Text>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
          {summary.correct} of {summary.rounds} right
        </Text>
        <View accessible accessibilityLabel={summary.answers.map((a, i) => `Round ${i + 1} ${a.correct ? 'right' : 'wrong'}`).join(', ')} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {summary.answers.map((a, i) => (
            <View key={i} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: a.correct ? t.right : t.wrongSoft }}>
              <Mark kind={a.correct ? 'tick' : 'cross'} size={16} color={a.correct ? t.onRight : t.wrong} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {stat(String(summary.best), 'best streak')}
          {summary.averageMs !== null ? stat(`${(summary.averageMs / 1000).toFixed(2)}s`, 'average when right') : null}
        </View>
      </View>
      <Button label="Play again" onPress={playAgain} theme={t} primary />
    </Animated.View>
  );
}

/** Calls a render function as a component, so its callbacks are props rather than calls made during render. */
function Slot<T>({ render, value }: { render: (value: T) => ReactNode; value: T }) {
  return <>{render(value)}</>;
}

export function GameSession({ children, rounds = 10, onFinish, onRound, autoAdvance = DEFAULT_ADVANCE, renderSummary, theme: overrides, scheme, haptics = true, style }: GameSessionProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const [run, setRun] = useState(0);
  const [state, setState] = useState<SessionState>(() => startSession(rounds));
  const [index, setIndex] = useState(0);
  // Synchronous truth for reports and timers, written only by the handlers below (never during render).
  const live = useRef({ run: 0, index: 0, state });
  const latest = useRef({ onFinish, onRound, haptics });
  useEffect(() => {
    latest.current = { onFinish, onRound, haptics };
  });

  const advance = useCallback(() => {
    const l = live.current;
    // Only an answered round moves on; past the last round there is nothing to move to.
    if (l.state.answers.length <= l.index) return;
    const next = l.index + 1;
    live.current = { ...l, index: next };
    setIndex(next);
    if (next >= l.state.rounds) {
      const sum = summarize(l.state);
      if (latest.current.haptics && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`${headline(sum)}. ${sum.correct} of ${sum.rounds} right.`);
      latest.current.onFinish?.(sum);
    }
  }, []);

  const restart = useCallback((n: number) => {
    const fresh = startSession(n);
    const nextRun = live.current.run + 1;
    live.current = { run: nextRun, index: 0, state: fresh };
    setRun(nextRun);
    setState(fresh);
    setIndex(0);
  }, []);

  // A new round count starts a new run; the first render already has one.
  const firstRounds = useRef(rounds);
  useEffect(() => {
    if (firstRounds.current === rounds) return;
    firstRounds.current = rounds;
    restart(rounds);
  }, [rounds, restart]);

  const report = useCallback(
    (correct: boolean, ms?: number) => {
      const l = live.current;
      if (l.run !== run || l.index !== index || l.state.answers.length > index || isDone(l.state)) return;
      const i = index;
      const nextState = record(l.state, { correct, ms });
      live.current = { ...l, state: nextState };
      setState(nextState);
      latest.current.onRound?.(nextState.answers[i], nextState);
    },
    [run, index],
  );

  // Auto-advance once the round is answered. An effect, not a timer set in report, so a remount re-arms it and
  // moving on (Next, Play again) cancels it.
  const lastCorrect = state.answers.length > index ? state.answers[index].correct : null;
  const wait = autoAdvance ? (lastCorrect ? autoAdvance.right : autoAdvance.wrong) : null;
  useEffect(() => {
    if (lastCorrect === null || wait === null) return;
    const id = setTimeout(advance, Math.max(0, wait));
    return () => clearTimeout(id);
  }, [run, index, lastCorrect, wait, advance]);
  const playAgain = useCallback(() => restart(rounds), [restart, rounds]);

  const done = index >= state.rounds;
  const answered = state.answers.length > index;
  const summary = done ? summarize(state) : null;

  return (
    <View style={[{ alignSelf: 'stretch', gap: 16 }, style]}>
      {summary ? (
        renderSummary ? (
          <Slot render={(sum: SessionSummary) => renderSummary(sum, playAgain)} value={summary} />
        ) : (
          <Summary summary={summary} theme={t} playAgain={playAgain} />
        )
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text accessibilityLiveRegion="polite" style={{ color: t.muted, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                Round {index + 1} of {state.rounds}
              </Text>
              <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>Streak {state.streak}</Text>
            </View>
            <Progress state={state} index={index} theme={t} />
          </View>
          <Slot render={children} value={{ key: `${run}-${index}`, round: index, report }} />
          <View style={{ minHeight: 56, justifyContent: 'center' }}>
            {answered ? (
              <Animated.View entering={FadeIn.duration(160)}>
                <Button label={index + 1 >= state.rounds ? 'See results' : 'Next'} onPress={advance} theme={t} />
              </Animated.View>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}
