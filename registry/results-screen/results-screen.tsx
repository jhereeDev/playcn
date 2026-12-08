// playcn · results screen. The end of a run: a headline, three stars that fill in one after another, the score,
// the numbers that matter, a "New best" badge, and Play again with optional Share and Home buttons. It holds no
// game state: pass the run's numbers in, from a game session's summary or your own game.
//
// Copy this file, results-screen.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import * as Haptics from 'expo-haptics';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { isNewBest, resultHeadline, resultStats, shareText, starsFor, starsLabel, tally, type ResultsInput } from './results-screen.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface ResultsScreenProps extends ResultsInput {
  /** Called by the Play again button. */
  onPlayAgain: () => void;
  /** Shows a second button. It gets the share line ("I got 8 of 10 in Colour clash.") to hand to the Share API. */
  onShare?: (text: string) => void;
  /** The share button's word. Default "Share". */
  shareLabel?: string;
  /** Shows a button that leaves the game. */
  onHome?: () => void;
  /** The home button's word. Default "Home". */
  homeLabel?: string;
  /** The share of the rounds needed for one, two and three stars. Default [0.4, 0.7, 0.9]. */
  thresholds?: readonly number[];
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
  scheme?: PlaycnScheme;
  /** One buzz when the screen appears with at least one star. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Anything of your own, drawn between the stats and the buttons. */
  children?: ReactNode;
}

const SPRING = { damping: 11, stiffness: 220, mass: 0.7 } as const;
const INK_ON_ACCENT = '#17181A';
const STAR = 'M12 2.8l2.84 5.76 6.36.92-4.6 4.49 1.09 6.33L12 17.31 6.31 20.3l1.09-6.33-4.6-4.49 6.36-.92z';
/** The wait before the first star fills, and between one star and the next. */
const FIRST_MS = 260;
const GAP_MS = 240;

/** A star: always an outline; an earned one fills and springs up to size after its turn in the queue. */
function Star({ earned, order, size, theme }: { earned: boolean; order: number; size: number; theme: PlaycnTheme }) {
  const t = theme;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(earned ? withDelay(FIRST_MS + order * GAP_MS, withSpring(1, SPRING)) : 0);
  }, [earned, order, fill]);
  const filled = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, fill.get())), transform: [{ scale: 0.4 + 0.6 * fill.get() }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={STAR} fill="none" stroke={t.muted} strokeWidth={1.6} strokeLinejoin="round" />
      </Svg>
      {earned ? (
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, filled]}>
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Path d={STAR} fill={t.accent} stroke={t.accentEdge} strokeWidth={1.6} strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

function Button({ label, onPress, theme, primary }: { label: string; onPress: () => void; theme: PlaycnTheme; primary?: boolean }) {
  const t = theme;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: primary ? 0 : 1,
        alignSelf: primary ? 'center' : 'auto',
        minHeight: 50,
        minWidth: primary ? 200 : 120,
        paddingHorizontal: 24,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: primary ? t.accent : t.surface,
        borderWidth: primary ? 0 : 1.5,
        borderColor: t.border,
        borderBottomWidth: pressed ? 2 : 5,
        borderBottomColor: primary ? t.accentEdge : t.border,
        transform: [{ translateY: pressed ? 3 : 0 }],
      })}
    >
      <Text style={{ color: primary ? INK_ON_ACCENT : t.text, fontSize: 17, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

export function ResultsScreen({ correct, rounds, bestStreak, averageMs, previousBest, title, onPlayAgain, onShare, shareLabel = 'Share', onHome, homeLabel = 'Home', thresholds, theme: overrides, scheme, haptics = true, style, children }: ResultsScreenProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const input: ResultsInput = { correct, rounds, bestStreak, averageMs, previousBest, title };
  const n = tally(correct, rounds);
  const stars = starsFor(correct, rounds, thresholds);
  const best = isNewBest(input);
  // The score is drawn large, so its row is left out of the list below.
  const rows = resultStats(input).filter((row) => row.key !== 'right');
  const name = typeof title === 'string' ? title.trim() : '';

  // One buzz per screen, however often the effect runs (StrictMode, Fast Refresh).
  const buzzed = useRef(false);
  useEffect(() => {
    if (buzzed.current || !haptics || stars < 1 || Platform.OS === 'web') return;
    buzzed.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [haptics, stars]);

  return (
    <Animated.View entering={FadeInDown.duration(220)} style={[{ alignSelf: 'stretch', gap: 18 }, style]}>
      <View style={{ backgroundColor: t.surface, borderRadius: 24, paddingVertical: 26, paddingHorizontal: 20, gap: 16, borderBottomWidth: 5, borderBottomColor: t.border }}>
        <View style={{ gap: 4 }}>
          {name ? <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center' }}>{name}</Text> : null}
          <Text accessibilityRole="header" style={{ color: t.text, fontSize: 28, fontWeight: '900', textAlign: 'center' }}>
            {resultHeadline(correct, rounds)}
          </Text>
        </View>
        <View accessible accessibilityRole="image" accessibilityLabel={starsLabel(stars)} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 8 }}>
          <Star earned={stars >= 1} order={0} size={46} theme={t} />
          <View style={{ marginBottom: 10 }}>
            <Star earned={stars >= 2} order={1} size={58} theme={t} />
          </View>
          <Star earned={stars >= 3} order={2} size={46} theme={t} />
        </View>
        <View accessible accessibilityRole="text" accessibilityLabel={`${n.correct} of ${n.rounds} right`} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 8 }}>
          <Text style={{ color: t.text, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{n.correct}</Text>
          <Text style={{ color: t.muted, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] }}>of {n.rounds}</Text>
        </View>
        {best ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: t.accent, borderWidth: 1.5, borderColor: t.accentEdge }}>
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path d="M12 20V5M5.5 11.5 12 5l6.5 6.5" stroke={INK_ON_ACCENT} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
            <Text style={{ color: INK_ON_ACCENT, fontSize: 14, fontWeight: '800' }}>New best</Text>
          </View>
        ) : null}
        {rows.length ? (
          <View>
            {rows.map((row) => (
              <View key={row.key} accessible accessibilityRole="text" accessibilityLabel={`${row.label}: ${row.value}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border }}>
                <Text style={{ color: t.muted, fontSize: 15, fontWeight: '700' }}>{row.label}</Text>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{row.value}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {children}
      <View style={{ gap: 12 }}>
        <Button label="Play again" onPress={onPlayAgain} theme={t} primary />
        {onShare || onHome ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {onShare ? <Button label={shareLabel} onPress={() => onShare(shareText(input))} theme={t} /> : null}
            {onHome ? <Button label={homeLabel} onPress={onHome} theme={t} /> : null}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}
