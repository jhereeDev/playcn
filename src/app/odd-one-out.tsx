import { useState } from 'react';
import { Text, View } from 'react-native';

import { usePlaycnTheme } from '../../registry/memory-grid/theme';
import { OddOneOut } from '../../registry/odd-one-out/odd-one-out';
import type { OddResult } from '../../registry/odd-one-out/odd-one-out.logic';
import { Button, Code, H2, Install, P, Page, Props, Stage, Toggle, useRounds } from '../docs/ui';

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
  const t = usePlaycnTheme();
  const [six, setSix] = useState(false);
  const [streak, setStreak] = useState(0);
  const [last, setLast] = useState<OddResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  return (
    <Page title="Odd one out · playcn" description="A copy-paste odd-one-out shape game for React Native and Expo.">
      <H2>Odd one out</H2>
      <P>A row of shapes where exactly one differs from all the others, by its shape, its ink or its fill. Every other difference is dealt so it singles nobody out, so there is always one answer you can defend.</P>
      <Stage>
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 14 }}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>Streak {streak}</Text>
          <OddOneOut
            key={`${round}-${six}`}
            count={six ? 6 : 4}
            onAnswer={(r) => {
              setLast(r);
              setStreak((s) => (r.correct ? s + 1 : 0));
              later(r.correct ? 1000 : 2400);
            }}
          />
        </View>
        <Toggle
          label="Six shapes"
          a11y="Six shapes"
          on={six}
          onChange={(v) => {
            cancel();
            setLast(null);
            setSix(v);
          }}
        />
        <Button
          label={last ? 'Next' : 'Skip'}
          onPress={next}
        />
      </Stage>
      <P small>Ink is one of the three traits, so some rounds turn on colour alone. Pass traits={"{['shape', 'fill']}"} for players who cannot tell the inks apart. Screen readers hear each shape by name: "solid blue star".</P>
      <Install slug="odd-one-out" files={['odd-one-out.tsx', 'odd-one-out.logic.ts', 'glyphs.ts', 'glyph.tsx', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
