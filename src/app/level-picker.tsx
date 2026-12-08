import { useState } from 'react';
import { View } from 'react-native';

import { LevelPicker } from '../../registry/level-picker/level-picker';
import { nextLevel, withResult, type LevelProgress } from '../../registry/level-picker/level-picker.logic';
import { Button, Code, H2, Install, Intro, P, Page, Playground, PrevNext, Props, Rows, Segmented, useSite } from '../docs/ui';

type Unlocking = 'order' | 'ahead' | 'all';

// The page opens with two levels already played, so the stars are on show before anyone taps.
const START: LevelProgress = { 1: { stars: 3, done: true }, 2: { stars: 2, done: true } };

const USAGE = `import { useState } from 'react';
import { LevelPicker } from '@/components/playcn/level-picker';
import { withResult, type LevelProgress } from '@/components/playcn/level-picker.logic';

export function Levels() {
  // Load this from wherever you keep saves, and write it back when it changes.
  const [progress, setProgress] = useState<LevelProgress>({});
  const [playing, setPlaying] = useState<number | null>(null);

  if (playing !== null) {
    return (
      <YourGame
        level={playing}
        onFinish={(stars) => {
          setProgress((p) => withResult(p, playing, stars));
          setPlaying(null);
        }}
      />
    );
  }
  return <LevelPicker title="Levels" count={12} progress={progress} onSelect={setPlaying} />;
}`;

const PROPS: [string, string, string][] = [
  ['count', 'number', 'How many levels, 1 to 500.'],
  ['progress', 'LevelProgress', 'An object keyed by level number, starting at 1: { 1: { stars: 3, done: true } }. A level with any stars counts as done. Default: nothing done.'],
  ['onSelect', '(level) => void', 'Called with the level number when a done or open tile is pressed. Never called for a locked tile, which shakes instead on iOS and Android.'],
  ['unlock', "'order' | 'all'", "'order': a level opens when the one before it is done. 'all': every level is open. Default 'order'."],
  ['unlockAhead', 'number', 'Open this many levels after each done one, and at the start, so a player can skip a level. Default 1.'],
  ['showStars', 'boolean', 'Draw three stars on done tiles and count them beside the title. When false, a done tile shows a tick. Default true.'],
  ['tile', 'number', 'Tile size in points, 44 to 160. Tiles wrap to the width the picker is given. Default 64.'],
  ['title', 'string', 'A heading above the grid. With showStars it also shows the stars earned out of the total.'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system, for apps with a fixed look.'],
  ['haptics', 'boolean', 'A tick when a level is chosen and a buzz on a locked one, on iOS and Android. Default true.'],
  ['style', 'ViewStyle', 'Style for the outer view.'],
];

const LOGIC: [string, string, string][] = [
  ['withResult', '(progress, level, stars)', 'A new progress object with the level marked done. It keeps the best star count, so a worse replay never lowers it.'],
  ['levelStates', '(count, progress, options)', "Every level with its state ('done', 'open' or 'locked') and stars. Takes the same unlock and unlockAhead as the component."],
  ['nextLevel', '(count, progress)', 'The first level not done yet, or null when all are done. Good for a Continue button.'],
  ['totalStars', '(count, progress)', 'Stars earned across the levels.'],
  ['levelLabel', '(item, showStars)', 'The words a screen reader hears for a tile.'],
];

export default function LevelPickerPage() {
  const { scheme } = useSite();
  const [count, setCount] = useState(12);
  const [unlocking, setUnlocking] = useState<Unlocking>('order');
  const [stars, setStars] = useState(true);
  const [progress, setProgress] = useState<LevelProgress>(START);
  const [last, setLast] = useState<{ level: number; stars: number } | null>(null);

  const play = (level: number) => {
    // The demo skips the game and hands out 1 to 3 stars.
    const won = 1 + Math.floor(Math.random() * 3);
    setProgress((p) => withResult(p, level, won));
    setLast({ level, stars: won });
  };
  const next = nextLevel(count, progress);
  const code = `<LevelPicker
  title="Levels"
  count={${count}}
  progress={progress}${unlocking === 'ahead' ? '\n  unlockAhead={2}' : unlocking === 'all' ? '\n  unlock="all"' : ''}${stars ? '' : '\n  showStars={false}'}
  onSelect={(level) => {
    // The demo skips the game and hands out 1 to 3 stars.
    const stars = 1 + Math.floor(Math.random() * 3);
    setProgress((p) => withResult(p, level, stars));
  }}
/>`;

  return (
    <Page title="Level picker · playcn" description="A copy-paste level-select grid with stars and locked levels for React Native and Expo games.">
      <Intro slug="level-picker">A level-select screen to put in front of any game. Done levels show their stars, the next one to play is filled in, and the rest stay locked until the level before them is done. You pass the progress in and get the chosen level back.</Intro>
      <Playground
        stage={
          <View style={{ width: 360, maxWidth: '100%', gap: 18 }}>
            <LevelPicker title="Levels" count={count} progress={progress} unlock={unlocking === 'all' ? 'all' : undefined} unlockAhead={unlocking === 'ahead' ? 2 : undefined} showStars={stars} scheme={scheme} onSelect={play} />
            <P small>
              {last ? `Played level ${last.level}: ${last.stars} of 3 stars. ` : 'Tap an open level to play it. '}
              {next === null ? 'Every level is done.' : `Next up: level ${next}.`}
            </P>
            <View style={{ flexDirection: 'row' }}>
              <Button
                label="Reset"
                onPress={() => {
                  setProgress({});
                  setLast(null);
                }}
              />
            </View>
          </View>
        }
        controls={
          <>
            <Segmented
              label="Levels"
              value={count}
              options={[
                { value: 8, label: '8' },
                { value: 12, label: '12' },
                { value: 20, label: '20' },
              ]}
              onChange={setCount}
            />
            <Segmented
              label="Unlocking"
              value={unlocking}
              options={[
                { value: 'order', label: 'In order' },
                { value: 'ahead', label: 'Two ahead' },
                { value: 'all', label: 'All open' },
              ]}
              onChange={setUnlocking}
            />
            <Segmented
              label="Stars"
              value={stars ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'Shown' },
                { value: 'off', label: 'Hidden' },
              ]}
              onChange={(v) => setStars(v === 'on')}
            />
          </>
        }
        code={code}
      />
      <P small>
        Progress is your data. The picker stores nothing: it reads the object you pass and reports the level that was pressed. Keep that object wherever you keep saves, and it survives a restart only if you save it. A replay keeps the best star count.
      </P>
      <P small>
        {'No state relies on colour alone: done tiles carry stars or a tick, the next level a play mark, locked tiles a padlock. Each tile is a button with one spoken label, such as "Level 3, done, 2 of 3 stars" or "Level 5, locked". Locked tiles are marked disabled. On iOS and Android pressing one shakes it; on the web it is a disabled button and takes no press.'}
      </P>
      <Install slug="level-picker" files={['level-picker.tsx', 'level-picker.logic.ts', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
      <H2>Helpers</H2>
      <P small>From level-picker.logic.ts. Pure functions, so they also run outside React: in a save file migration, say.</P>
      <Rows rows={LOGIC} />
      <PrevNext slug="level-picker" />
    </Page>
  );
}
