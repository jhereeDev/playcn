import { useState } from 'react';
import { View } from 'react-native';

import type { Trait } from '../../registry/odd-one-out/glyphs';
import { OddOneOut } from '../../registry/odd-one-out/odd-one-out';
import type { OddResult } from '../../registry/odd-one-out/odd-one-out.logic';
import { Button, Code, H2, Install, Intro, jsx, P, Page, Playground, PrevNext, Props, Segmented, Stat, useRounds, useSite } from '../docs/ui';

const TRAITS: Record<string, Trait[] | undefined> = { all: undefined, 'no-ink': ['shape', 'fill'], shape: ['shape'] };

const USAGE = `import { useState } from 'react';
import { OddOneOut } from '@/components/playcn/odd-one-out';

export function Spot() {
  const [round, setRound] = useState(0);
  return (
    <OddOneOut
      key={round}
      count={4}
      onAnswer={(r) => {
        console.log(r.correct, r.ms);
        setTimeout(() => setRound((n) => n + 1), 1200);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onAnswer', '(result) => void', 'Called once per round: correct, picked and answer (indexes; picked is null on a timeout), timedOut, and ms from the shapes appearing to the finger going down.'],
  ['timeLimitMs', 'number', 'Time to answer before it counts as a miss; shows a fuse. Default: no limit.'],
  ['count', 'number', 'How many shapes, 3 to 6. Default 4.'],
  ['traits', "('shape' | 'ink' | 'fill')[]", 'What may make the odd one odd. Default all three.'],
  ['shapes', 'Shape[]', 'Shapes to draw from: circle, square, triangle, diamond, star, hexagon, cross. Default all.'],
  ['inks', 'string[]', 'Ink names to draw from. Default red, blue, green, purple, orange.'],
  ['inkColors', 'Record<string, InkColor>', 'Colour per ink name: one value or { light, dark }. Required for inks outside the defaults; a missing one throws.'],
  ['prompt', 'string', 'The question. Default "Which one is the odd one out?".'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['round', 'OddRound', 'Play an exact round from createOddRound(), or one you wrote; it is checked for exactly one fair answer.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system. Sets both surfaces and inks.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
];

export default function OddOneOutPage() {
  const { scheme } = useSite();
  const [count, setCount] = useState(4);
  const [traits, setTraits] = useState<'all' | 'no-ink' | 'shape'>('all');
  const [limit, setLimit] = useState(0);
  const [streak, setStreak] = useState(0);
  const [played, setPlayed] = useState(0);
  const [last, setLast] = useState<OddResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    cancel();
    setLast(null);
    set(v);
  };
  const traitCode = TRAITS[traits] ? `{[${TRAITS[traits]!.map((x) => `'${x}'`).join(', ')}]}` : undefined;
  return (
    <Page title="Odd one out · playcn" description="A copy-paste odd-one-out shape game for React Native and Expo.">
      <Intro slug="odd-one-out">A row of shapes where exactly one differs from all the others, by its shape, its ink or its fill. Every other difference is dealt so it singles nobody out, so there is always one answer you can defend.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Streak" value={streak} />
              <Stat label="Played" value={played} />
            </View>
            <View style={{ width: '100%', maxWidth: 420 }}>
              <OddOneOut
                key={`${round}-${count}-${traits}-${limit}`}
                scheme={scheme}
                count={count}
                traits={TRAITS[traits]}
                timeLimitMs={limit || undefined}
                onAnswer={(r) => {
                  setLast(r);
                  setPlayed((n) => n + 1);
                  setStreak((s) => (r.correct ? s + 1 : 0));
                  if (!r.timedOut) later(r.correct ? 1000 : 2400);
                }}
              />
            </View>
            <Button primary={last !== null} label={last ? 'Next' : 'Skip'} onPress={next} />
          </>
        }
        controls={
          <>
            <Segmented
              label="Shapes"
              value={count}
              options={[
                { value: 3, label: '3' },
                { value: 4, label: '4' },
                { value: 6, label: '6' },
              ]}
              onChange={change(setCount)}
            />
            <Segmented
              label="Odd by"
              value={traits}
              options={[
                { value: 'all', label: 'Shape, ink or fill' },
                { value: 'no-ink', label: 'No colour' },
                { value: 'shape', label: 'Shape only' },
              ]}
              onChange={change(setTraits)}
            />
            <Segmented label="Time limit" value={limit} options={[
                { value: 0, label: 'Off' },
                { value: 3000, label: '3s' },
                { value: 5000, label: '5s' },
                { value: 8000, label: '8s' },
              ]} onChange={change(setLimit)} />
          </>
        }
        code={jsx('OddOneOut', [['count', count, 4], ['traits', traitCode], ['timeLimitMs', limit, 0]], 'onAnswer={(r) => save(r)}').replace(/traits="(.*)"/, 'traits=$1')}
      />
      <P small>Ink is one of the three traits, so some rounds turn on colour alone. Choose "No colour" (traits={"{['shape', 'fill']}"}) for players who cannot tell the inks apart. Screen readers hear each shape by name: "solid blue star".</P>
      <Install slug="odd-one-out" files={['odd-one-out.tsx', 'odd-one-out.logic.ts', 'glyphs.ts', 'glyph.tsx', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="odd-one-out" />
    </Page>
  );
}
