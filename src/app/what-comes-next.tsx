import { useState } from 'react';
import { Text, View } from 'react-native';

import { usePlaycnTheme } from '../../registry/memory-grid/theme';
import { WhatComesNext } from '../../registry/what-comes-next/what-comes-next';
import type { SequenceResult } from '../../registry/what-comes-next/what-comes-next.logic';
import { Button, Code, H2, Install, P, Page, Props, Stage, useRounds } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { WhatComesNext } from '@/components/playcn/what-comes-next';

export function Puzzle() {
  const [round, setRound] = useState(0);
  return (
    <WhatComesNext
      key={round}
      kind="numbers"
      onAnswer={() => setTimeout(() => setRound((n) => n + 1), 1500)}
    />
  );
}

// Or write your own:
<WhatComesNext round={{ kind: 'numbers', items: [1, 1, 2, 3, 5], options: [7, 8, 9], answer: 1, why: 'Fibonacci.' }} />`;

const PROPS: [string, string, string][] = [
  ['onAnswer', '(result) => void', 'Called once per round: correct, picked and answer (indexes into the options; picked is null on a timeout), timedOut, and ms.'],
  ['timeLimitMs', 'number', 'Time to answer before it counts as a miss; shows a fuse. Default: no limit.'],
  ['kind', "'numbers' | 'shapes' | 'mixed'", "Number series, shape patterns, or either. Default 'mixed'."],
  ['choices', 'number', 'How many choices, 2 to 4. Default 4.'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['round', 'SequenceRound', 'Play an exact round from createSequenceRound(), or your own: kind, items, options, answer (index), why.'],
  ['inkColors', 'Record<string, InkColor>', 'Colour per ink name in shape rounds you write. Required for inks outside the defaults.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system. Sets both surfaces and inks.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
];

const KINDS = ['mixed', 'numbers', 'shapes'] as const;

export default function WhatComesNextPage() {
  const t = usePlaycnTheme();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('mixed');
  const [score, setScore] = useState({ right: 0, played: 0 });
  const [last, setLast] = useState<SequenceResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  return (
    <Page title="What comes next · playcn" description="Copy-paste number series and shape pattern puzzles for React Native and Expo.">
      <H2>What comes next</H2>
      <P>A sequence with the last one missing. Numbers follow a rule: add, take away, multiply, a growing step, two steps taking turns, squares, or each the sum of the two before. Shapes repeat in a pattern. The wrong choices are near misses, and the rule is said in one line after.</P>
      <Stage>
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 14 }}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>
            {score.right} of {score.played}
          </Text>
          <WhatComesNext
            key={`${round}-${kind}`}
            kind={kind}
            onAnswer={(r) => {
              setLast(r);
              setScore((s) => ({ right: s.right + (r.correct ? 1 : 0), played: s.played + 1 }));
              later(r.correct ? 1200 : 2600);
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {KINDS.map((k) => (
            <Button
              key={k}
              label={k === kind ? `• ${k}` : k}
              onPress={() => {
                cancel();
                setLast(null);
                setKind(k);
              }}
            />
          ))}
        </View>
        <Button
          label={last ? 'Next' : 'Skip'}
          onPress={next}
        />
      </Stage>
      <P small>In shape rounds one wrong choice is the right shape in the wrong ink, so those rounds need colour; use kind="numbers" for players who cannot tell the inks apart. Screen readers hear the whole row ("3, 6, 9, 12, 15, then blank") and each choice by name.</P>
      <Install slug="what-comes-next" files={['what-comes-next.tsx', 'what-comes-next.logic.ts', 'glyphs.ts', 'glyph.tsx', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
