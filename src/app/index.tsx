// The docs site: one page per component. v1 has one component, so this page is it.

import * as Clipboard from 'expo-clipboard';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemoryGrid } from '../../registry/memory-grid/memory-grid';
import type { MemoryResult } from '../../registry/memory-grid/memory-grid.logic';
import { usePlaycnScheme, usePlaycnTheme } from '../../registry/memory-grid/theme';

const SITE = 'https://playcn.scalelabsai.dev';
const INSTALL = `npx shadcn@latest add ${SITE}/r/memory-grid.json
npx expo install react-native-reanimated react-native-worklets react-native-svg expo-haptics`;
const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": false },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" }
}`;
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, SFMono-Regular, Menlo, monospace' });

const USAGE = `import { useState } from 'react';
import { MemoryGrid } from '@/components/playcn/memory-grid';

export function Warmup() {
  const [round, setRound] = useState(0);
  return (
    <MemoryGrid
      key={round}
      onComplete={(r) => {
        console.log(r.correct, r.right, r.missed);
        setTimeout(() => setRound((n) => n + 1), 1500);
      }}
    />
  );
}`;

const PROPS: [string, string, string][] = [
  ['onComplete', '(result) => void', 'Called once, on the last tap: correct, right, wrong, missed, picks.'],
  ['size', 'number', 'Squares per side, 2 to 8. Default 4.'],
  ['count', 'number', 'How many light up. Default 4 to 6 on 4×4, scaled to the grid.'],
  ['seed', 'number', 'Same seed, same round. Default random.'],
  ['showMs', 'number', 'Time the squares stay lit. Default 1100 + 250 per square.'],
  ['round', 'MemoryRound', 'Play an exact round from createMemoryRound().'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme. Pass lightTheme or darkTheme (from theme.ts) to pin one.'],
  ['cellSize', 'number', 'Largest cell in points; shrinks to fit. Default 68.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
  ['screenReader', 'boolean', 'Squares stay lit until the player hides them. Default: on with VoiceOver or TalkBack; off on web, so give web players a toggle.'],
];

function Copy({ text, label }: { text: string; label: string }) {
  const t = usePlaycnTheme();
  const [done, setDone] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={async () => {
        await Clipboard.setStringAsync(text);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: t.accent }}
    >
      <Text style={{ color: '#17181A', fontWeight: '800', fontSize: 13 }}>{done ? 'Copied' : 'Copy'}</Text>
    </Pressable>
  );
}

function Code({ children, copy }: { children: string; copy?: string }) {
  const dark = usePlaycnScheme() === 'dark';
  return (
    <View style={{ backgroundColor: dark ? '#0B0E0C' : '#17181A', borderRadius: 16, padding: 16, gap: 10 }}>
      {copy ? (
        <View style={{ position: 'absolute', right: 10, top: 10, zIndex: 1 }}>
          <Copy text={copy} label="Copy code" />
        </View>
      ) : null}
      <Text selectable style={{ color: '#E9EAE4', fontFamily: MONO, fontSize: 13, lineHeight: 20, paddingRight: copy ? 64 : 0 }}>
        {children}
      </Text>
    </View>
  );
}

function H2({ children }: { children: string }) {
  const t = usePlaycnTheme();
  return <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 12 }}>{children}</Text>;
}

export default function Home() {
  const t = usePlaycnTheme();
  const dark = usePlaycnScheme() === 'dark';
  const [round, setRound] = useState(0);
  const [last, setLast] = useState<MemoryResult | null>(null);
  const [untimed, setUntimed] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? '#141816' : '#EEEFEA' }}>
      <Head>
        <title>playcn · copy-paste games for React Native</title>
        <meta name="description" content="Playable game and quiz components for Expo and React Native. One command copies the source into your app." />
      </Head>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: t.accent, borderBottomWidth: 4, borderBottomColor: t.accentEdge }} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '900' }}>playcn</Text>
        </View>

        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 38, lineHeight: 44, fontWeight: '900', letterSpacing: -0.5 }}>
          Copy-paste games for React Native.
        </Text>
        <Text style={{ color: t.muted, fontSize: 17, lineHeight: 25 }}>
          Playable, accessible game and quiz components for Expo. One command copies the source into your app. You own the code. Free and MIT.
        </Text>

        <H2>Memory grid</H2>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 23 }}>
          Squares light up, a fuse burns down, they go dark. Tap the ones that were lit. Seeded rounds, haptics, light and dark, and a screen-reader mode.
        </Text>

        <View style={{ backgroundColor: dark ? '#0E1210' : '#E2E3DC', borderRadius: 24, paddingVertical: 28, paddingHorizontal: 12, alignItems: 'center', gap: 18 }}>
          <MemoryGrid key={`${round}-${untimed}`} screenReader={untimed} onComplete={setLast} />
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: untimed }}
            accessibilityLabel="Untimed reveal: squares stay lit until you hide them"
            onPress={() => {
              setLast(null);
              setUntimed((v) => !v);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <View style={{ width: 40, height: 24, borderRadius: 12, padding: 3, backgroundColor: untimed ? t.right : t.border, alignItems: untimed ? 'flex-end' : 'flex-start' }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFF' }} />
            </View>
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '600' }}>Untimed reveal (screen readers)</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLast(null);
              setRound((n) => n + 1);
            }}
            style={{ paddingHorizontal: 18, paddingVertical: 11, borderRadius: 14, borderWidth: 2, borderColor: t.border }}
          >
            <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{last ? 'Play again' : 'New round'}</Text>
          </Pressable>
        </View>

        <H2>Install</H2>
        <Code copy={INSTALL}>{INSTALL}</Code>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>
          The first line writes memory-grid.tsx, memory-grid.logic.ts and theme.ts to playcn/ in your components folder. The second adds the four libraries it uses at the versions your Expo SDK expects; most Expo apps already have them. No Tailwind needed.
        </Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>
          First time using the shadcn CLI in this app? Save this as components.json in the project root:
        </Text>
        <Code copy={COMPONENTS_JSON}>{COMPONENTS_JSON}</Code>

        <H2>Use</H2>
        <Code copy={USAGE}>{USAGE}</Code>

        <H2>Props</H2>
        <View style={{ backgroundColor: t.surface, borderRadius: 16, overflow: 'hidden' }}>
          {PROPS.map(([name, type, what], i) => (
            <View key={name} style={{ padding: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: t.border }}>
              <Text style={{ color: t.text, fontFamily: MONO, fontSize: 14, fontWeight: '700' }}>
                {name} <Text style={{ color: t.muted, fontWeight: '400' }}>{type}</Text>
              </Text>
              <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{what}</Text>
            </View>
          ))}
        </View>

        <Text style={{ color: t.muted, fontSize: 13, marginTop: 24, marginBottom: 12 }}>
          Built by ScaleLabs AI. The logic is pure TypeScript with tests; the round is plain data you can seed, store and replay.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
