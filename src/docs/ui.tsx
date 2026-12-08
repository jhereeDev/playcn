// The docs site's building blocks: the site scheme, the page frame (header, nav, footer), code blocks with copy,
// the playground (stage, controls, live code), the install steps and the props table. Docs-only; nothing here ships
// to users.

import * as Clipboard from 'expo-clipboard';
import { Link, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type PressableProps, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { usePlaycnScheme, usePlaycnTheme, type PlaycnScheme } from '../../registry/memory-grid/theme';

export const SITE = 'https://playcn.jhere.site';
export const REPO = 'https://github.com/jhereeDev/playcn';
export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' });
const NEEDS = 'react-native-reanimated react-native-worklets react-native-svg expo-haptics';
export const INK_ON_ACCENT = '#17181A';

const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@playcn": "https://playcn.jhere.site/r/{name}.json" }
}`;

export const COMPONENTS = [
  { slug: 'memory-grid', title: 'Memory grid', blurb: 'Squares light up and go dark. Tap the ones that were lit.', tag: 'Memory' },
  { slug: 'colour-clash', title: 'Colour clash', blurb: "A colour's name in another colour's ink. Name the ink before reading wins.", tag: 'Focus' },
  { slug: 'odd-one-out', title: 'Odd one out', blurb: 'One shape differs by its shape, ink or fill. Always exactly one fair answer.', tag: 'Logic' },
  { slug: 'what-comes-next', title: 'What comes next', blurb: 'Number series and shape patterns with the last one missing.', tag: 'Patterns' },
  { slug: 'quiz-card', title: 'Quiz card', blurb: 'Your question, as multiple choice or typed. Typed answers forgive small slips.', tag: 'Quiz' },
  { slug: 'quick-maths', title: 'Quick maths', blurb: 'A sum and four answers, with the near misses people really make.', tag: 'Numbers' },
  { slug: 'word-scramble', title: 'Word scramble', blurb: 'Shuffled letter tiles. Tap them back into the word.', tag: 'Words' },
  { slug: 'reaction-tap', title: 'Reaction tap', blurb: 'Wait for the signal, then tap. Measures the gap; catches a jump start.', tag: 'Reflex' },
  { slug: 'game-session', title: 'Game session', blurb: 'Any game as a run of rounds: progress, streak and a summary. Mix games into a warm-up.', tag: 'Wrapper' },
  { slug: 'game-hud', title: 'Game HUD', blurb: 'Lives, score, streak, round dots, a timer bar and a countdown. Use one or all.', tag: 'Parts' },
  { slug: 'results-screen', title: 'Results screen', blurb: 'The end of a run: a headline, stars, the numbers that matter, and Play again.', tag: 'Block' },
  { slug: 'level-picker', title: 'Level picker', blurb: 'A grid of levels: done with stars, the next one open, the rest locked.', tag: 'Block' },
  { slug: 'daily-challenge', title: 'Daily challenge', blurb: 'One short mixed run a day, the same for every player, seeded from the date.', tag: 'Block' },
] as const;
export type Slug = (typeof COMPONENTS)[number]['slug'];

export const DOCS = [
  { slug: 'getting-started', title: 'Getting started', blurb: 'What you need, the one-time setup, and your first game on screen.' },
  { slug: 'theming', title: 'Theming', blurb: 'Eleven colours restyle every component. Light, dark, or your own.' },
  { slug: 'theme-builder', title: 'Theme builder', blurb: 'Pick an accent, surfaces and a right and wrong pair. Measured contrast, and a file to paste.' },
  { slug: 'rounds', title: 'Rounds and seeds', blurb: 'A round is plain data: seed it, store it, replay it, or write your own.' },
  { slug: 'accessibility', title: 'Accessibility', blurb: 'What each game does for screen readers and colour-blind players, and what it does not do yet.' },
  { slug: 'updating', title: 'Updating', blurb: 'How to take a newer version of code you own, and what counts as a breaking change.' },
  { slug: 'changelog', title: 'Changelog', blurb: 'What changed, by date.' },
] as const;
export type DocSlug = (typeof DOCS)[number]['slug'];

// ---------- site scheme: system, light or dark, remembered on web ----------

export type SchemeChoice = 'system' | PlaycnScheme;
const STORE = 'playcn-scheme';
const SchemeContext = createContext<{ choice: SchemeChoice; scheme: PlaycnScheme; setChoice: (c: SchemeChoice) => void }>({ choice: 'system', scheme: 'light', setChoice: () => {} });

/** The saved choice on web; storage can be missing or blocked, which reads as no choice. */
function loadChoice(): SchemeChoice {
  if (Platform.OS !== 'web') return 'system';
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(STORE);
  } catch {}
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

function saveChoice(c: SchemeChoice) {
  if (Platform.OS !== 'web') return;
  try {
    if (c === 'system') window.localStorage.removeItem(STORE);
    else window.localStorage.setItem(STORE, c);
  } catch {}
}

export function SiteScheme({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<SchemeChoice>('system');
  // Read after mount, so the static HTML and the first browser render agree.
  useEffect(() => {
    setChoiceState(loadChoice());
  }, []);
  const setChoice = useCallback((c: SchemeChoice) => {
    setChoiceState(c);
    saveChoice(c);
  }, []);
  // Resolved here, once for the whole site. The system scheme is only known after mount on web, so a hook that
  // resolved it in every component would paint each newly opened page light first: a flash on every navigation.
  const system = usePlaycnScheme();
  const scheme = choice === 'system' ? system : choice;
  return <SchemeContext.Provider value={{ choice, scheme, setChoice }}>{children}</SchemeContext.Provider>;
}

/** The scheme the site is showing, its theme, and the switch. Pass `scheme` to every demo so it follows the site. */
export function useSite() {
  const { choice, scheme, setChoice } = useContext(SchemeContext);
  const t = usePlaycnTheme(undefined, scheme);
  const dark = scheme === 'dark';
  return {
    scheme,
    t,
    dark,
    choice,
    setChoice,
    // Three clear steps: the stage sits below the ground, panels above it.
    ground: dark ? '#0F1211' : '#F4F4F0',
    panel: dark ? '#181C1A' : '#FFFFFF',
    stage: dark ? '#090B0A' : '#E6E7E1',
    line: dark ? '#2B322E' : '#DCDDD6',
    // Gold as text: the accent fill is too light to read on the light ground (2:1), so text uses a darker gold.
    gold: dark ? '#F7C948' : '#7A5A00',
  };
}

export const hovered = (s: PressableStateCallbackType) => Boolean((s as PressableStateCallbackType & { hovered?: boolean }).hovered);

type Look = (s: { hovered: boolean; pressed: boolean }) => StyleProp<ViewStyle>;

/**
 * A pressable that tracks hover and press itself and takes its style as `look`. expo-router's <Link asChild> merges
 * a child's `style` as an object, which drops a style function, so links use this instead of Pressable.
 */
export function Hover({ look, children, ...rest }: Omit<PressableProps, 'style' | 'children'> & { look: Look; children: ReactNode }) {
  const [h, setH] = useState(false);
  const [p, setP] = useState(false);
  return (
    <Pressable
      {...rest}
      onHoverIn={(e) => {
        setH(true);
        rest.onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setH(false);
        rest.onHoverOut?.(e);
      }}
      onPressIn={(e) => {
        setP(true);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setP(false);
        rest.onPressOut?.(e);
      }}
      style={look({ hovered: h, pressed: p })}
    >
      {children}
    </Pressable>
  );
}

// ---------- type ----------

/** The mono, upper-case label: eyebrows, control names, stats. */
export function Eyebrow({ children, color }: { children: ReactNode; color?: string }) {
  const { t } = useSite();
  return <Text style={{ color: color ?? t.muted, fontFamily: MONO, fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' }}>{children}</Text>;
}

export function H1({ children, size = 40 }: { children: ReactNode; size?: number }) {
  const { t } = useSite();
  return (
    <Text accessibilityRole="header" aria-level={1} style={{ color: t.text, fontSize: size, lineHeight: Math.round(size * 1.12), fontWeight: '900', letterSpacing: -1 }}>
      {children}
    </Text>
  );
}

export function H2({ children }: { children: ReactNode }) {
  const { t } = useSite();
  return (
    <Text accessibilityRole="header" aria-level={2} style={{ color: t.text, fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.4, marginTop: 20 }}>
      {children}
    </Text>
  );
}

export function P({ children, small }: { children: ReactNode; small?: boolean }) {
  const { t } = useSite();
  return <Text style={{ color: t.muted, fontSize: small ? 14 : 17, lineHeight: small ? 21 : 26, maxWidth: 720 }}>{children}</Text>;
}

// ---------- controls ----------

function Copy({ text, label, compact }: { text: string; label: string; compact?: boolean }) {
  const { t } = useSite();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 1400);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={done ? 'Copied' : label}
      onPress={async () => {
        await Clipboard.setStringAsync(text);
        setDone(true);
      }}
      style={(s) => ({
        paddingHorizontal: compact ? 10 : 12,
        paddingVertical: compact ? 6 : 7,
        borderRadius: 10,
        backgroundColor: done ? t.right : t.accent,
        opacity: s.pressed ? 0.8 : 1,
        transform: [{ translateY: s.pressed ? 1 : hovered(s) ? -1 : 0 }],
      })}
    >
      <Text style={{ color: done ? t.onRight : INK_ON_ACCENT, fontWeight: '800', fontSize: 13 }}>{done ? 'Copied ✓' : 'Copy'}</Text>
    </Pressable>
  );
}

export function Code({ children, copy }: { children: string; copy?: string }) {
  const { dark } = useSite();
  return (
    <View style={{ backgroundColor: dark ? '#0B0E0C' : '#17181A', borderRadius: 16, padding: 16 }}>
      {copy ? (
        <View style={{ position: 'absolute', right: 10, top: 10, zIndex: 1 }}>
          <Copy text={copy} label="Copy code" />
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: copy ? 72 : 0 }}>
        <Text selectable style={{ color: '#E9EAE4', fontFamily: MONO, fontSize: 13, lineHeight: 20 }}>
          {children}
        </Text>
      </ScrollView>
    </View>
  );
}

/** One command on one line, with copy: the hero's install chip. */
export function Command({ text }: { text: string }) {
  const { dark, line } = useSite();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: dark ? '#0B0E0C' : '#17181A', borderRadius: 14, paddingLeft: 14, paddingRight: 8, paddingVertical: 8, borderWidth: 1, borderColor: line, alignSelf: 'stretch', maxWidth: 620 }}>
      <Text style={{ color: '#9AA39C', fontFamily: MONO, fontSize: 13 }}>$</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
        <Text selectable style={{ color: '#E9EAE4', fontFamily: MONO, fontSize: 13, lineHeight: 20 }}>
          {text}
        </Text>
      </ScrollView>
      <Copy text={text} label="Copy install command" compact />
    </View>
  );
}

export function Button({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  const { t, line } = useSite();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(s) => ({
        paddingHorizontal: 18,
        paddingVertical: 11,
        borderRadius: 14,
        borderWidth: primary ? 0 : 2,
        borderColor: hovered(s) ? t.muted : line,
        backgroundColor: primary ? t.accent : 'transparent',
        borderBottomWidth: primary ? 4 : 2,
        borderBottomColor: primary ? t.accentEdge : hovered(s) ? t.muted : line,
        transform: [{ translateY: s.pressed ? 2 : 0 }],
      })}
    >
      <Text style={{ color: primary ? INK_ON_ACCENT : t.text, fontWeight: '800', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

/** A link styled as a button; external links open in a new tab on web. */
export function LinkButton({ label, href, primary, icon }: { label: string; href: string; primary?: boolean; icon?: ReactNode }) {
  const { t, line } = useSite();
  const external = href.startsWith('http');
  return (
    <Link href={href as never} asChild {...(external ? { target: '_blank', rel: 'noopener' } : {})}>
      <Hover
        accessibilityRole="link"
        look={(s) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: primary ? t.accent : 'transparent',
          borderWidth: primary ? 0 : 2,
          borderColor: s.hovered ? t.muted : line,
          borderBottomWidth: primary ? 4 : 2,
          borderBottomColor: primary ? t.accentEdge : s.hovered ? t.muted : line,
          transform: [{ translateY: s.pressed ? 2 : s.hovered ? -1 : 0 }],
        })}
      >
        {icon}
        <Text style={{ color: primary ? INK_ON_ACCENT : t.text, fontWeight: '800', fontSize: 15 }}>{label}</Text>
      </Hover>
    </Link>
  );
}

export function Toggle({ label, a11y, on, onChange }: { label: string; a11y: string; on: boolean; onChange: (v: boolean) => void }) {
  const { t } = useSite();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={a11y} onPress={() => onChange(!on)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' }}>
      <View style={{ width: 40, height: 24, borderRadius: 12, padding: 3, backgroundColor: on ? t.right : t.border, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFF' }} />
      </View>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** aria-pressed for web; React Native's types do not list it, react-native-web passes it through. */
const PRESSED = (on: boolean) => ({ 'aria-pressed': on }) as object;

/** A row of mutually exclusive choices: the playground's main control. */
export function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { t, stage } = useSite();
  return (
    <View style={{ gap: 8 }}>
      <Eyebrow>{label}</Eyebrow>
      <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, backgroundColor: stage, borderRadius: 12, padding: 4, alignSelf: 'flex-start' }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              // Toggle buttons, not radios: a button answers Enter and Space on web with no extra key handling.
              role="button"
              {...PRESSED(on)}
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) onChange(o.value);
              }}
              style={(s) => ({
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 9,
                backgroundColor: on ? t.surface : hovered(s) ? t.surface + '80' : 'transparent',
                borderBottomWidth: on ? 2 : 0,
                borderBottomColor: t.border,
              })}
            >
              <Text style={{ color: on ? t.text : t.muted, fontWeight: on ? '800' : '600', fontSize: 13 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A number that changes: streak, score. */
export function Stat({ label, value }: { label: string; value: string | number }) {
  const { t } = useSite();
  return (
    <View style={{ alignItems: 'center', minWidth: 64 }}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Eyebrow>{label}</Eyebrow>
    </View>
  );
}

// ---------- icons ----------

export function GitHubMark({ size = 18, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path
        fill={color}
        d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"
      />
    </Svg>
  );
}

function SchemeIcon({ choice, color }: { choice: SchemeChoice; color: string }) {
  if (choice === 'dark') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path fill={color} d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" />
      </Svg>
    );
  }
  if (choice === 'light') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={4.5} fill={color} />
        <Path stroke={color} strokeWidth={2} strokeLinecap="round" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={2} fill="none" />
      <Path fill={color} d="M12 3.5a8.5 8.5 0 0 1 0 17Z" />
    </Svg>
  );
}

// ---------- page frame ----------

const NEXT_CHOICE: Record<SchemeChoice, SchemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const CHOICE_LABEL: Record<SchemeChoice, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

function Header() {
  const { t, choice, setChoice, ground, panel, line } = useSite();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  // Only read while the menu is open, which is after hydration, so the static HTML is unaffected.
  const windowHeight = useWindowDimensions().height;
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      (trigger.current as { focus?: () => void } | null)?.focus?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const icon = (s: { hovered?: boolean }) => ({ width: 36, height: 36, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: s.hovered ? t.surface : 'transparent' });
  const item = (href: string, title: string, tag?: string) => {
    const on = path === href;
    return (
      <Link key={href} href={href as never} asChild>
        <Hover
          accessibilityRole="link"
          aria-current={on ? 'page' : undefined}
          onPress={() => setOpen(false)}
          look={(st) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: on || st.hovered ? t.surface : 'transparent' })}
        >
          <Text style={{ color: t.text, fontSize: 15, fontWeight: on ? '800' : '600' }}>{title}</Text>
          {tag ? <Text style={{ color: t.muted, fontFamily: MONO, fontSize: 10, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }}>{tag}</Text> : null}
        </Hover>
      </Link>
    );
  };
  const group = (label: string) => (
    <Text style={{ color: t.muted, fontFamily: MONO, fontSize: 10, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 }}>{label}</Text>
  );
  return (
    <View style={{ backgroundColor: ground, borderBottomWidth: 1, borderBottomColor: line, zIndex: 10 }}>
      <View style={{ maxWidth: 1120, width: '100%', alignSelf: 'center', paddingHorizontal: 20, height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link href="/" asChild>
          <Hover accessibilityRole="link" accessibilityLabel="playcn home" look={() => ({ flexDirection: 'row', alignItems: 'center', gap: 10 })}>
            <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: t.accent, borderBottomWidth: 4, borderBottomColor: t.accentEdge }} />
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '900', letterSpacing: -0.4 }}>playcn</Text>
          </Hover>
        </Link>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View>
            <Pressable
              ref={trigger}
              role="button"
              aria-expanded={open}
              accessibilityLabel="Docs and components menu"
              onPress={() => setOpen((v) => !v)}
              style={(st) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: open || hovered(st) ? t.surface : 'transparent' })}
            >
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>Docs</Text>
              <Svg width={12} height={12} viewBox="0 0 12 12" style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
                <Path d="M2.5 4.5 6 8l3.5-3.5" stroke={t.muted} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
            {open ? (
              <>
                {/* Anything outside the menu closes it. Sized to cover the page from inside the header. */}
                <Pressable accessibilityLabel="Close menu" onPress={() => setOpen(false)} style={{ position: 'absolute', top: -200, left: -4000, width: 8000, height: 6000 }} />
                <View style={{ position: 'absolute', top: 44, right: -76, width: 280, maxHeight: Math.max(160, Math.min(560, windowHeight - 76)), backgroundColor: panel, borderRadius: 16, borderWidth: 1, borderColor: line, overflow: 'hidden' }}>
                  <ScrollView contentContainerStyle={{ padding: 6, gap: 2 }}>
                    {group('Guide')}
                    {DOCS.map((d) => item(`/docs/${d.slug}`, d.title))}
                    {group('Components')}
                    {COMPONENTS.map((c) => item(`/${c.slug}`, c.title, c.tag))}
                  </ScrollView>
                </View>
              </>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Colour scheme: ${CHOICE_LABEL[choice]}. Switch to ${CHOICE_LABEL[NEXT_CHOICE[choice]]}`}
            onPress={() => setChoice(NEXT_CHOICE[choice])}
            style={(st) => icon({ hovered: hovered(st) })}
          >
            <SchemeIcon choice={choice} color={t.text} />
          </Pressable>
          <Link href={REPO as never} asChild target="_blank" rel="noopener">
            <Hover accessibilityRole="link" accessibilityLabel="playcn on GitHub" look={icon}>
              <GitHubMark size={18} color={t.text} />
            </Hover>
          </Link>
        </View>
      </View>
    </View>
  );
}

function Footer() {
  const { t, line } = useSite();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: line, marginTop: 40, paddingTop: 24, paddingBottom: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
      <View style={{ gap: 6, flexShrink: 1, maxWidth: 520 }}>
        <Text style={{ color: t.text, fontWeight: '900', fontSize: 16 }}>playcn</Text>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
          Free and MIT. Built by Jheremiah Figueroa. Logic is pure TypeScript with tests; every round is plain data you can seed, store and replay.
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <Link href="/docs/getting-started" style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
          Docs
        </Link>
        <Link href="/docs/changelog" style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
          Changelog
        </Link>
        <Link href={REPO as never} target="_blank" rel="noopener" style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
          GitHub ↗
        </Link>
        <Link href={`${REPO}/blob/main/LICENSE` as never} target="_blank" rel="noopener" style={{ color: t.muted, fontSize: 14, fontWeight: '700' }}>
          MIT licence
        </Link>
      </View>
    </View>
  );
}

export function Page({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const { ground, dark } = useSite();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: ground }}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="theme-color" content={ground} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
      </Head>
      <Header />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24, gap: 16, maxWidth: 1120, width: '100%', alignSelf: 'center' }}>
        {children}
        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- component pages ----------

/** A component page's title block. */
export function Intro({ slug, children }: { slug: Slug; children: ReactNode }) {
  const c = COMPONENTS.find((x) => x.slug === slug)!;
  const { gold } = useSite();
  return (
    <View style={{ gap: 10 }}>
      <Eyebrow color={gold}>{c.tag}</Eyebrow>
      <H1>{c.title}</H1>
      <P>{children}</P>
    </View>
  );
}

/** Where a component is played. */
export function Stage({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { stage } = useSite();
  return <View style={[{ backgroundColor: stage, borderRadius: 24, paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center', gap: 18 }, style]}>{children}</View>;
}

/**
 * The demo beside its controls and the code they produce. Side by side when there is room, stacked on a phone; the
 * wrap is plain flexbox, so the static HTML and the browser lay it out the same.
 */
export function Playground({ stage, controls, code }: { stage: ReactNode; controls: ReactNode; code: string }) {
  const { panel, line } = useSite();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
      <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: 460, minWidth: 0 }}>
        <Stage>{stage}</Stage>
      </View>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 18, backgroundColor: panel, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: line }}>
        <Eyebrow>Playground</Eyebrow>
        {controls}
        <View style={{ gap: 8 }}>
          <Eyebrow>Your code</Eyebrow>
          <Code copy={code}>{code}</Code>
        </View>
      </View>
    </View>
  );
}

type Attr = [name: string, value: string | number | boolean | undefined, fallback?: string | number | boolean];

/** A component call as JSX, skipping props at their default. The last line is the callback, given whole. */
export function jsx(name: string, attrs: Attr[], callback: string) {
  const shown = attrs
    .filter(([, v, d]) => v !== undefined && v !== d)
    .map(([k, v]) => (typeof v === 'string' ? `${k}="${v}"` : v === true ? k : `${k}={${v}}`));
  return `<${name}\n${[...shown, callback].map((a) => `  ${a}\n`).join('')}/>`;
}

type PagerItem = { href: string; title: string };

function Pager({ prev, next }: { prev?: PagerItem; next?: PagerItem }) {
  const { t, line } = useSite();
  const card = (c: PagerItem, dir: 'Previous' | 'Next') => (
    <Link key={c.href} href={c.href as never} asChild>
      <Hover
        accessibilityRole="link"
        look={(s) => ({ flexGrow: 1, flexShrink: 1, flexBasis: 240, padding: 18, borderRadius: 18, borderWidth: 1, borderColor: s.hovered ? t.muted : line, gap: 4, alignItems: dir === 'Next' ? 'flex-end' : 'flex-start' })}
      >
        <Eyebrow>{dir}</Eyebrow>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{dir === 'Next' ? `${c.title} →` : `← ${c.title}`}</Text>
      </Hover>
    </Link>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 28 }}>
      {prev ? card(prev, 'Previous') : null}
      {next ? card(next, 'Next') : null}
    </View>
  );
}

export function PrevNext({ slug }: { slug: Slug }) {
  const i = COMPONENTS.findIndex((c) => c.slug === slug);
  const at = (n: number) => (COMPONENTS[n] ? { href: `/${COMPONENTS[n].slug}`, title: COMPONENTS[n].title } : undefined);
  return <Pager prev={at(i - 1)} next={at(i + 1)} />;
}

// ---------- guide pages ----------

/**
 * A guide page: the list of guides beside the text. The list sits in a column when there is room and becomes two
 * links per row above the text on a phone; plain flexbox, no breakpoint.
 */
export function DocPage({ slug, children }: { slug: DocSlug; children: ReactNode }) {
  const { t, gold } = useSite();
  const i = DOCS.findIndex((d) => d.slug === slug);
  const doc = DOCS[i];
  const at = (n: number) => (DOCS[n] ? { href: `/docs/${DOCS[n].slug}`, title: DOCS[n].title } : undefined);
  return (
    <Page title={`${doc.title} · playcn`} description={doc.blurb}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 20, alignItems: 'flex-start' }}>
        <View role="navigation" aria-label="Guide" style={{ flexBasis: 190, flexGrow: 1, flexShrink: 1, gap: 8 }}>
          <Eyebrow>Guide</Eyebrow>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {DOCS.map((d) => {
              const on = d.slug === slug;
              return (
                <Link key={d.slug} href={`/docs/${d.slug}` as never} asChild>
                  <Hover
                    accessibilityRole="link"
                    aria-current={on ? 'page' : undefined}
                    look={(s) => ({ flexBasis: 150, flexGrow: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: on || s.hovered ? t.surface : 'transparent' })}
                  >
                    <Text style={{ color: on ? t.text : t.muted, fontSize: 14, fontWeight: on ? '800' : '600' }}>{d.title}</Text>
                  </Hover>
                </Link>
              );
            })}
          </View>
        </View>
        <View style={{ flexBasis: 520, flexGrow: 6, flexShrink: 1, minWidth: 0, maxWidth: 780, gap: 16 }}>
          <View style={{ gap: 10 }}>
            <Eyebrow color={gold}>Guide</Eyebrow>
            <H1>{doc.title}</H1>
            <P>{doc.blurb}</P>
          </View>
          {children}
          <Pager prev={at(i - 1)} next={at(i + 1)} />
        </View>
      </View>
    </Page>
  );
}

/** A side note: something easy to get wrong. */
export function Note({ label = 'Note', children }: { label?: string; children: ReactNode }) {
  const { t, panel, line, gold } = useSite();
  return (
    <View style={{ backgroundColor: panel, borderRadius: 16, borderWidth: 1, borderColor: line, borderLeftWidth: 4, borderLeftColor: t.accent, padding: 14, gap: 4 }}>
      <Eyebrow color={gold}>{label}</Eyebrow>
      <Text style={{ color: t.text, fontSize: 14, lineHeight: 21 }}>{children}</Text>
    </View>
  );
}

/** Numbered steps, each a title and whatever goes under it. */
export function Steps({ steps }: { steps: { title: string; body: ReactNode }[] }) {
  const { t } = useSite();
  return (
    <View style={{ gap: 20 }}>
      {steps.map((step, n) => (
        <View key={step.title} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: INK_ON_ACCENT, fontWeight: '900', fontSize: 14 }}>{n + 1}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
            <Text style={{ color: t.text, fontSize: 17, lineHeight: 28, fontWeight: '800' }}>{step.title}</Text>
            {step.body}
          </View>
        </View>
      ))}
    </View>
  );
}

export function Install({ slug, files }: { slug: string; files: string[] }) {
  const cmd = `npx shadcn@latest add @playcn/${slug}\nnpx expo install ${NEEDS}`;
  return (
    <>
      <H2>Install</H2>
      <Code copy={cmd}>{cmd}</Code>
      <P small>
        The first line writes {files.join(', ')} to playcn/ in your components folder. The second adds the four libraries playcn components use, at the versions your Expo SDK expects; most Expo apps already have them. No Tailwind needed.
      </P>
      <P small>Already installed another playcn component? The CLI asks whether to overwrite shared files such as theme.ts. They are the same files, so either answer works, unless you edited yours.</P>
      <P small>First time using the shadcn CLI in this app? Save this as components.json in the project root:</P>
      <Code copy={COMPONENTS_JSON}>{COMPONENTS_JSON}</Code>
      <P small>The registries line is what makes the short @playcn name work. Without it, give the CLI the full address instead: {SITE}/r/{slug}.json.</P>
      <P small>Keep cssVariables set to true. With false, the CLI rewrites every string in the files as if it were Tailwind classes, which breaks the SVG shapes and icons.</P>
    </>
  );
}

export function Props({ rows }: { rows: [string, string, string][] }) {
  return (
    <>
      <H2>Props</H2>
      <Rows rows={rows} />
    </>
  );
}

/** A table of name, type (or a short second line) and meaning. */
export function Rows({ rows }: { rows: [string, string, string][] }) {
  const { t, panel, line } = useSite();
  return (
    <>
      <View style={{ backgroundColor: panel, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: line }}>
        {rows.map(([name, type, what], i) => (
          <View key={name} style={{ padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: line, flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4 }}>
            <View style={{ flexBasis: 220, flexGrow: 1, flexShrink: 1 }}>
              <Text style={{ color: t.text, fontFamily: MONO, fontSize: 14, fontWeight: '700' }}>{name}</Text>
              <Text style={{ color: t.muted, fontFamily: MONO, fontSize: 12 }}>{type}</Text>
            </View>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20, flexBasis: 340, flexGrow: 3, flexShrink: 1 }}>{what}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

/**
 * A demo's round counter with at most one pending auto-advance. `onNext` runs on every advance, timed or not. Next,
 * a reset and leaving the page all cancel it, so a stale timer never skips the round on screen.
 */
export function useRounds(onNext?: () => void) {
  const [round, setRound] = useState(0);
  const hook = useRef(onNext);
  useEffect(() => {
    hook.current = onNext;
  });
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
