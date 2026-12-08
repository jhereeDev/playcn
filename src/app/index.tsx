// The docs home: what playcn is, and a card per component.

import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { usePlaycnTheme } from '../../registry/memory-grid/theme';
import { COMPONENTS, Page } from '../docs/ui';

export default function Home() {
  const t = usePlaycnTheme();
  return (
    <Page title="playcn · copy-paste games for React Native" description="Playable game and quiz components for Expo and React Native. One command copies the source into your app.">
      <Text accessibilityRole="header" style={{ color: t.text, fontSize: 38, lineHeight: 44, fontWeight: '900', letterSpacing: -0.5, marginTop: 8 }}>
        Copy-paste games for React Native.
      </Text>
      <Text style={{ color: t.muted, fontSize: 17, lineHeight: 25 }}>
        Playable, accessible game and quiz components for Expo. One command copies the source into your app. You own the code. Free and MIT.
      </Text>
      <View style={{ gap: 12, marginTop: 8 }}>
        {COMPONENTS.map((c) => (
          <Link key={c.slug} href={`/${c.slug}`} asChild>
            <Pressable accessibilityRole="link" style={{ backgroundColor: t.surface, borderRadius: 20, padding: 20, gap: 6, borderBottomWidth: 5, borderBottomColor: t.border }}>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{c.title} →</Text>
              <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{c.blurb}</Text>
            </Pressable>
          </Link>
        ))}
      </View>
      <Text style={{ color: t.muted, fontSize: 14 }}>More coming, one at a time.</Text>
    </Page>
  );
}
