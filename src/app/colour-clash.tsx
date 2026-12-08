import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { ColourClash } from '../../registry/colour-clash/colour-clash';
import type { ClashResult } from '../../registry/colour-clash/colour-clash.logic';
import { usePlaycnTheme } from '../../registry/memory-grid/theme';
import { Button, Code, H2, Install, P, Page, Props, Stage, Toggle } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { ColourClash } from '@/components/playcn/colour-clash';

export function Warmup() {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  return (
    <ColourClash
      key={round}
      timeLimitMs={3000}
      onAnswer={(r) => {
        if (r.correct) setScore((s) => s + 1);
        setTimeout(() => setRound((n) => n + 1), 900);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onAnswer', '(result) => void', 'Called once per round: correct, picked (null on timeout), answer, timedOut, and ms: from the word appearing to the finger going down.'],
  ['timeLimitMs', 'number', 'Time to answer before it counts as a miss; shows a fuse. Default: no limit.'],
  ['ask', "'ink' | 'word' | 'mixed'", "Ask for the ink, the word, or either (70% ink). Default 'mixed'."],
  ['inks', 'string[]', 'Colour names to draw from, at least 2. Default red, blue, green, purple, orange.'],
  ['inkColors', 'Record<string, InkColor>', 'Colour per ink name: one value or { light, dark }. Required for inks outside the defaults; a missing one throws.'],
  ['choices', 'number', 'How many answer buttons, 2 up to the number of inks. Default 4.'],
  ['matchChance', 'number', 'How often word and ink agree, 0 to 1, so the ink cannot be guessed as "not the word". Default 0.2.'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['round', 'ClashRound', 'Play an exact round from createClashRound().'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system. Sets both surfaces and inks; use it in apps with a fixed look.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
];

export default function ColourClashPage() {
  const t = usePlaycnTheme();
  const [round, setRound] = useState(0);
  const [timed, setTimed] = useState(true);
  const [streak, setStreak] = useState(0);
  const [last, setLast] = useState<ClashResult | null>(null);
  // One pending auto-advance at most. Next, the toggle and leaving the page all cancel it, so a stale timer never
  // skips the round on screen.
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => {
    if (advance.current) clearTimeout(advance.current);
    advance.current = null;
  };
  useEffect(() => cancel, []);
  const next = () => {
    cancel();
    setLast(null);
    setRound((n) => n + 1);
  };
  return (
    <Page title="Colour clash · playcn" description="A copy-paste Stroop colour game for React Native and Expo.">
      <H2>Colour clash</H2>
      <P>A colour's name, printed in another colour's ink. Name the ink before your reading habit does. Reports right or wrong and the reaction time, with an optional time limit.</P>
      <Stage>
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 14 }}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>Streak {streak}</Text>
          <ColourClash
            key={`${round}-${timed}`}
            timeLimitMs={timed ? 3000 : undefined}
            onAnswer={(r) => {
              setLast(r);
              setStreak((s) => (r.correct ? s + 1 : 0));
              // Keep it moving while someone is playing; after a timeout, wait for Next so an idle tab does not loop.
              cancel();
              if (r.timedOut) return;
              advance.current = setTimeout(next, r.correct ? 900 : 2200);
            }}
          />
        </View>
        <Toggle
          label="3-second limit"
          a11y="Three-second time limit"
          on={timed}
          onChange={(v) => {
            cancel();
            setLast(null);
            setTimed(v);
          }}
        />
        <Button label={last ? 'Next' : 'Skip'} onPress={next} />
      </Stage>
      <P small>Colour clash is a colour game: players who cannot tell the inks apart cannot play it by sight. Screen readers hear the word and the ink, an adapted version since the clash itself cannot be spoken; reaction times from it are not comparable with sighted play.</P>
      <Install slug="colour-clash" files={['colour-clash.tsx', 'colour-clash.logic.ts', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
