import { useState } from 'react';
import { Text, View } from 'react-native';

import { DailyChallenge } from '../../registry/daily-challenge/daily-challenge';
import { withDay } from '../../registry/daily-challenge/daily-challenge.logic';
import { Button, Code, H2, Install, Intro, P, Page, Playground, PrevNext, Props, Segmented, useSite } from '../docs/ui';

const USAGE = `import { useState } from 'react';
import { DailyChallenge } from '@/components/playcn/daily-challenge';
import { withDay } from '@/components/playcn/daily-challenge.logic';

export function Daily() {
  // Load and save this list wherever you keep saves (AsyncStorage, MMKV, your server).
  const [history, setHistory] = useState<string[]>([]);
  return (
    <DailyChallenge
      history={history}
      onFinish={(summary, day) => {
        setHistory((h) => withDay(h, day));
        console.log(day, summary.correct, 'of', summary.rounds);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['history', 'string[]', "Day keys ('YYYY-MM-DD') the player has finished, from your storage. Drives the streak and closes a finished day."],
  ['onFinish', '(summary, day) => void', "Called each time a run ends, with the session summary and the day's key. Save the key with withDay(history, day)."],
  ['date', 'Date', "The day to play. Default: today on the player's calendar, read after mount."],
  ['rounds', 'number', 'Rounds in the run, 1 to 100. Default 5.'],
  ['games', "('colour-clash' | 'odd-one-out' | 'what-comes-next')[]", 'The games to mix. Default all three. They take turns in an order shuffled by the day.'],
  ['timed', 'boolean', 'Give each round a time limit: 3s, 5s and 8s by game. Default true.'],
  ['allowReplay', 'boolean', 'Let a player who finished today play it again. Default false.'],
  ['title', 'string', 'The heading. Default "Daily challenge".'],
  ['renderSummary', '(summary, playAgain) => ReactNode', 'Replace the end-of-run screen, for example with the results screen. playAgain is undefined unless allowReplay is on.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system.'],
  ['haptics', 'boolean', 'Haptics in the games and at the end of the run on iOS and Android. Default true.'],
];

export default function DailyChallengePage() {
  const { scheme, t } = useSite();
  const [rounds, setRounds] = useState(5);
  const [timed, setTimed] = useState(true);
  const [replay, setReplay] = useState(false);
  // Only a day picked by a tap is passed as a date; "today" lets the component read the clock after mount.
  const [tomorrow, setTomorrow] = useState<Date | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const code = `<DailyChallenge
  history={history}${rounds === 5 ? '' : `\n  rounds={${rounds}}`}${timed ? '' : '\n  timed={false}'}${replay ? '\n  allowReplay' : ''}
  onFinish={(summary, day) => setHistory((h) => withDay(h, day))}
/>`;
  return (
    <Page title="Daily challenge · playcn" description="A daily mixed run of playcn games for React Native and Expo, the same for every player, seeded from the date.">
      <Intro slug="daily-challenge">A whole screen: today's date, the streak, a Start button, then one short run of mixed games and a summary. The date seeds every round, so everyone who plays that calendar day gets the same run, with no server.</Intro>
      <Playground
        stage={
          <View style={{ width: '100%', maxWidth: 420 }}>
            <DailyChallenge
              key={`${rounds}-${timed}`}
              scheme={scheme}
              date={tomorrow ?? undefined}
              rounds={rounds}
              timed={timed}
              allowReplay={replay}
              history={history}
              onFinish={(_, day) => setHistory((h) => withDay(h, day))}
            />
          </View>
        }
        controls={
          <>
            <Segmented
              label="Day"
              value={tomorrow ? 'tomorrow' : 'today'}
              options={[
                { value: 'today', label: 'Today' },
                { value: 'tomorrow', label: 'Tomorrow' },
              ]}
              onChange={(v) => setTomorrow(v === 'tomorrow' ? new Date(Date.now() + 86400000) : null)}
            />
            <Segmented
              label="Rounds"
              value={rounds}
              options={[
                { value: 3, label: '3' },
                { value: 5, label: '5' },
              ]}
              onChange={setRounds}
            />
            <Segmented
              label="Clock"
              value={timed ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Against the clock' },
                { value: 'off', label: 'Relaxed' },
              ]}
              onChange={(v) => setTimed(v === 'on')}
            />
            <Segmented
              label="After finishing"
              value={replay ? 'replay' : 'closed'}
              options={[
                { value: 'closed', label: 'Closed until tomorrow' },
                { value: 'replay', label: 'Replay allowed' },
              ]}
              onChange={(v) => setReplay(v === 'replay')}
            />
            <Text style={{ color: t.muted, fontSize: 13 }}>Days finished here: {history.length ? history.join(', ') : 'none yet'}.</Text>
            <Button label="Forget those days" onPress={() => setHistory([])} />
          </>
        }
        code={code}
      />
      <P small>
        Finish today, then switch to Tomorrow: the streak carries over and the run is a different one. The block stores nothing. The list of finished days is yours to save, so a streak survives exactly as long as your storage does, and a player who changes their device clock changes their day.
      </P>
      <P small>"The same for everyone" means the same calendar date on each player's own clock. For one worldwide day, pass a date you build from UTC.</P>
      <Install slug="daily-challenge" files={['daily-challenge.tsx', 'daily-challenge.logic.ts']} />
      <P small>This block is built from other playcn components, so the same command also installs game session, colour clash, odd one out and what comes next if you do not have them.</P>
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <PrevNext slug="daily-challenge" />
    </Page>
  );
}
