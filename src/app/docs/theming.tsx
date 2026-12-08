import { useState } from 'react';

import { MemoryGrid } from '../../../registry/memory-grid/memory-grid';
import { Code, DocPage, H2, Note, P, Playground, Rows, Segmented, useRounds, useSite } from '../../docs/ui';

const ACCENTS = {
  gold: null,
  sky: { accent: '#5AA9FF', accentEdge: '#2E7FD6', soft: { light: '#DCEBFF', dark: '#16304D' } },
  mint: { accent: '#4FD1A1', accentEdge: '#2A9E75', soft: { light: '#D9F5EA', dark: '#143A2E' } },
  rose: { accent: '#FF7AA8', accentEdge: '#D94F80', soft: { light: '#FFE0EB', dark: '#4A1C2C' } },
} as const;
type Accent = keyof typeof ACCENTS;

const KEYS: [string, string, string][] = [
  ['surface', '#FFFFFF · #212724', 'Raised surfaces: a cell or a button at rest.'],
  ['border', '#DCDDD5 · #343B37', 'The lower edge of a raised surface, and grid lines.'],
  ['text', '#17181A · #F2F3EE', 'Main text.'],
  ['muted', '#5A5F66 · #9BA6A0', 'Secondary text.'],
  ['accent', '#FFC72C · #FFC72C', 'The thing to look at: a lit cell, progress, the fuse.'],
  ['accentEdge', '#D99E00 · #B88500', 'The lower edge of an accent fill.'],
  ['accentSoft', '#FFF1BF · #4A3D12', 'A soft wash of the accent: a missed cell.'],
  ['right', '#1F8A4C · #3DBE72', 'Right answers.'],
  ['wrong', '#C7321F · #FF6B57', 'Wrong answers.'],
  ['wrongSoft', '#FCE4DF · #4A231D', 'A soft wash of wrong.'],
  ['onRight', '#FFFFFF · #0F1311', 'Ticks and icons drawn on a right fill.'],
];

const FIXED = `// An app that is always light
<ColourClash scheme="light" onAnswer={save} />`;

const BRAND = `import type { PlaycnTheme } from '@/components/playcn/theme';

export const brand: Partial<PlaycnTheme> = {
  accent: '#5AA9FF',
  accentEdge: '#2E7FD6',
  accentSoft: '#DCEBFF',
};

<>
  <MemoryGrid theme={brand} onComplete={save} />
  <QuizCard theme={brand} question={q} onAnswer={save} />
</>`;

const INKS = `<ColourClash
  inks={['teal', 'coral', 'navy']}
  inkColors={{
    teal: { light: '#0F8B8D', dark: '#4FD1C5' },
    coral: '#FF6B57',
    navy: { light: '#1F3A93', dark: '#8FA8FF' },
  }}
  onAnswer={save}
/>`;

export default function Theming() {
  const { scheme } = useSite();
  const [accent, setAccent] = useState<Accent>('sky');
  const { round, later } = useRounds();
  const a = ACCENTS[accent];
  const theme = a ? { accent: a.accent, accentEdge: a.accentEdge, accentSoft: a.soft[scheme] } : undefined;
  const code = theme
    ? `<MemoryGrid\n  theme={{\n    accent: '${theme.accent}',\n    accentEdge: '${theme.accentEdge}',\n    accentSoft: '${theme.accentSoft}',\n  }}\n  onComplete={(r) => save(r)}\n/>`
    : `<MemoryGrid\n  onComplete={(r) => save(r)}\n/>`;
  return (
    <DocPage slug="theming">
      <P>
        Every component reads its colours from one object, PlaycnTheme, in theme.ts. Pass a few colours through the theme prop and they are laid over the light or dark defaults. Try it:
      </P>
      <Playground
        stage={<MemoryGrid key={round} scheme={scheme} theme={theme} onComplete={() => later(1600)} />}
        controls={
          <Segmented
            label="Accent"
            value={accent}
            onChange={setAccent}
            options={[
              { value: 'gold', label: 'Default' },
              { value: 'sky', label: 'Sky' },
              { value: 'mint', label: 'Mint' },
              { value: 'rose', label: 'Rose' },
            ]}
          />
        }
        code={code}
      />
      <P small>accentSoft is a wash, so it differs between light and dark. Switch the site's theme in the header and the code above follows.</P>
      <H2>The eleven colours</H2>
      <P>The second line of each row is the default: light, then dark.</P>
      <Rows rows={KEYS} />
      <H2>Light and dark</H2>
      <P>
        Components follow the system setting. An app with one fixed look should pass scheme, which pins both the surfaces and the inks the games pick, so nothing is drawn for the wrong background.
      </P>
      <Code copy={FIXED}>{FIXED}</Code>
      <Note label="On web">The first render is always light and the system scheme applies right after mount, because a statically rendered page cannot know the visitor's setting. Pass scheme if your site has its own switch.</Note>
      <H2>One theme for the whole app</H2>
      <P>Keep the overrides in one place and pass the same object to every component.</P>
      <Code copy={BRAND}>{BRAND}</Code>
      <P small>Or edit lightTheme and darkTheme in your copy of theme.ts: it is your file. If you do, answer no when the CLI later asks to overwrite it.</P>
      <H2>Inks</H2>
      <P>
        Colour clash and the shape games draw with named inks: red, blue, green, purple and orange by default. Add your own with inkColors, as one colour or a light and dark pair. An ink without a colour throws an error that names it.
      </P>
      <Code copy={INKS}>{INKS}</Code>
      <Note label="Right and wrong">Neither relies on colour alone. Each also gets a tick, a cross or a border, so a theme with similar right and wrong colours still reads.</Note>
    </DocPage>
  );
}
