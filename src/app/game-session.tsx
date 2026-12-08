import { useState } from 'react';
import { View } from 'react-native';

import { ColourClash } from '../../registry/colour-clash/colour-clash';
import { GameSession } from '../../registry/game-session/game-session';
import type { SessionSummary } from '../../registry/game-session/game-session.logic';
import { OddOneOut } from '../../registry/odd-one-out/odd-one-out';
import { WhatComesNext } from '../../registry/what-comes-next/what-comes-next';
import { Button, Code, H2, Install, P, Page, Props, Stage } from '../docs/ui';

const USAGE = `import { GameSession } from '@/components/playcn/game-session';
import { ColourClash } from '@/components/playcn/colour-clash';
import { OddOneOut } from '@/components/playcn/odd-one-out';

export function Warmup() {
  return (
    <GameSession rounds={10} onFinish={(s) => console.log(s.correct, s.best, s.averageMs)}>
      {({ key, round, report }) =>
        round % 2 === 0 ? (
          <ColourClash key={key} timeLimitMs={3000} onAnswer={(r) => report(r.correct, r.ms)} />
        ) : (
          <OddOneOut key={key} onAnswer={(r) => report(r.correct, r.ms)} />
        )
      }
    </GameSession>
  );
}`;

const PROPS: [string, string, string][] = [
  ['children', '({ key, round, report }) => ReactNode', 'The game for each round. Pass key as its key, pick a game by round, and call report(correct, ms?) from its answer callback.'],
  ['rounds', 'number', 'Rounds in a run, 1 to 100. Default 10. Changing it starts a new run.'],
  ['onFinish', '(summary) => void', 'Once per run: rounds, correct, best (streak), averageMs (right answers only, or null), answers.'],
  ['onRound', '(answer, state) => void', 'After each round, with the session so far. Save it to resume or sync a run.'],
  ['autoAdvance', 'false | { right, wrong }', 'Milliseconds before moving on after a right or wrong answer; false waits for Next. Default { right: 1000, wrong: 2200 }.'],
  ['renderSummary', '(summary, playAgain) => ReactNode', 'Replace the end-of-run screen.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system.'],
  ['haptics', 'boolean', 'A buzz at the end of a run on iOS and Android. Default true.'],
];

const GAMES = ['Colour clash', 'Odd one out', 'What comes next'];

export default function GameSessionPage() {
  const [rounds, setRounds] = useState(6);
  const [last, setLast] = useState<SessionSummary | null>(null);
  return (
    <Page title="Game session · playcn" description="Turn any playcn game into a run of rounds with progress, streak and a summary, for React Native and Expo.">
      <H2>Game session</H2>
      <P>Turns any game into a run: progress, streak, auto-advance or a Next button, and a summary at the end with Play again. It works with every playcn game and with your own; pick a game per round to mix them into a warm-up.</P>
      <Stage>
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center' }}>
          <GameSession rounds={rounds} onFinish={setLast}>
            {({ key, round, report }) =>
              round % 3 === 0 ? (
                <ColourClash key={key} timeLimitMs={3000} onAnswer={(r) => report(r.correct, r.ms)} />
              ) : round % 3 === 1 ? (
                <OddOneOut key={key} timeLimitMs={5000} onAnswer={(r) => report(r.correct, r.ms)} />
              ) : (
                <WhatComesNext key={key} timeLimitMs={8000} onAnswer={(r) => report(r.correct, r.ms)} />
              )
            }
          </GameSession>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[3, 6, 9].map((n) => (
            <Button key={n} label={n === rounds ? `• ${n} rounds` : `${n} rounds`} onPress={() => setRounds(n)} />
          ))}
        </View>
      </Stage>
      <P small>
        This demo rotates {GAMES.join(', ')}, each against the clock (3, 5 and 8 seconds).{last ? ` Last run: ${last.correct} of ${last.rounds}, best streak ${last.best}.` : ''} A round counts once: a second report, or one from a round that has already moved on, is ignored.
      </P>
      <Install slug="game-session" files={['game-session.tsx', 'game-session.logic.ts', 'theme.ts']} />
      <P small>The session brings no games of its own: install the ones you use alongside it.</P>
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
