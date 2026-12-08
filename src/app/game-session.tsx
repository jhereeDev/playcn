import { useState } from 'react';
import { Text, View } from 'react-native';

import { ColourClash } from '../../registry/colour-clash/colour-clash';
import { GameSession } from '../../registry/game-session/game-session';
import type { SessionSummary } from '../../registry/game-session/game-session.logic';
import { OddOneOut } from '../../registry/odd-one-out/odd-one-out';
import { WhatComesNext } from '../../registry/what-comes-next/what-comes-next';
import { Code, H2, Install, Intro, P, Page, Playground, PrevNext, Props, Segmented, useSite } from '../docs/ui';

const MIXES = {
  mix: { label: 'All three', games: ['clash', 'odd', 'next'] },
  clash: { label: 'Colour clash', games: ['clash'] },
  odd: { label: 'Odd one out', games: ['odd'] },
  next: { label: 'What comes next', games: ['next'] },
} as const;

const GAME = {
  clash: { tag: 'ColourClash', ms: 3000 },
  odd: { tag: 'OddOneOut', ms: 5000 },
  next: { tag: 'WhatComesNext', ms: 8000 },
} as const;

/** The session on screen, as code: the chosen games, the clock and how it moves on. */
function sessionCode(rounds: number, mix: keyof typeof MIXES, auto: boolean, timed: boolean) {
  const games = MIXES[mix].games;
  const limit = (g: keyof typeof GAME) => (timed ? ` timeLimitMs={${GAME[g].ms}}` : '');
  const open = `<GameSession\n  rounds={${rounds}}\n${auto ? '' : '  autoAdvance={false}\n'}  onFinish={(summary) => save(summary)}\n>\n`;
  if (games.length === 1) {
    const g = games[0];
    return `${open}  {({ key, report }) => (\n    <${GAME[g].tag}\n      key={key}\n${timed ? `      timeLimitMs={${GAME[g].ms}}\n` : ''}      onAnswer={(r) => report(r.correct, r.ms)}\n    />\n  )}\n</GameSession>`;
  }
  const lines = games.map((g, i) => {
    const el = `<${GAME[g].tag} key={key}${limit(g)} onAnswer={done} />`;
    return i < games.length - 1 ? `    if (round % ${games.length} === ${i}) return ${el};` : `    return ${el};`;
  });
  return `${open}  {({ key, round, report }) => {\n    const done = (r: { correct: boolean; ms: number }) => report(r.correct, r.ms);\n${lines.join('\n')}\n  }}\n</GameSession>`;
}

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
  const { scheme, t } = useSite();
  const [rounds, setRounds] = useState(6);
  const [mix, setMix] = useState<keyof typeof MIXES>('mix');
  const [auto, setAuto] = useState(true);
  const [timed, setTimed] = useState(true);
  const [last, setLast] = useState<SessionSummary | null>(null);
  const games = MIXES[mix].games;
  const code = sessionCode(rounds, mix, auto, timed);
  return (
    <Page title="Game session · playcn" description="Turn any playcn game into a run of rounds with progress, streak and a summary, for React Native and Expo.">
      <Intro slug="game-session">Turns any game into a run: progress, streak, auto-advance or a Next button, and a summary at the end with Play again. It works with every playcn game and with your own; pick a game per round to mix them into a warm-up.</Intro>
      <Playground
        stage={
          <View style={{ width: '100%', maxWidth: 420 }}>
            <GameSession key={`${mix}-${auto}-${timed}`} rounds={rounds} scheme={scheme} autoAdvance={auto ? undefined : false} onFinish={setLast}>
              {({ key, round, report }) => {
                const g = games[round % games.length];
                return g === 'clash' ? (
                  <ColourClash key={key} scheme={scheme} timeLimitMs={timed ? 3000 : undefined} onAnswer={(r) => report(r.correct, r.ms)} />
                ) : g === 'odd' ? (
                  <OddOneOut key={key} scheme={scheme} timeLimitMs={timed ? 5000 : undefined} onAnswer={(r) => report(r.correct, r.ms)} />
                ) : (
                  <WhatComesNext key={key} scheme={scheme} timeLimitMs={timed ? 8000 : undefined} onAnswer={(r) => report(r.correct, r.ms)} />
                );
              }}
            </GameSession>
          </View>
        }
        controls={
          <>
            <Segmented
              label="Rounds"
              value={rounds}
              options={[
                { value: 3, label: '3' },
                { value: 6, label: '6' },
                { value: 10, label: '10' },
              ]}
              onChange={setRounds}
            />
            <Segmented label="Games" value={mix} options={(Object.keys(MIXES) as (keyof typeof MIXES)[]).map((k) => ({ value: k, label: MIXES[k].label }))} onChange={setMix} />
            <Segmented
              label="Moving on"
              value={auto ? 'auto' : 'next'}
              options={[
                { value: 'auto', label: 'Automatic' },
                { value: 'next', label: 'Next button' },
              ]}
              onChange={(v) => setAuto(v === 'auto')}
            />
            <Segmented
              label="Clock"
              value={timed ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Against the clock' },
                { value: 'off', label: 'Relaxed' },
              ]}
              onChange={(v) => setTimed(v === 'on')}
            />
            {last ? (
              <Text style={{ color: t.muted, fontSize: 13 }}>
                Last run: {last.correct} of {last.rounds}, best streak {last.best}.
              </Text>
            ) : null}
          </>
        }
        code={code}
      />
      <P small>A round counts once: a second report, or one from a round that has already moved on, is ignored. Changing the rounds starts a new run.</P>
      <Install slug="game-session" files={['game-session.tsx', 'game-session.logic.ts', 'theme.ts']} />
      <P small>The session brings no games of its own: install the ones you use alongside it.</P>
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="game-session" />
    </Page>
  );
}
