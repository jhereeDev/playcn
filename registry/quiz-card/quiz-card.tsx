// playcn · quiz card. One question you write, played as multiple choice or typed. Typed answers forgive small
// slips; the card shows right or wrong, the answer, and your line on why.
//
// Copy this file, quiz-card.logic.ts, answer-clock.tsx and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.scalelabsai.dev

import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, TextInput, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Fuse, useAnswerClock } from './answer-clock';
import { assertRound, createQuizRound, normalize, scoreQuiz, type QuizMode, type QuizQuestion, type QuizResult, type QuizRound } from './quiz-card.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface QuizCardProps {
  /** The question to ask. Give this or `round`. */
  question?: QuizQuestion;
  /** Play this exact round (from createQuizRound) instead. */
  round?: QuizRound;
  /** 'choice' or 'type'. Default 'choice' when the question has wrong answers, otherwise 'type'. */
  mode?: QuizMode;
  /** How many choices, 2 up to 1 + the wrong answers. Default 4. */
  choices?: number;
  /** Same seed, same order of choices. Default random. */
  seed?: number;
  /** Called once per question, with the choice or the typed text, or when time runs out. */
  onAnswer?: (result: QuizResult) => void;
  /** Milliseconds to answer before it counts as a miss; shows a fuse. Default: no limit. */
  timeLimitMs?: number;
  /** Placeholder for the typed answer. Default "Type your answer". */
  placeholder?: string;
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

type Tone = 'plain' | 'right' | 'wrong' | 'faded';

function useNudge(tone: Tone) {
  const x = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    if (tone === 'wrong') {
      const d = { duration: 55 };
      x.set(withSequence(withTiming(-8, d), withTiming(8, d), withTiming(-5, d), withTiming(5, d), withTiming(0, d)));
    }
    if (tone === 'right') s.set(withSequence(withTiming(1.03, { duration: 110 }), withSpring(1, SPRING)));
  }, [tone, x, s]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: s.get() }] }));
}

function Option({ label, tone, disabled, theme, onPressIn, onPress }: { label: string; tone: Tone; disabled: boolean; theme: PlaycnTheme; onPressIn: () => void; onPress: () => void }) {
  const t = theme;
  const move = useNudge(tone);
  const fill = tone === 'right' ? t.right : tone === 'wrong' ? t.wrongSoft : t.surface;
  const edge = tone === 'right' ? t.right : tone === 'wrong' ? t.wrong : t.border;
  return (
    <Animated.View style={[{ opacity: tone === 'faded' ? 0.45 : 1 }, move]}>
      <Squish
        accessibilityRole="button"
        accessibilityLabel={tone === 'right' ? `${label}, right answer` : tone === 'wrong' ? `${label}, your answer, wrong` : label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPress={onPress}
        style={{ minHeight: 56, borderRadius: 16, backgroundColor: fill, borderWidth: tone === 'wrong' ? 2.5 : 0, borderColor: edge, borderBottomWidth: tone === 'wrong' ? 2.5 : 5, borderBottomColor: edge, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 12 }}
      >
        <Text style={{ flex: 1, color: tone === 'right' ? t.onRight : t.text, fontSize: 17, fontWeight: '700' }}>{label}</Text>
        {tone === 'right' ? <Mark kind="tick" size={22} color={t.onRight} /> : tone === 'wrong' ? <Mark kind="cross" size={22} color={t.wrong} /> : null}
      </Squish>
    </Animated.View>
  );
}

/**
 * The round, kept while the question's content stays the same, so an inline `question={{ … }}` does not restart it
 * every render. Choices are shuffled after mount unless a seed is given (no hydration mismatch); typed rounds have
 * nothing to shuffle and are made straight away.
 */
function useRound(given: QuizRound | undefined, question: QuizQuestion | undefined, mode: QuizMode | undefined, choices: number | undefined, seed: number | undefined): QuizRound | null {
  const givenKey = given ? JSON.stringify(given) : '';
  const questionKey = question ? JSON.stringify(question) : '';
  const fixed = useMemo(() => {
    if (givenKey) return assertRound(JSON.parse(givenKey) as QuizRound);
    if (!questionKey) throw new Error('playcn QuizCard: pass a question or a round');
    const q = JSON.parse(questionKey) as QuizQuestion;
    const settled = seed !== undefined || mode === 'type' || !q.wrong?.length;
    return settled ? createQuizRound(q, { mode, choices, seed }) : null;
  }, [givenKey, questionKey, mode, choices, seed]);
  const [random, setRandom] = useState<{ key: string; round: QuizRound } | null>(null);
  const key = `${questionKey}/${mode}/${choices}`;
  useEffect(() => {
    if (fixed || !questionKey) return;
    setRandom({ key, round: createQuizRound(JSON.parse(questionKey) as QuizQuestion, { mode, choices }) });
  }, [fixed, key, questionKey, mode, choices]);
  return fixed ?? (random?.key === key ? random.round : null);
}

export function QuizCard({ question, round: given, mode, choices, seed, onAnswer, timeLimitMs, placeholder = 'Type your answer', theme: overrides, scheme, haptics = true, style }: QuizCardProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const round = useRound(given, question, mode, choices, seed);
  // A result belongs to its round, so the first render of a new round never draws the last one's.
  const [answered, setAnswered] = useState<{ round: QuizRound; result: QuizResult } | null>(null);
  const result = answered && answered.round === round ? answered.result : null;
  const [typed, setTyped] = useState('');
  const clock = useAnswerClock(round, timeLimitMs);
  const feel = (kind: 'tap' | 'right' | 'wrong') => {
    if (!haptics || Platform.OS === 'web') return;
    if (kind === 'tap') Haptics.selectionAsync().catch(() => {});
    else Haptics.notificationAsync(kind === 'right' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  /** The one way a question ends: a choice, a check, or the deadline (null). */
  const finish = (answer: string | null) => {
    if (!round) return;
    const ended = clock.end(answer === null);
    if (!ended) return;
    const res = scoreQuiz(round, ended.timedOut ? null : answer, ended.ms);
    setAnswered({ round, result: res });
    feel(res.correct ? 'right' : 'wrong');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(res.correct ? 'Right' : `${res.timedOut ? 'Time' : 'Wrong'}. The answer is ${round.answer}`);
    onAnswer?.(res);
  };

  // A new question clears the typed text.
  useEffect(() => {
    setTyped('');
  }, [round]);
  // The deadline passed with no answer. Running again is harmless: the clock ends a round only once.
  useEffect(() => {
    if (clock.expired) finish(null);
  }, [clock.expired, finish]);

  if (!round) return <View style={[{ alignSelf: 'stretch', minHeight: 260 }, style]} />;

  const done = result !== null;
  const canCheck = !done && normalize(typed).length > 0;
  const check = () => {
    if (!canCheck) return;
    feel('tap');
    clock.press();
    finish(typed);
  };
  // A typed answer that passed on its forgiving match, not as written: show the spelling it was matched to.
  const givenText = result?.given ?? '';
  const spelled = done && result.correct && round.mode === 'type' && normalize(givenText) !== normalize(round.answer) && !round.also.some((a) => normalize(a) === normalize(givenText));
  const heading = { color: t.text, fontSize: 17, fontWeight: '700' as const, textAlign: 'center' as const };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 14 }, style]}>
      <View style={{ backgroundColor: t.surface, borderRadius: 24, paddingHorizontal: 22, paddingVertical: 26, borderBottomWidth: 5, borderBottomColor: t.border }}>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 22, lineHeight: 29, fontWeight: '800', textAlign: 'center' }}>
          {round.prompt}
        </Text>
      </View>

      {round.mode === 'choice' ? (
        <View style={{ gap: 10 }}>
          {round.options.map((option) => (
            <Option
              key={option}
              label={option}
              tone={!done ? 'plain' : option === round.answer ? 'right' : option === result?.given ? 'wrong' : 'faded'}
              disabled={done}
              theme={t}
              onPressIn={clock.press}
              onPress={() => {
                feel('tap');
                finish(option);
              }}
            />
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={check}
            editable={!done}
            placeholder={placeholder}
            placeholderTextColor={t.muted}
            accessibilityLabel="Your answer"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            style={{
              flex: 1,
              minHeight: 54,
              borderRadius: 16,
              paddingHorizontal: 16,
              fontSize: 17,
              color: t.text,
              backgroundColor: t.surface,
              borderWidth: 2.5,
              borderColor: !done ? t.border : result.correct ? t.right : t.wrong,
            }}
          />
          <Squish
            accessibilityRole="button"
            accessibilityLabel="Check answer"
            accessibilityState={{ disabled: !canCheck }}
            disabled={!canCheck}
            onPress={check}
            style={{ minHeight: 54, borderRadius: 16, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: canCheck ? t.accent : t.border, borderBottomWidth: 4, borderBottomColor: canCheck ? t.accentEdge : t.border }}
          >
            <Text style={{ color: canCheck ? '#17181A' : t.muted, fontSize: 16, fontWeight: '800' }}>Check</Text>
          </Squish>
        </View>
      )}

      {timeLimitMs && timeLimitMs > 0 ? <Fuse fuse={clock.fuse} done={done} theme={t} /> : null}
      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        {done ? (
          <Animated.View entering={FadeIn.duration(160)} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Mark kind={result.correct ? 'tick' : 'cross'} size={20} color={result.correct ? t.right : t.wrong} />
              <Text accessibilityLiveRegion="polite" style={heading}>
                {result.correct ? 'Right' : result.timedOut ? `Time's up. It's ${round.answer}.` : round.mode === 'type' ? `Not quite. It's ${round.answer}.` : 'Not quite'}
              </Text>
            </View>
            {spelled ? <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>Spelled {round.answer}.</Text> : null}
            {round.why ? <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{round.why}</Text> : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
