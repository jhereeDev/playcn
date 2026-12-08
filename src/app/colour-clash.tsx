import { useState } from 'react';
import { View } from 'react-native';

import { ColourClash } from '../../registry/colour-clash/colour-clash';
import type { ClashAsk, ClashResult } from '../../registry/colour-clash/colour-clash.logic';
import { Button, Code, H2, Install, Intro, jsx, P, Page, Playground, PrevNext, Props, Segmented, Stat, useRounds, useSite } from '../docs/ui';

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
  const { scheme } = useSite();
  const [limit, setLimit] = useState(3000);
  const [ask, setAsk] = useState<ClashAsk | 'mixed'>('mixed');
  const [choices, setChoices] = useState(4);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [last, setLast] = useState<ClashResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    cancel();
    setLast(null);
    set(v);
  };
  return (
    <Page title="Colour clash · playcn" description="A copy-paste Stroop colour game for React Native and Expo.">
      <Intro slug="colour-clash">A colour's name, printed in another colour's ink. Name the ink before your reading habit does. Reports right or wrong and the reaction time, with an optional time limit.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Streak" value={streak} />
              <Stat label="Best" value={best} />
              <Stat label="Last" value={last && last.correct ? `${(last.ms / 1000).toFixed(2)}s` : '–'} />
            </View>
            <View style={{ width: '100%', maxWidth: 420 }}>
              <ColourClash
                key={`${round}-${limit}-${ask}-${choices}`}
                scheme={scheme}
                timeLimitMs={limit || undefined}
                ask={ask}
                choices={choices}
                onAnswer={(r) => {
                  setLast(r);
                  setStreak((s) => {
                    const n = r.correct ? s + 1 : 0;
                    setBest((b) => Math.max(b, n));
                    return n;
                  });
                  // Keep it moving while someone plays; after a timeout, wait for Next so an idle tab does not loop.
                  if (!r.timedOut) later(r.correct ? 900 : 2200);
                }}
              />
            </View>
            <Button primary={last !== null} label={last ? 'Next' : 'Skip'} onPress={next} />
          </>
        }
        controls={
          <>
            <Segmented label="Time limit" value={limit} options={[
                { value: 0, label: 'Off' },
                { value: 3000, label: '3s' },
                { value: 5000, label: '5s' },
                { value: 8000, label: '8s' },
              ]} onChange={change(setLimit)} />
            <Segmented
              label="Ask for"
              value={ask}
              options={[
                { value: 'mixed', label: 'Mixed' },
                { value: 'ink', label: 'The ink' },
                { value: 'word', label: 'The word' },
              ]}
              onChange={change(setAsk)}
            />
            <Segmented
              label="Choices"
              value={choices}
              options={[
                { value: 2, label: '2' },
                { value: 3, label: '3' },
                { value: 4, label: '4' },
              ]}
              onChange={change(setChoices)}
            />
          </>
        }
        code={jsx('ColourClash', [['timeLimitMs', limit, 0], ['ask', ask, 'mixed'], ['choices', choices, 4]], 'onAnswer={(r) => save(r)}')}
      />
      <P small>Colour clash is a colour game: players who cannot tell the inks apart cannot play it by sight. Screen readers hear the word and the ink, an adapted version since the clash itself cannot be spoken; reaction times from it are not comparable with sighted play.</P>
      <Install slug="colour-clash" files={['colour-clash.tsx', 'colour-clash.logic.ts', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="colour-clash" />
    </Page>
  );
}
