import { useState } from 'react';
import { View } from 'react-native';

import { QuickMaths } from '../../registry/quick-maths/quick-maths';
import type { MathsOp, MathsResult } from '../../registry/quick-maths/quick-maths.logic';
import { Button, Code, H2, Install, Intro, jsx, P, Page, Playground, PrevNext, Props, Segmented, Stat, useRounds, useSite } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { QuickMaths } from '@/components/playcn/quick-maths';

export function Warmup() {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  return (
    <QuickMaths
      key={round}
      ops={['×', '÷']}
      timeLimitMs={5000}
      onAnswer={(r) => {
        if (r.correct) setScore((s) => s + 1);
        setTimeout(() => setRound((n) => n + 1), 900);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onAnswer', '(result) => void', 'Called once per round: correct, picked (null on timeout), answer, timedOut, and ms: from the sum appearing to the finger going down.'],
  ['timeLimitMs', 'number', 'Time to answer before it counts as a miss; shows a fuse. Default: no limit.'],
  ['ops', "('+' | '-' | '×' | '÷')[]", 'Operations to draw from. Default: all four. An empty list throws.'],
  ['max', 'number', 'The largest number in a sum: both numbers in + and −, both factors in ×, the divisor and the answer in ÷. 2 to 99, default 12.'],
  ['choices', 'number', 'How many answer buttons, 2 to 4. Default 4.'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['round', 'MathsRound', 'Play an exact round: one from createMathsRound(), or your own { a, b, op, answer, choices }. A round that does not add up throws.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system; use it in apps with a fixed look.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
];

type OpsChoice = 'all' | 'plus-minus' | 'times-divide';
const OPS: Record<OpsChoice, { ops?: MathsOp[]; code?: string }> = {
  all: {},
  'plus-minus': { ops: ['+', '-'], code: "ops={['+', '-']}" },
  'times-divide': { ops: ['×', '÷'], code: "ops={['×', '÷']}" },
};

export default function QuickMathsPage() {
  const { scheme } = useSite();
  const [limit, setLimit] = useState(5000);
  const [opsChoice, setOpsChoice] = useState<OpsChoice>('all');
  const [max, setMax] = useState(12);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [last, setLast] = useState<MathsResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    cancel();
    setLast(null);
    set(v);
  };
  const { ops, code: opsCode } = OPS[opsChoice];
  return (
    <Page title="Quick maths · playcn" description="A copy-paste mental arithmetic game for React Native and Expo.">
      <Intro slug="quick-maths">A sum and a few answers. The wrong ones are the slips people really make: off by one, off by ten, the next fact in the times table, the other operation's result. Reports right or wrong and the reaction time, with an optional time limit.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Streak" value={streak} />
              <Stat label="Best" value={best} />
              <Stat label="Last" value={last && last.correct ? `${(last.ms / 1000).toFixed(2)}s` : '–'} />
            </View>
            <View style={{ width: '100%', maxWidth: 420 }}>
              <QuickMaths
                key={`${round}-${limit}-${opsChoice}-${max}`}
                scheme={scheme}
                timeLimitMs={limit || undefined}
                ops={ops}
                max={max}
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
            <Segmented
              label="Operations"
              value={opsChoice}
              options={[
                { value: 'all', label: 'All four' },
                { value: 'plus-minus', label: '+ and −' },
                { value: 'times-divide', label: '× and ÷' },
              ]}
              onChange={change(setOpsChoice)}
            />
            <Segmented
              label="Difficulty"
              value={max}
              options={[
                { value: 5, label: 'Up to 5' },
                { value: 12, label: 'Up to 12' },
                { value: 20, label: 'Up to 20' },
              ]}
              onChange={change(setMax)}
            />
            <Segmented label="Time limit" value={limit} options={[
                { value: 0, label: 'Off' },
                { value: 3000, label: '3s' },
                { value: 5000, label: '5s' },
                { value: 8000, label: '8s' },
              ]} onChange={change(setLimit)} />
          </>
        }
        // A prop given as `true` prints its name alone, so the ops array is written out whole as the name.
        code={jsx('QuickMaths', [[opsCode ?? 'ops', opsCode ? true : undefined], ['max', max, 12], ['timeLimitMs', limit, 0]], 'onAnswer={(r) => save(r)}')}
      />
      <P small>Division always comes out whole, and taking away never goes below zero. Screen readers hear the sum in words, such as "7 times 8", and each answer button says its number.</P>
      <Install slug="quick-maths" files={['quick-maths.tsx', 'quick-maths.logic.ts', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="quick-maths" />
    </Page>
  );
}
