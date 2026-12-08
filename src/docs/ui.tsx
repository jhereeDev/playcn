// The docs site's building blocks: the page frame, code blocks with copy, the install steps and the props table.
// Docs-only; nothing here ships to users.

import * as Clipboard from 'expo-clipboard';
import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { usePlaycnScheme, usePlaycnTheme } from '../../registry/memory-grid/theme';

export const SITE = 'https://playcn.scalelabsai.dev';
export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, SFMono-Regular, Menlo, monospace' });
const NEEDS = 'react-native-reanimated react-native-worklets react-native-svg expo-haptics';

const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" }
}`;

export const COMPONENTS = [
  { slug: 'memory-grid', title: 'Memory grid', blurb: 'Squares light up and go dark. Tap the ones that were lit.' },
  { slug: 'colour-clash', title: 'Colour clash', blurb: "A colour's name in another colour's ink. Name the ink before reading wins." },
  { slug: 'odd-one-out', title: 'Odd one out', blurb: 'One shape differs by its shape, ink or fill. Always exactly one fair answer.' },
  { slug: 'what-comes-next', title: 'What comes next', blurb: 'Number series and shape patterns with the last one missing.' },
  { slug: 'quiz-card', title: 'Quiz card', blurb: 'Your question, as multiple choice or typed. Typed answers forgive small slips.' },
  { slug: 'game-session', title: 'Game session', blurb: 'Any game as a run of rounds: progress, streak and a summary. Mix games into a warm-up.' },
] as const;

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

export function Code({ children, copy }: { children: string; copy?: string }) {
  const dark = usePlaycnScheme() === 'dark';
  return (
    <View style={{ backgroundColor: dark ? '#0B0E0C' : '#17181A', borderRadius: 16, padding: 16 }}>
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

export function H2({ children }: { children: string }) {
  const t = usePlaycnTheme();
  return (
    <Text accessibilityRole="header" style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 12 }}>
      {children}
    </Text>
  );
}

export function P({ children, small }: { children: ReactNode; small?: boolean }) {
  const t = usePlaycnTheme();
  return <Text style={{ color: t.muted, fontSize: small ? 14 : 16, lineHeight: small ? 20 : 23 }}>{children}</Text>;
}

export function Page({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const t = usePlaycnTheme();
  const dark = usePlaycnScheme() === 'dark';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? '#141816' : '#EEEFEA' }}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
      </Head>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', rowGap: 10 }}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: t.accent, borderBottomWidth: 4, borderBottomColor: t.accentEdge }} />
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '900' }}>playcn</Text>
            </Pressable>
          </Link>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
            {COMPONENTS.map((c) => (
              <Link key={c.slug} href={`/${c.slug}`} style={{ color: t.muted, fontSize: 14, fontWeight: '700' }}>
                {c.title}
              </Link>
            ))}
          </View>
        </View>
        {children}
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 24, marginBottom: 12 }}>
          Built by ScaleLabs AI. Free and MIT. Logic is pure TypeScript with tests; every round is plain data you can seed, store and replay.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Where a component is played on its page. */
export function Stage({ children }: { children: ReactNode }) {
  const dark = usePlaycnScheme() === 'dark';
  return <View style={{ backgroundColor: dark ? '#0E1210' : '#E2E3DC', borderRadius: 24, paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center', gap: 18 }}>{children}</View>;
}

export function Button({ label, onPress }: { label: string; onPress: () => void }) {
  const t = usePlaycnTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 18, paddingVertical: 11, borderRadius: 14, borderWidth: 2, borderColor: t.border }}>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({ label, a11y, on, onChange }: { label: string; a11y: string; on: boolean; onChange: (v: boolean) => void }) {
  const t = usePlaycnTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={a11y} onPress={() => onChange(!on)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 40, height: 24, borderRadius: 12, padding: 3, backgroundColor: on ? t.right : t.border, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFF' }} />
      </View>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Install({ slug, files }: { slug: string; files: string[] }) {
  const cmd = `npx shadcn@latest add ${SITE}/r/${slug}.json\nnpx expo install ${NEEDS}`;
  return (
    <>
      <H2>Install</H2>
      <Code copy={cmd}>{cmd}</Code>
      <P small>
        The first line writes {files.join(', ')} to playcn/ in your components folder. The second adds the four libraries it uses at the versions your Expo SDK expects; most Expo apps already have them. No Tailwind needed.
      </P>
      <P small>Already installed another playcn component? The CLI asks whether to overwrite shared files such as theme.ts. They are the same files, so either answer works, unless you edited yours.</P>
      <P small>First time using the shadcn CLI in this app? Save this as components.json in the project root:</P>
      <Code copy={COMPONENTS_JSON}>{COMPONENTS_JSON}</Code>
      <P small>Keep cssVariables set to true. With false, the CLI rewrites every string in the files as if it were Tailwind classes, which breaks the SVG shapes and icons.</P>
    </>
  );
}

export function Props({ rows }: { rows: [string, string, string][] }) {
  const t = usePlaycnTheme();
  return (
    <>
      <H2>Props</H2>
      <View style={{ backgroundColor: t.surface, borderRadius: 16, overflow: 'hidden' }}>
        {rows.map(([name, type, what], i) => (
          <View key={name} style={{ padding: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: t.border }}>
            <Text style={{ color: t.text, fontFamily: MONO, fontSize: 14, fontWeight: '700' }}>
              {name} <Text style={{ color: t.muted, fontWeight: '400' }}>{type}</Text>
            </Text>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{what}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

/**
 * A demo's round counter with at most one pending auto-advance. `onNext` runs on every advance, timed or not. Next, a reset and leaving the page all cancel it,
 * so a stale timer never skips the round on screen.
 */
export function useRounds(onNext?: () => void) {
  const [round, setRound] = useState(0);
  const hook = useRef(onNext);
  hook.current = onNext;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);
  const next = useCallback(() => {
    cancel();
    hook.current?.();
    setRound((n) => n + 1);
  }, [cancel]);
  const later = useCallback(
    (ms: number) => {
      cancel();
      timer.current = setTimeout(next, ms);
    },
    [cancel, next],
  );
  return { round, next, later, cancel };
}
