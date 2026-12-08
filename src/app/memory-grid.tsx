import { useState } from 'react';
import { View } from 'react-native';

import { MemoryGrid } from '../../registry/memory-grid/memory-grid';
import type { MemoryResult } from '../../registry/memory-grid/memory-grid.logic';
import { Button, Code, H2, Install, Intro, jsx, Page, Playground, PrevNext, Props, Segmented, Stat, useSite } from '../docs/ui';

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
  const { scheme } = useSite();
  const [round, setRound] = useState(0);
  const [size, setSize] = useState(4);
  const [untimed, setUntimed] = useState(false);
  const [last, setLast] = useState<MemoryResult | null>(null);
  const [score, setScore] = useState({ perfect: 0, played: 0 });
  const restart = () => {
    setLast(null);
    setRound((n) => n + 1);
  };
  return (
    <Page title="Memory grid · playcn" description="A copy-paste memory grid game for React Native and Expo.">
      <Intro slug="memory-grid">Squares light up, a fuse burns down, they go dark. Tap the ones that were lit. Seeded rounds, haptics, light and dark, and a screen-reader mode.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Perfect" value={score.perfect} />
              <Stat label="Played" value={score.played} />
            </View>
            <MemoryGrid
              key={`${round}-${size}-${untimed}`}
              size={size}
              scheme={scheme}
              screenReader={untimed ? true : undefined}
              onComplete={(r) => {
                setLast(r);
                setScore((s) => ({ perfect: s.perfect + (r.correct ? 1 : 0), played: s.played + 1 }));
              }}
            />
            <Button primary={last !== null} label={last ? 'Play again' : 'New round'} onPress={restart} />
          </>
        }
        controls={
          <>
            <Segmented
              label="Grid size"
              value={size}
              options={[
                { value: 3, label: '3×3' },
                { value: 4, label: '4×4' },
                { value: 5, label: '5×5' },
                { value: 6, label: '6×6' },
              ]}
              onChange={(v) => {
                setSize(v);
                setLast(null);
              }}
            />
            <Segmented
              label="Reveal"
              value={untimed ? 'untimed' : 'timed'}
              options={[
                { value: 'timed', label: 'Default' },
                { value: 'untimed', label: 'Until hidden' },
              ]}
              onChange={(v) => {
                setUntimed(v === 'untimed');
                setLast(null);
              }}
            />
          </>
        }
        code={jsx('MemoryGrid', [['size', size, 4], ['screenReader', untimed ? true : undefined]], 'onComplete={(r) => save(r)}')}
      />
      <Install slug="memory-grid" files={['memory-grid.tsx', 'memory-grid.logic.ts', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="memory-grid" />
    </Page>
  );
}
