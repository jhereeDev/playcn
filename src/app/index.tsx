// The docs home: what playcn is, a warm-up to play straight away, the components with live previews, and why.

import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { ColourClash } from '../../registry/colour-clash/colour-clash';
import { GameSession } from '../../registry/game-session/game-session';
import type { SessionSummary } from '../../registry/game-session/game-session.logic';
import { OddOneOut } from '../../registry/odd-one-out/odd-one-out';
import { WhatComesNext } from '../../registry/what-comes-next/what-comes-next';
import { PREVIEWS } from '../docs/previews';
import { COMPONENTS, Command, Eyebrow, GitHubMark, H1, H2, Hover, INK_ON_ACCENT as INK, LinkButton, P, Page, REPO, useSite } from '../docs/ui';

const FEATURES = [
  { label: 'You own it', title: 'Source, not a dependency', body: 'One command copies the files into your app. Change anything; there is no package to update or fork.' },
  { label: 'Fair rounds', title: 'Pure, seeded logic', body: 'Every round is plain data from a tested generator. Seed it, store it, replay it, or write your own.' },
  { label: 'Everyone', title: 'Accessible by default', body: 'Screen-reader labels and announcements, ticks and crosses as well as colour, and modes for colour-blind players.' },
  { label: 'Feel', title: 'Haptics, motion, dark mode', body: 'Springy taps on Reanimated, haptics on iOS and Android, and light and dark themes you can override.' },
];

function WarmUp() {
  const { t, scheme, panel, line } = useSite();
  const [last, setLast] = useState<SessionSummary | null>(null);
  return (
    <View style={{ backgroundColor: panel, borderRadius: 28, padding: 18, gap: 14, borderWidth: 1, borderColor: line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Eyebrow>Try it · 5-round warm-up</Eyebrow>
        {last ? <Eyebrow>Best streak {last.best}</Eyebrow> : null}
      </View>
      <GameSession rounds={5} scheme={scheme} onFinish={setLast}>
        {({ key, round, report }) =>
          round % 3 === 0 ? (
            <ColourClash key={key} scheme={scheme} timeLimitMs={4000} onAnswer={(r) => report(r.correct, r.ms)} />
          ) : round % 3 === 1 ? (
            <OddOneOut key={key} scheme={scheme} timeLimitMs={6000} onAnswer={(r) => report(r.correct, r.ms)} />
          ) : (
            <WhatComesNext key={key} scheme={scheme} timeLimitMs={9000} onAnswer={(r) => report(r.correct, r.ms)} />
          )
        }
      </GameSession>
      <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>Three playcn games inside one game session. Each is a single component.</Text>
    </View>
  );
}

function Card({ slug, title, blurb, tag }: (typeof COMPONENTS)[number]) {
  const { t, panel, line, stage } = useSite();
  const Preview = PREVIEWS[slug];
  return (
    <Link href={`/${slug}`} asChild>
      <Hover
        accessibilityRole="link"
        accessibilityLabel={`${title}: ${blurb}`}
        look={(s) => ({
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 300,
          minWidth: 0,
          backgroundColor: panel,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: s.hovered ? t.accent : line,
          overflow: 'hidden',
          transform: [{ translateY: s.pressed ? 0 : s.hovered ? -3 : 0 }],
        })}
      >
        <View style={{ height: 150, backgroundColor: stage, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Preview />
        </View>
        <View style={{ padding: 18, gap: 6 }}>
          <Eyebrow>{tag}</Eyebrow>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{title} →</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{blurb}</Text>
        </View>
      </Hover>
    </Link>
  );
}

export default function Home() {
  const { t, panel, line, gold } = useSite();
  return (
    <Page title="playcn · copy-paste games for React Native" description="Playable game and quiz components for Expo and React Native. One command copies the source into your app.">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 32, alignItems: 'center', paddingBottom: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, gap: 18 }}>
          <View style={{ flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: line, backgroundColor: panel }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.right }} />
            <Text style={{ color: t.muted, fontSize: 13, fontWeight: '700' }}>{COMPONENTS.length} components · free and MIT</Text>
          </View>
          <H1 size={48}>Copy-paste games for React Native.</H1>
          <P>
            Playable, accessible game and quiz components for Expo. One command copies the source into your app, shadcn-style. You own the code; no package to install, no Tailwind needed.
          </P>
          <Command text="npx shadcn@latest add @playcn/memory-grid" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <LinkButton primary label="Browse components" href="/memory-grid" />
            <LinkButton label="Star on GitHub" href={REPO} icon={<GitHubMark size={16} color={t.text} />} />
          </View>
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 380, minWidth: 0, maxWidth: 480, alignSelf: 'center', width: '100%' }}>
          <WarmUp />
        </View>
      </View>

      <H2>Components</H2>
      <P small>Tap one to play it, tune it in the playground, and copy the code.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {COMPONENTS.map((c) => (
          <Card key={c.slug} {...c} />
        ))}
      </View>

      <H2>Why playcn</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {FEATURES.map((f) => (
          <View key={f.label} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 230, minWidth: 0, padding: 20, borderRadius: 20, borderWidth: 1, borderColor: line, gap: 8 }}>
            <Eyebrow color={gold}>{f.label}</Eyebrow>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{f.title}</Text>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21 }}>{f.body}</Text>
          </View>
        ))}
      </View>

      <View style={{ marginTop: 28, padding: 28, borderRadius: 28, backgroundColor: t.accent, borderBottomWidth: 6, borderBottomColor: t.accentEdge, gap: 12, alignItems: 'flex-start' }}>
        <Eyebrow color={INK}>Under a minute</Eyebrow>
        <Text style={{ color: INK, fontSize: 28, lineHeight: 34, fontWeight: '900', letterSpacing: -0.5 }}>Pick a game, copy one command, ship it.</Text>
        <Text style={{ color: INK, fontSize: 15, lineHeight: 22, maxWidth: 620 }}>Every page lists the files it writes and the four libraries it needs. Most Expo apps already have them.</Text>
        <Link href="/memory-grid" asChild>
          <Hover accessibilityRole="link" look={(s) => ({ marginTop: 4, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 14, backgroundColor: INK, transform: [{ translateY: s.pressed ? 2 : s.hovered ? -1 : 0 }] })}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Start with the memory grid →</Text>
          </Hover>
        </Link>
      </View>
    </Page>
  );
}
