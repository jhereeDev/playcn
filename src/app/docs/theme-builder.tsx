import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Lives, RoundDots, Score, Streak } from '../../../registry/game-hud/game-hud';
import { MemoryGrid } from '../../../registry/memory-grid/memory-grid';
import { darkTheme, lightTheme, type PlaycnTheme } from '../../../registry/memory-grid/theme';
import { accentSet, contrast, parseHex } from '../../docs/color';
import { Code, DocPage, H2, MONO, Note, P, Segmented, Stage, useRounds, useSite } from '../../docs/ui';

/** The ink every component draws on an accent fill. It is fixed in the components, so the accent must suit it. */
const INK_ON_ACCENT = '#17181A';

const SWATCHES = ['#FFC72C', '#FF9F43', '#FF7AA8', '#C792EA', '#5AA9FF', '#4FD1C5', '#4FD1A1', '#B8E04A'];

const TONES = {
  neutral: { label: 'Neutral', light: {}, dark: {} },
  warm: {
    label: 'Warm',
    light: { surface: '#FFFDF8', border: '#E6DFD1', text: '#1C1917', muted: '#655E55' },
    dark: { surface: '#292522', border: '#3D3733', text: '#F5F1EA', muted: '#A89F94' },
  },
  cool: {
    label: 'Cool',
    light: { surface: '#FBFCFE', border: '#D6DCE5', text: '#14181F', muted: '#56606E' },
    dark: { surface: '#1F2530', border: '#333C4A', text: '#EEF2F7', muted: '#98A3B3' },
  },
} as const;
type Tone = keyof typeof TONES;

const MARKS = {
  standard: { label: 'Green and red', light: {}, dark: {} },
  safe: {
    label: 'Blue and orange',
    light: { right: '#1F6FD0', wrong: '#B85000', wrongSoft: '#FBE7D6' },
    dark: { right: '#6FB1FF', wrong: '#FF9A3D', wrongSoft: '#4A2E14', onRight: '#0F1311' },
  },
} as const;
type Marks = keyof typeof MARKS;

function build(accent: string, tone: Tone, marks: Marks, scheme: 'light' | 'dark'): Partial<PlaycnTheme> {
  const base = scheme === 'dark' ? darkTheme : lightTheme;
  const surfaces: Partial<PlaycnTheme> = TONES[tone][scheme];
  return { ...surfaces, ...accentSet(accent, surfaces.surface ?? base.surface), ...MARKS[marks][scheme] };
}

const object = (name: string, theme: Partial<PlaycnTheme>) =>
  `export const ${name}: Partial<PlaycnTheme> = {\n${Object.entries(theme)
    .map(([k, v]) => `  ${k}: '${v}',`)
    .join('\n')}\n};`;

function Check({ label, ratio, need }: { label: string; ratio: number; need: number }) {
  const { t } = useSite();
  const ok = ratio >= need;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: t.muted, fontSize: 13, flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: ok ? t.right : t.wrong, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {ratio.toFixed(2)}:1 {ok ? '· passes' : `· needs ${need}:1`}
      </Text>
    </View>
  );
}

export default function ThemeBuilder() {
  const { scheme, t, panel, line } = useSite();
  const [accent, setAccent] = useState('#5AA9FF');
  const [typed, setTyped] = useState('#5AA9FF');
  const [tone, setTone] = useState<Tone>('neutral');
  const [marks, setMarks] = useState<Marks>('standard');
  const { round, later } = useRounds();

  const light = build(accent, tone, marks, 'light');
  const dark = build(accent, tone, marks, 'dark');
  const theme = scheme === 'dark' ? dark : light;
  const full = { ...(scheme === 'dark' ? darkTheme : lightTheme), ...theme };
  const pick = (hex: string) => {
    setAccent(hex);
    setTyped(hex);
  };
  const code = `import { usePlaycnScheme, type PlaycnTheme } from '@/components/playcn/theme';

${object('brandLight', light)}

${object('brandDark', dark)}

/** The theme for the current scheme. Pass it to every playcn component: <MemoryGrid theme={brand} /> */
export function useBrand() {
  return usePlaycnScheme() === 'dark' ? brandDark : brandLight;
}`;

  return (
    <DocPage slug="theme-builder">
      <P>Pick an accent, a surface tone and the right and wrong pair. The preview is live, the checks are measured, and the file at the bottom is ready to paste. It only sets the colours you changed; the rest stay at the defaults.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: 460, minWidth: 0 }}>
          <Stage>
            <View style={{ width: '100%', maxWidth: 420, gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Lives lives={2} scheme={scheme} theme={theme} />
                <Streak count={4} scheme={scheme} theme={theme} />
                <Score value={120} scheme={scheme} theme={theme} />
              </View>
              <RoundDots total={6} results={[true, true, false, true]} scheme={scheme} theme={theme} />
              <MemoryGrid key={round} scheme={scheme} theme={theme} onComplete={() => later(1600)} />
            </View>
          </Stage>
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 18, backgroundColor: panel, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: line }}>
          <View style={{ gap: 8 }}>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', fontFamily: MONO }}>Accent</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SWATCHES.map((hex) => (
                <Pressable
                  key={hex}
                  accessibilityRole="button"
                  accessibilityLabel={`Accent ${hex}`}
                  aria-pressed={accent === hex}
                  onPress={() => pick(hex)}
                  style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: hex, borderWidth: 3, borderColor: accent === hex ? t.text : 'transparent' }}
                />
              ))}
            </View>
            <TextInput
              accessibilityLabel="Accent as a hex colour"
              value={typed}
              onChangeText={(v) => {
                setTyped(v);
                const rgb = parseHex(v);
                if (rgb) setAccent(accentSet(v, '#FFFFFF').accent);
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              style={{ color: t.text, fontFamily: MONO, fontSize: 14, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: parseHex(typed) ? line : t.wrong, backgroundColor: 'transparent' }}
            />
            {parseHex(typed) ? null : <Text style={{ color: t.wrong, fontSize: 12 }}>Not a hex colour yet. Try #5AA9FF.</Text>}
          </View>
          <Segmented label="Surfaces" value={tone} onChange={setTone} options={(Object.keys(TONES) as Tone[]).map((k) => ({ value: k, label: TONES[k].label }))} />
          <Segmented label="Right and wrong" value={marks} onChange={setMarks} options={(Object.keys(MARKS) as Marks[]).map((k) => ({ value: k, label: MARKS[k].label }))} />
          <View style={{ gap: 6 }}>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', fontFamily: MONO }}>Contrast, {scheme}</Text>
            <Check label="Dark ink on the accent" ratio={contrast(INK_ON_ACCENT, full.accent)} need={4.5} />
            <Check label="Text on a surface" ratio={contrast(full.text, full.surface)} need={4.5} />
            <Check label="Muted text on a surface" ratio={contrast(full.muted, full.surface)} need={4.5} />
            <Check label="Right against a surface" ratio={contrast(full.right, full.surface)} need={3} />
            <Check label="Wrong against a surface" ratio={contrast(full.wrong, full.surface)} need={3} />
          </View>
        </View>
      </View>
      <P small>The checks are for the scheme you are looking at; switch the site's theme in the header to see the other one. Text needs 4.5:1 and shapes 3:1 (WCAG AA).</P>
      <Note label="Why the accent has to be light">Components draw dark ink on an accent fill: the label on a primary button, the number on a hot streak. That ink is fixed, so a dark accent fails the first check. Pick a lighter accent, or change the ink in your copy of the files.</Note>
      <H2>Your theme file</H2>
      <P>Save this as brand.ts next to your components and pass the result of useBrand() to each one.</P>
      <Code copy={code}>{code}</Code>
      <P small>Blue and orange is a right and wrong pair that stays apart for red-green colour blindness. Either pair is only a second signal: every component also marks right and wrong with a tick, a cross or a shape.</P>
    </DocPage>
  );
}
