// playcn · daily challenge. A whole screen: today's date, the player's streak, a Start button, then one short
// run of mixed games that is the same for everyone that day, and a summary. It stores nothing: you pass in the
// days already played and get told when today's run is finished.
//
// Copy this file and daily-challenge.logic.ts next to game-session, colour-clash, odd-one-out and what-comes-next
// (the install command brings them). Needs what they need: react-native-reanimated (with react-native-worklets),
// react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { ColourClash } from '../colour-clash/colour-clash';
import { GameSession } from '../game-session/game-session';
import type { SessionSummary } from '../game-session/game-session.logic';
import { OddOneOut } from '../odd-one-out/odd-one-out';
import { WhatComesNext } from '../what-comes-next/what-comes-next';
import { DAILY_GAMES, dailyPlan, dayKey, dayLabel, dayStreak, playedOn, streakLabel, type DailyGame } from './daily-challenge.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface DailyChallengeProps {
  /** The day to play. Default: today on the player's calendar, read after mount. */
  date?: Date;
  /** Rounds in the run, 1 to 100. Default 5. */
  rounds?: number;
  /** The games to mix. Default all three. */
  games?: readonly DailyGame[];
  /** Day keys ('YYYY-MM-DD') the player has finished, from your own storage. Drives the streak and "done today". */
  history?: readonly string[];
  /** Called each time a run ends, with its summary and the day's key. Save the key with withDay(history, key). */
  onFinish?: (summary: SessionSummary, day: string) => void;
  /** Give each round a time limit (3s, 5s and 8s by game). Default true. */
  timed?: boolean;
  /** Let a player who has finished today play it again. Default false. */
  allowReplay?: boolean;
  /** The heading. Default "Daily challenge". */
  title?: string;
  /** Replace the end-of-run screen. `playAgain` is undefined when `allowReplay` is off: show no replay button then. */
  renderSummary?: (summary: SessionSummary, playAgain: (() => void) | undefined) => ReactNode;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
  scheme?: PlaycnScheme;
  /** Haptics in the games and at the end of the run. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const LIMITS: Record<DailyGame, number> = { 'colour-clash': 3000, 'odd-one-out': 5000, 'what-comes-next': 8000 };

function Button({ label, onPress, theme: t }: { label: string; onPress: () => void; theme: PlaycnTheme }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignSelf: 'center',
        minHeight: 50,
        minWidth: 180,
        paddingHorizontal: 24,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: t.accent,
        borderBottomWidth: pressed ? 2 : 5,
        borderBottomColor: t.accentEdge,
        transform: [{ translateY: pressed ? 3 : 0 }],
      })}
    >
      <Text style={{ color: '#17181A', fontSize: 17, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

/** The end of the day's run: the score, and Play again only where replay is allowed. */
function DaySummary({ summary, theme: t, playAgain }: { summary: SessionSummary; theme: PlaycnTheme; playAgain?: () => void }) {
  return (
    <View style={{ gap: 12, alignItems: 'center', paddingVertical: 12 }}>
      <Text accessibilityRole="header" style={{ color: t.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'] }}>
        {summary.correct} of {summary.rounds}
      </Text>
      <Text style={{ color: t.muted, fontSize: 15 }}>Best streak {summary.best}</Text>
      {playAgain ? <Button theme={t} label="Play it again" onPress={playAgain} /> : <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Done for today. Come back tomorrow for a new one.</Text>}
    </View>
  );
}

export function DailyChallenge({ date, rounds = 5, games = DAILY_GAMES, history, onFinish, timed = true, allowReplay = false, title = 'Daily challenge', renderSummary, theme: overrides, scheme, haptics = true, style }: DailyChallengeProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const given = date ? dayKey(date) : null;
  // With no date, today is read after mount: a statically rendered page cannot know the visitor's day.
  const [mounted, setMounted] = useState<string | null>(null);
  useEffect(() => {
    if (!given) setMounted(dayKey(new Date()));
  }, [given]);
  const day = given ?? mounted;
  // The day a run was started on. A run belongs to its day: if the day changes, the screen returns to the start.
  const [playing, setPlaying] = useState<{ day: string; run: number } | null>(null);

  if (!day) return <View style={[{ minHeight: 220 }, style]} />;

  const plan = dailyPlan(day, games, rounds);
  // A run belongs to its plan too: change the rounds or the games mid-run and the run starts over.
  const planKey = plan.map((p) => p.game).join(',');
  const done = playedOn(history, day);
  const streak = dayStreak(history, day);

  if (playing && playing.day === day) {
    return (
      <View style={style}>
        <GameSession key={`${day}-${playing.run}-${planKey}`} rounds={plan.length} theme={overrides} scheme={scheme} haptics={haptics} renderSummary={(sum, again) => { const replay = allowReplay ? again : undefined; return renderSummary ? renderSummary(sum, replay) : <DaySummary summary={sum} theme={t} playAgain={replay} />; }} onFinish={(sum) => onFinish?.(sum, day)}>
          {({ key, round, report }) => {
            const { game, seed } = plan[Math.min(round, plan.length - 1)];
            const limit = timed ? LIMITS[game] : undefined;
            const shared = { theme: overrides, scheme, haptics, seed, timeLimitMs: limit };
            return game === 'colour-clash' ? (
              <ColourClash key={key} {...shared} onAnswer={(r) => report(r.correct, r.ms)} />
            ) : game === 'odd-one-out' ? (
              <OddOneOut key={key} {...shared} onAnswer={(r) => report(r.correct, r.ms)} />
            ) : (
              <WhatComesNext key={key} {...shared} onAnswer={(r) => report(r.correct, r.ms)} />
            );
          }}
        </GameSession>
      </View>
    );
  }

  const locked = done && !allowReplay;
  return (
    <View style={[{ gap: 14, alignItems: 'center', paddingVertical: 12 }, style]}>
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' }}>{dayLabel(day)}</Text>
      <Text accessibilityRole="header" style={{ color: t.text, fontSize: 28, fontWeight: '900', textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>
        {plan.length} {plan.length === 1 ? 'round' : 'rounds'} · the same for everyone today
      </Text>
      <View style={{ paddingHorizontal: 14, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: streak > 0 ? t.accentSoft : t.surface, borderWidth: 1.5, borderColor: streak > 0 ? t.accentEdge : t.border }}>
        <Text style={{ color: t.text, fontSize: 14, fontWeight: '800' }}>{streakLabel(streak)}</Text>
      </View>
      {locked ? (
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'center', paddingVertical: 8 }}>Done for today. Come back tomorrow for a new one.</Text>
      ) : (
        <Button theme={t} label={done ? 'Play it again' : 'Start'} onPress={() => setPlaying((p) => ({ day, run: (p?.run ?? 0) + 1 }))} />
      )}
    </View>
  );
}
