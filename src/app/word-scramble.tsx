import { useState } from 'react';
import { View } from 'react-native';

import { WordScramble } from '../../registry/word-scramble/word-scramble';
import { DEFAULT_WORDS, type ScrambleResult } from '../../registry/word-scramble/word-scramble.logic';
import { Button, Code, H2, Install, Intro, jsx, P, Page, Playground, PrevNext, Props, Segmented, Stat, useRounds, useSite } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { WordScramble } from '@/components/playcn/word-scramble';

export function Warmup() {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  return (
    <WordScramble
      key={round}
      words={['planet', 'rocket', 'listen', 'silent']}
      timeLimitMs={20000}
      onAnswer={(r) => {
        if (r.correct) setScore((s) => s + 1);
        setTimeout(() => setRound((n) => n + 1), 1500);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onAnswer', '(result) => void', 'Called once per round, when the last slot fills or time runs out: correct, given (the word spelled, null on timeout), answer, timedOut, and ms: from the tiles appearing to the finger going down on the last tile.'],
  ['timeLimitMs', 'number', 'Time to finish the word before it counts as a miss; shows a fuse. Default: no limit.'],
  ['words', 'string[]', 'Words to draw from. Trimmed and upper-cased; letters only, each with at least two different letters, or it throws. Default: DEFAULT_WORDS, common words of 4 to 7 letters.'],
  ['seed', 'number', 'Same seed and words, same round. Default random.'],
  ['round', 'ScrambleRound', 'Play an exact round from createScrambleRound(), or one written by hand: word, tiles (its letters in another order) and accepted.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system; use it in apps with a fixed look.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
  ['style', 'ViewStyle', 'Style for the outer view.'],
];

export default function WordScramblePage() {
  const { scheme } = useSite();
  const [limit, setLimit] = useState(20000);
  const [length, setLength] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [last, setLast] = useState<ScrambleResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    cancel();
    setLast(null);
    set(v);
  };
  return (
    <Page title="Word scramble · playcn" description="A copy-paste anagram tile game for React Native and Expo.">
      <Intro slug="word-scramble">A word's letters, shuffled onto tiles. Tap them into the slots in the right order; tap a slot to send a letter back. Reports right or wrong and the time taken, with an optional time limit.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Streak" value={streak} />
              <Stat label="Best" value={best} />
              <Stat label="Last" value={last && last.correct ? `${(last.ms / 1000).toFixed(2)}s` : '–'} />
            </View>
            <View style={{ width: '100%', maxWidth: 420 }}>
              <WordScramble
                key={`${round}-${limit}-${length}`}
                scheme={scheme}
                timeLimitMs={limit || undefined}
                words={length ? DEFAULT_WORDS.filter((w) => w.length === length) : undefined}
                onAnswer={(r) => {
                  setLast(r);
                  setStreak((s) => {
                    const n = r.correct ? s + 1 : 0;
                    setBest((b) => Math.max(b, n));
                    return n;
                  });
                  // Keep it moving while someone plays; after a timeout, wait for Next so an idle tab does not loop.
                  if (!r.timedOut) later(r.correct ? 1200 : 2600);
                }}
              />
            </View>
            <Button primary={last !== null} label={last ? 'Next' : 'Skip'} onPress={next} />
          </>
        }
        controls={
          <>
            <Segmented
              label="Word length"
              value={length}
              options={[
                { value: 0, label: 'Any' },
                { value: 4, label: '4' },
                { value: 5, label: '5' },
                { value: 6, label: '6' },
                { value: 7, label: '7' },
              ]}
              onChange={change(setLength)}
            />
            <Segmented
              label="Time limit"
              value={limit}
              options={[
                { value: 0, label: 'Off' },
                { value: 10000, label: '10s' },
                { value: 20000, label: '20s' },
                { value: 30000, label: '30s' },
              ]}
              onChange={change(setLimit)}
            />
          </>
        }
        code={jsx('WordScramble', [['timeLimitMs', limit, 0]], `${length ? `words={DEFAULT_WORDS.filter((w) => w.length === ${length})}\n  ` : ''}onAnswer={(r) => save(r)}`)}
      />
      <P small>DEFAULT_WORDS is exported from word-scramble.logic.ts. The round ends when the last slot fills, so a wrong word is a miss; the slots then show the right one. Another word from the same list that uses the same letters is right too: with LISTEN and SILENT both in words, either spelling counts. A word that is not in the list does not.</P>
      <P small>Each tile is a button labelled with its letter ("letter P"), and each slot says its position and its letter, or "empty". The result is shown in a polite live region, and announced on iOS.</P>
      <Install slug="word-scramble" files={['word-scramble.tsx', 'word-scramble.logic.ts', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="word-scramble" />
    </Page>
  );
}
