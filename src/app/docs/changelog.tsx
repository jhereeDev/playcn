import { Text, View } from 'react-native';

import { DocPage, Eyebrow, H2, INK_ON_ACCENT, P, useSite } from '../../docs/ui';

type Label = 'Added' | 'Changed' | 'Fixed' | 'Breaking';
type Entry = { date: string; title: string; items: [Label, string][] };

const ENTRIES: Entry[] = [
  {
    date: '8 December 2026',
    title: 'More games, a HUD and blocks',
    items: [
      ['Added', 'Quick maths: a sum and up to four answers, with wrong choices built from common slips. Four operations, seeded, optional time limit.'],
      ['Added', 'Word scramble: letter tiles to tap back into a word, from your own list. A different word from the list with the same letters counts as right.'],
      ['Added', 'Reaction tap: wait for the signal, then tap. Reports the time, and catches a tap before the signal.'],
      ['Added', 'Game HUD: lives, score, streak badge, round dots, a timer bar that pauses and a countdown, as separate parts.'],
      ['Added', 'Blocks, whole screens to drop in: results screen, level picker and daily challenge. Daily challenge also installs the games it is built from.'],
      ['Added', 'Short install names: with one registries line in components.json, npx shadcn@latest add @playcn/memory-grid. The full address still works.'],
      ['Added', 'Theme builder: pick an accent, surfaces and a right and wrong pair, see measured contrast, copy a theme file.'],
      ['Added', 'llms.txt: the whole registry on one page for coding agents.'],
      ['Added', 'A CLI of its own on npm: npx playcn add memory-grid. It needs no components.json and writes each file exactly as published.'],
    ],
  },
  {
    date: '8 December 2026',
    title: 'First release',
    items: [
      ['Added', 'Memory grid: seeded rounds, a fuse, right, wrong and missed marking, and an untimed mode for screen readers.'],
      ['Added', 'Colour clash: name the ink or the word, your own inks, and a chance of matching pairs so the ink cannot be guessed.'],
      ['Added', 'Odd one out: one shape differs by shape, ink or fill, with exactly one defensible answer and the reason given.'],
      ['Added', 'What comes next: number series and shape patterns with near-miss choices and the rule said after.'],
      ['Added', 'Quiz card: your question as multiple choice or typed, with forgiving typed answers.'],
      ['Added', 'Game session: any game as a run of rounds with progress, a streak, auto-advance and a summary.'],
      ['Added', 'timeLimitMs on colour clash, odd one out, what comes next and quiz card. Results carry timedOut, and picked or given is null when time runs out.'],
      ['Added', 'theme and scheme props on every component, with light and dark defaults.'],
    ],
  },
];

export default function Changelog() {
  const { t, panel, line } = useSite();
  const tone = (l: Label) => (l === 'Breaking' ? { bg: t.wrong, fg: '#FFFFFF' } : l === 'Added' ? { bg: t.accent, fg: INK_ON_ACCENT } : { bg: t.surface, fg: t.text });
  return (
    <DocPage slug="changelog">
      <P>Newest first. Entries marked Breaking may need a change in your code after updating; everything else is safe to take.</P>
      {ENTRIES.map((e) => (
        <View key={e.title} style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Eyebrow>{e.date}</Eyebrow>
            <H2>{e.title}</H2>
          </View>
          <View style={{ backgroundColor: panel, borderRadius: 18, borderWidth: 1, borderColor: line, overflow: 'hidden' }}>
            {e.items.map(([label, text], i) => {
              const c = tone(label);
              return (
                <View key={text} style={{ flexDirection: 'row', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: line, alignItems: 'flex-start' }}>
                  <View style={{ backgroundColor: c.bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, minWidth: 64, alignItems: 'center' }}>
                    <Text style={{ color: c.fg, fontSize: 11, fontWeight: '800' }}>{label}</Text>
                  </View>
                  <Text style={{ color: t.text, fontSize: 14, lineHeight: 21, flex: 1 }}>{text}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </DocPage>
  );
}
