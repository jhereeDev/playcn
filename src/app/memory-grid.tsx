import { useState } from 'react';

import { MemoryGrid } from '../../registry/memory-grid/memory-grid';
import type { MemoryResult } from '../../registry/memory-grid/memory-grid.logic';
import { Button, Code, H2, Install, P, Page, Props, Stage, Toggle } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { MemoryGrid } from '@/components/playcn/memory-grid';

export function Warmup() {
  const [round, setRound] = useState(0);
  return (
    <MemoryGrid
      key={round}
      onComplete={(r) => {
        console.log(r.correct, r.right, r.missed);
        setTimeout(() => setRound((n) => n + 1), 1500);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onComplete', '(result) => void', 'Called once, on the last tap: correct, right, wrong, missed, picks.'],
  ['size', 'number', 'Squares per side, 2 to 8. Default 4.'],
  ['count', 'number', 'How many light up. Default 4 to 6 on 4×4, scaled to the grid.'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['showMs', 'number', 'Time the squares stay lit. Default 1100 + 250 per square.'],
  ['round', 'MemoryRound', 'Play an exact round from createMemoryRound().'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system, for apps with a fixed look.'],
  ['cellSize', 'number', 'Largest cell in points; shrinks to fit. Default 68.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
  ['screenReader', 'boolean', 'Squares stay lit until the player hides them. Default: on with VoiceOver or TalkBack; off on web, so give web players a toggle.'],
];

export default function MemoryGridPage() {
  const [round, setRound] = useState(0);
  const [last, setLast] = useState<MemoryResult | null>(null);
  const [untimed, setUntimed] = useState(false);
  return (
    <Page title="Memory grid · playcn" description="A copy-paste memory grid game for React Native and Expo.">
      <H2>Memory grid</H2>
      <P>Squares light up, a fuse burns down, they go dark. Tap the ones that were lit. Seeded rounds, haptics, light and dark, and a screen-reader mode.</P>
      <Stage>
        <MemoryGrid key={`${round}-${untimed}`} screenReader={untimed} onComplete={setLast} />
        <Toggle
          label="Untimed reveal (screen readers)"
          a11y="Untimed reveal: squares stay lit until you hide them"
          on={untimed}
          onChange={(v) => {
            setLast(null);
            setUntimed(v);
          }}
        />
        <Button
          label={last ? 'Play again' : 'New round'}
          onPress={() => {
            setLast(null);
            setRound((n) => n + 1);
          }}
        />
      </Stage>
      <Install slug="memory-grid" files={['memory-grid.tsx', 'memory-grid.logic.ts', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
