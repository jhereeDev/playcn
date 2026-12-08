import { useState } from 'react';
import { View } from 'react-native';

import { ReactionTap } from '../../registry/reaction-tap/reaction-tap';
import type { ReactionResult } from '../../registry/reaction-tap/reaction-tap.logic';
import { Button, Code, H2, Install, Intro, jsx, P, Page, Playground, PrevNext, Props, Segmented, Stat, useRounds, useSite } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { ReactionTap } from '@/components/playcn/reaction-tap';

export function Reflex() {
  const [round, setRound] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  return (
    <ReactionTap
      key={round}
      timeLimitMs={2000}
      onResult={(r) => {
        if (r.ms !== null) setBest((b) => (b === null ? r.ms : Math.min(b, r.ms)));
        setTimeout(() => setRound((n) => n + 1), 1600);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onResult', '(result) => void', 'Called once per round: correct, early (a tap before the signal), timedOut, and ms: from the signal to the finger going down, or null on a jump start or a timeout.'],
  ['minWaitMs', 'number', 'Shortest wait before the signal. Never below 300. Default 1200.'],
  ['maxWaitMs', 'number', 'Longest wait before the signal. Raised to minWaitMs if smaller; never above 60000. Default 3500.'],
  ['timeLimitMs', 'number', 'Time to tap after the signal before it counts as a miss. Default: no limit.'],
  ['seed', 'number', 'Same seed and wait range, same wait. Default random.'],
  ['round', 'ReactionRound', 'Play an exact round: { waitMs }, or one from createReactionRound().'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system; use it in apps with a fixed look.'],
  ['haptics', 'boolean', 'A result haptic on iOS and Android. Default true.'],
];

const RANGES = {
  short: { minWaitMs: 800, maxWaitMs: 2000 },
  normal: { minWaitMs: 1200, maxWaitMs: 3500 },
  long: { minWaitMs: 2000, maxWaitMs: 6000 },
} as const;
type Range = keyof typeof RANGES;

export default function ReactionTapPage() {
  const { scheme } = useSite();
  const [range, setRange] = useState<Range>('normal');
  const [limit, setLimit] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [early, setEarly] = useState(0);
  const [last, setLast] = useState<ReactionResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    cancel();
    setLast(null);
    set(v);
  };
  const { minWaitMs, maxWaitMs } = RANGES[range];
  return (
    <Page title="Reaction tap · playcn" description="A copy-paste reaction-time game for React Native and Expo.">
      <Intro slug="reaction-tap">One pad. Wait for the signal, then tap as fast as you can. Reports the time from the signal to your finger going down, and catches a tap that comes too soon.</Intro>
      <Playground
        stage={
          <>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <Stat label="Last" value={last && last.ms !== null ? `${last.ms} ms` : '–'} />
              <Stat label="Best" value={best !== null ? `${best} ms` : '–'} />
              <Stat label="Jump starts" value={early} />
            </View>
            <View style={{ width: '100%', maxWidth: 420 }}>
              <ReactionTap
                key={`${round}-${range}-${limit}`}
                scheme={scheme}
                minWaitMs={minWaitMs}
                maxWaitMs={maxWaitMs}
                timeLimitMs={limit || undefined}
                onResult={(r) => {
                  setLast(r);
                  const ms = r.ms;
                  if (ms !== null) setBest((b) => (b === null ? ms : Math.min(b, ms)));
                  if (r.early) setEarly((n) => n + 1);
                  // Keep it moving while someone plays; after a timeout, wait for Next so an idle tab does not loop.
                  if (!r.timedOut) later(r.correct ? 1600 : 2000);
                }}
              />
            </View>
            <Button primary={last !== null} label={last ? 'Next' : 'Skip'} onPress={next} />
          </>
        }
        controls={
          <>
            <Segmented
              label="Wait before the signal"
              value={range}
              options={[
                { value: 'short', label: '0.8–2s' },
                { value: 'normal', label: '1.2–3.5s' },
                { value: 'long', label: '2–6s' },
              ]}
              onChange={change(setRange)}
            />
            <Segmented
              label="Time limit"
              value={limit}
              options={[
                { value: 0, label: 'Off' },
                { value: 1000, label: '1s' },
                { value: 2000, label: '2s' },
              ]}
              onChange={change(setLimit)}
            />
          </>
        }
        code={jsx('ReactionTap', [['minWaitMs', minWaitMs, 1200], ['maxWaitMs', maxWaitMs, 3500], ['timeLimitMs', limit, 0]], 'onResult={(r) => save(r)}')}
      />
      <P small>The time is measured on the JavaScript thread: from the moment the signal's state is set to the moment the press-in event arrives, not from the frame reaching the screen to the finger touching the glass. Expect it to be off by a frame or two, more when the app is busy. Good for a game, not a measuring instrument. Times under 200 ms are rated lightning, under 300 quick, under 450 steady, and the rest slow.</P>
      <P small>The signal does not rely on colour: the word changes to "Tap!", the pad gains a border, and the small ring becomes a large solid disc. The pad is a button whose label follows the stage, and the signal is announced to screen readers; a screen reader speaks it with a delay, so reaction times with one on are not comparable with sighted play.</P>
      <Install slug="reaction-tap" files={['reaction-tap.tsx', 'reaction-tap.logic.ts', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="reaction-tap" />
    </Page>
  );
}
