import { useState } from 'react';
import { Text, View } from 'react-native';

import { ResultsScreen } from '../../registry/results-screen/results-screen';
import { Code, H2, Install, Intro, P, Page, Playground, PrevNext, Props, Segmented, jsx, useSite } from '../docs/ui';

/** The demo's runs: a streak and an average time that fit each score. */
const RUNS = {
  3: { bestStreak: 2, averageMs: 1420 },
  7: { bestStreak: 4, averageMs: 980 },
  10: { bestStreak: 10, averageMs: 840 },
} as const;
type Score = keyof typeof RUNS;

const USAGE = `import { useState } from 'react';
import { Share } from 'react-native';
import { ColourClash } from '@/components/playcn/colour-clash';
import { GameSession } from '@/components/playcn/game-session';
import { ResultsScreen } from '@/components/playcn/results-screen';

// As the end of a game session. The session already buzzes when a run ends, so the screen's own buzz is off.
export function Warmup({ best, onHome }: { best: number | null; onHome: () => void }) {
  return (
    <GameSession
      rounds={10}
      renderSummary={(summary, playAgain) => (
        <ResultsScreen
          title="Colour clash"
          correct={summary.correct}
          rounds={summary.rounds}
          bestStreak={summary.best}
          averageMs={summary.averageMs}
          previousBest={best}
          haptics={false}
          onPlayAgain={playAgain}
          onShare={(text) => Share.share({ message: text })}
          onHome={onHome}
        />
      )}
    >
      {({ key, report }) => <ColourClash key={key} onAnswer={(r) => report(r.correct, r.ms)} />}
    </GameSession>
  );
}

// On its own, after any game that can count.
export function MyGame() {
  const [run, setRun] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  if (score === null) return <YourGame key={run} rounds={12} onOver={setScore} />;
  return (
    <ResultsScreen
      correct={score}
      rounds={12}
      thresholds={[0.5, 0.75, 1]}
      onPlayAgain={() => {
        setScore(null);
        setRun((n) => n + 1);
      }}
    />
  );
}`;

const LOGIC = `import { resultStats, shareText, starsFor } from '@/components/playcn/results-screen.logic';

starsFor(8, 10); // 2
starsFor(8, 10, [0.5, 0.75, 1]); // 2
resultStats({ correct: 8, rounds: 10, bestStreak: 5, averageMs: 840 });
// [{ key: 'right', label: 'Right', value: '8 of 10' }, { key: 'streak', ... '5' }, { key: 'time', ... '0.84s' }]
shareText({ correct: 8, rounds: 10, title: 'Colour clash' }); // "I got 8 of 10 in Colour clash."`;

const PROPS: [string, string, string][] = [
  ['correct, rounds', 'number', 'Rounds answered right, and rounds in the run. Whole numbers are expected; correct is held to 0..rounds, and junk counts as 0.'],
  ['onPlayAgain', '() => void', 'Called by the Play again button. Required.'],
  ['title', 'string', "The game's name: a small line above the headline, and part of the share line."],
  ['bestStreak', 'number', 'Adds a "Best streak" row. From a game session, pass summary.best.'],
  ['averageMs', 'number | null', 'Adds an "Average time" row, shown as seconds with two decimals. null or left out hides it.'],
  ['previousBest', 'number | null', 'The most the player got right before this run. If this run beats it, the "New best" badge and a "Personal best" row appear. Storing it is up to you.'],
  ['thresholds', '[one, two, three]', 'The share of the rounds needed for each star, 0 to 1. Default [0.4, 0.7, 0.9]. Any order; bad values fall back to the default.'],
  ['onShare', '(text) => void', 'Shows a second button and hands it one plain line, such as "I got 8 of 10 in Colour clash.", for the Share API.'],
  ['shareLabel', 'string', 'The share button\'s word. Default "Share".'],
  ['onHome', '() => void', 'Shows a button for leaving the game.'],
  ['homeLabel', 'string', 'The home button\'s word. Default "Home".'],
  ['children', 'ReactNode', 'Anything of your own, drawn between the stats and the buttons.'],
  ['haptics', 'boolean', 'One buzz when the screen appears with at least one star, on iOS and Android. Default true.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system.'],
  ['style', 'ViewStyle', 'A style for the outer view.'],
];

export default function ResultsScreenPage() {
  const { scheme, t } = useSite();
  const [score, setScore] = useState<Score>(7);
  const [newBest, setNewBest] = useState(true);
  const [share, setShare] = useState(true);
  const [run, setRun] = useState(0);
  const [shared, setShared] = useState<string | null>(null);
  const stats = RUNS[score];
  const previousBest = newBest ? score - 1 : undefined;
  const code = jsx(
    'ResultsScreen',
    [
      ['title', 'Colour clash'],
      ['correct', score],
      ['rounds', 10],
      ['bestStreak', stats.bestStreak],
      ['averageMs', stats.averageMs],
      ['previousBest', previousBest],
      ...(share ? ([['onShare={(text) => Share.share({ message: text })}', true]] as [string, boolean][]) : []),
    ],
    'onPlayAgain={restart}',
  );

  return (
    <Page title="Results screen · playcn" description="An end-of-run screen for React Native and Expo games: a headline, stars, the score, stat rows, a new-best badge, Play again and Share.">
      <Intro slug="results-screen">The end of a run: a headline, three stars that fill in one after another, the score, the numbers that matter, a "New best" badge, and Play again with optional Share and Home buttons. It holds no game state: pass in what the run came to, from a game session or your own game.</Intro>
      <Playground
        stage={
          <View style={{ width: '100%', maxWidth: 420 }}>
            <ResultsScreen
              key={`${score}-${newBest}-${run}`}
              title="Colour clash"
              correct={score}
              rounds={10}
              bestStreak={stats.bestStreak}
              averageMs={stats.averageMs}
              previousBest={previousBest}
              scheme={scheme}
              onPlayAgain={() => setRun((n) => n + 1)}
              onShare={share ? setShared : undefined}
            />
          </View>
        }
        controls={
          <>
            <Segmented
              label="Score"
              value={score}
              options={[
                { value: 3, label: '3 of 10' },
                { value: 7, label: '7 of 10' },
                { value: 10, label: '10 of 10' },
              ]}
              onChange={(v) => setScore(v as Score)}
            />
            <Segmented
              label="Earlier best"
              value={newBest ? 'beaten' : 'none'}
              options={[
                { value: 'beaten', label: 'Beaten' },
                { value: 'none', label: 'Not given' },
              ]}
              onChange={(v) => setNewBest(v === 'beaten')}
            />
            <Segmented
              label="Share button"
              value={share ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Shown' },
                { value: 'off', label: 'Hidden' },
              ]}
              onChange={(v) => setShare(v === 'on')}
            />
            {share && shared ? <Text style={{ color: t.muted, fontSize: 13 }}>Share was handed: "{shared}"</Text> : null}
          </>
        }
        code={code}
      />
      <P small>
        In this demo Play again replays the stars and Share only shows the line it was handed. The stars do not rely on colour: an earned one is filled, the rest are outlines, and the row is read as one label, such as "2 of 3 stars". The screen keeps no records, so a new best is only as true as the previousBest you pass. The headline bands are fixed (every round, 70%, 40%); only the stars follow thresholds.
      </P>
      <Install slug="results-screen" files={['results-screen.tsx', 'results-screen.logic.ts', 'theme.ts']} />
      <P small>The screen does not import the game session or any game: install the ones you use alongside it.</P>
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <P small>The sums are plain functions in results-screen.logic.ts, for a screen of your own:</P>
      <Code copy={LOGIC}>{LOGIC}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="results-screen" />
    </Page>
  );
}
