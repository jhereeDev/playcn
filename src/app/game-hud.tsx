import { useState } from 'react';
import { View } from 'react-native';

import { Countdown, Lives, RoundDots, Score, Streak, TimerBar } from '../../registry/game-hud/game-hud';
import { Button, Code, H2, Install, Intro, P, Page, Playground, PrevNext, Props, Segmented, useSite } from '../docs/ui';

const ROUNDS = 6;

const USAGE = `import { useState } from 'react';
import { View } from 'react-native';
import { ColourClash } from '@/components/playcn/colour-clash';
import { Countdown, Lives, Score, Streak, TimerBar } from '@/components/playcn/game-hud';

export function Sprint() {
  const [ready, setReady] = useState(false);
  const [over, setOver] = useState(false);
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  if (!ready) return <Countdown onDone={() => setReady(true)} />;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Lives lives={lives} />
        <Streak count={streak} />
        <Score value={score} />
      </View>
      <TimerBar durationMs={30000} running={!over} onEnd={() => setOver(true)} showClock />
      {over || lives === 0 ? null : (
        <ColourClash
          key={round}
          onAnswer={(r) => {
            setScore((n) => n + (r.correct ? 10 : 0));
            setStreak((n) => (r.correct ? n + 1 : 0));
            setLives((n) => (r.correct ? n : n - 1));
            setTimeout(() => setRound((n) => n + 1), 800);
          }}
        />
      )}
    </View>
  );
}`;

const PROPS: [string, string, string][] = [
  ['Lives', 'lives, max, size', 'Hearts: filled for a life left, an outline for one lost. max is 1 to 10, default 3; size is the heart in points, default 24.'],
  ['Score', 'value, label', 'A number over a small label, default "Score". The number pops when it changes.'],
  ['Streak', 'count, hotAt, label', 'A pill with the count. From hotAt (default 3) it fills with the accent and gains a bolt.'],
  ['RoundDots', 'total, results', 'One segment per round. results holds true or false for each finished round; the next one is marked as current. Over 20 rounds it draws one bar.'],
  ['TimerBar', 'durationMs, running, onEnd, showClock', 'Empties over durationMs and calls onEnd once. running={false} pauses and keeps the time left. durationMs is read once: give the bar a new key to start again.'],
  ['Countdown', 'from, stepMs, goLabel, onDone', 'Counts down from 1 to 9 (default 3), ends on goLabel (default "Go", or "" for none), calls onDone once, then draws nothing.'],
  ['every part', 'theme, scheme, style', 'Colours over the light or dark theme, a pinned scheme, and a style for the outer view.'],
];

export default function GameHudPage() {
  const { scheme } = useSite();
  const [max, setMax] = useState(3);
  const [clock, setClock] = useState(true);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lost, setLost] = useState(0);
  const [timeUp, setTimeUp] = useState(false);

  const restart = () => {
    setRun((n) => n + 1);
    setReady(false);
    setResults([]);
    setScore(0);
    setStreak(0);
    setLost(0);
    setTimeUp(false);
    setPaused(false);
  };
  const lives = Math.max(0, max - lost);
  const over = timeUp || lives === 0 || results.length >= ROUNDS;
  const answer = (right: boolean) => {
    if (over || !ready) return;
    setResults((r) => [...r, right]);
    setScore((n) => n + (right ? 10 : 0));
    setStreak((n) => (right ? n + 1 : 0));
    if (!right) setLost((n) => n + 1);
  };
  const code = `<Lives lives={lives}${max === 3 ? '' : ` max={${max}}`} />
<Streak count={streak} />
<Score value={score} />
<RoundDots total={${ROUNDS}} results={results} />
<TimerBar
  durationMs={20000}
  running={!paused}
  onEnd={() => setOver(true)}${clock ? '\n  showClock' : ''}
/>`;

  return (
    <Page title="Game HUD · playcn" description="Lives, score, streak, round dots, a timer bar and a countdown for React Native and Expo games.">
      <Intro slug="game-hud">The parts around a game: lives, a score, a streak badge, round dots, a timer bar that pauses, and a 3-2-1 countdown. Each is its own export and holds no game state: you pass the numbers in, so they fit any playcn game or your own.</Intro>
      <Playground
        stage={
          <View style={{ width: '100%', maxWidth: 420, gap: 18 }}>
            {ready ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Lives lives={lives} max={max} scheme={scheme} />
                  <Streak count={streak} scheme={scheme} />
                  <Score value={score} scheme={scheme} />
                </View>
                <RoundDots total={ROUNDS} results={results} scheme={scheme} />
                <TimerBar key={run} durationMs={20000} running={!paused && !over} onEnd={() => setTimeUp(true)} showClock={clock} scheme={scheme} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                  {over ? (
                    <Button primary label="Play again" onPress={restart} />
                  ) : (
                    <>
                      <Button primary label="Right answer" onPress={() => answer(true)} />
                      <Button label="Wrong answer" onPress={() => answer(false)} />
                    </>
                  )}
                </View>
              </>
            ) : (
              <Countdown key={run} scheme={scheme} onDone={() => setReady(true)} />
            )}
          </View>
        }
        controls={
          <>
            <Segmented
              label="Lives"
              value={max}
              options={[
                { value: 3, label: '3' },
                { value: 5, label: '5' },
              ]}
              onChange={(v) => {
                setMax(v);
                restart();
              }}
            />
            <Segmented
              label="Timer"
              value={paused ? 'paused' : 'running'}
              options={[
                { value: 'running', label: 'Running' },
                { value: 'paused', label: 'Paused' },
              ]}
              onChange={(v) => setPaused(v === 'paused')}
            />
            <Segmented
              label="Clock"
              value={clock ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Shown' },
                { value: 'off', label: 'Bar only' },
              ]}
              onChange={(v) => setClock(v === 'on')}
            />
            <Button label="Replay the countdown" onPress={restart} />
          </>
        }
        code={code}
      />
      <P small>
        Nothing here relies on colour alone: a lost life is an outline, a wrong round is a shorter segment, a hot streak gains a bolt. Each part has one spoken label, such as "2 of 3 lives left". The timer runs on the JavaScript clock, so it is right to within a frame or two, not to the millisecond.
      </P>
      <Install slug="game-hud" files={['game-hud.tsx', 'game-hud.logic.ts', 'theme.ts']} />
      <P small>The HUD uses Reanimated and react-native-svg only; it has no haptics.</P>
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <H2>Parts</H2>
      <Props rows={PROPS} />
      <PrevNext slug="game-hud" />
    </Page>
  );
}
