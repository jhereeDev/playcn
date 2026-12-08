// playcn · level picker. A level-select screen to put in front of any game: a wrapping grid of square tiles. Done
// levels show their stars, the next level to play is filled with the accent, locked levels show a padlock. It
// holds no progress of its own: you pass the progress in and get the chosen level back.
//
// Copy this file, level-picker.logic.ts and theme.ts into the same folder. Needs react-native-reanimated (with
// react-native-worklets), react-native-svg and expo-haptics. MIT licence, https://playcn.jhere.site

import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { MAX_STARS, levelCount, levelLabel, levelStates, nextLevel, totalStars, type LevelItem, type LevelOptions, type LevelProgress } from './level-picker.logic';
import { usePlaycnTheme, type PlaycnScheme, type PlaycnTheme } from './theme';

export interface LevelPickerProps extends LevelOptions {
  /** How many levels, 1 to 500. */
  count: number;
  /** Stars and done flags keyed by level number. Your data: the picker only reads it. */
  progress?: LevelProgress;
  /** Called with the level number when a done or open tile is pressed. Never called for a locked one. */
  onSelect?: (level: number) => void;
  /** Draw the stars on done tiles and count them beside the title. Default true. */
  showStars?: boolean;
  /** Tile size in points, 44 to 160. Tiles wrap to the width the picker is given. Default 64. */
  tile?: number;
  /** A heading above the grid. With `showStars` it also shows the stars earned out of the total. */
  title?: string;
  /** Colours laid over the light or dark theme. */
  theme?: Partial<PlaycnTheme>;
  /** Pin 'light' or 'dark' instead of following the system. */
  scheme?: PlaycnScheme;
  /** A tick when a level is chosen and a buzz on a locked one. Default true. Ignored on web. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;
const GAP = 10;
const INK_ON_ACCENT = '#17181A';
const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';
const LOCK_BODY = 'M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11z';
const LOCK_SHACKLE = 'M8 11V8a4 4 0 0 1 8 0v3';
const PLAY = 'M8.5 5.5v13l10.5-6.5z';
const TICK = 'M5 12.5l4.5 4.5L19 7.5';

function Star({ earned, size, theme }: { earned: boolean; size: number; theme: PlaycnTheme }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={STAR} fill={earned ? theme.accent : 'none'} stroke={earned ? theme.accentEdge : theme.muted} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

function Padlock({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={LOCK_SHACKLE} stroke={color} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d={LOCK_BODY} fill={color} />
    </Svg>
  );
}

function Glyph({ kind, size, color }: { kind: 'play' | 'tick'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'play' ? <Path d={PLAY} fill={color} /> : <Path d={TICK} stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
    </Svg>
  );
}

/**
 * One level. Each state has its own shape as well as its own colour: stars (or a tick) for done, a play mark for
 * the next level, a bare number for other open levels, a padlock for locked.
 */
function Tile({ item, next, size, showStars, theme, onPress }: { item: LevelItem; next: boolean; size: number; showStars: boolean; theme: PlaycnTheme; onPress: () => void }) {
  const t = theme;
  const locked = item.state === 'locked';
  const done = item.state === 'done';
  const sink = useSharedValue(1);
  const pop = useSharedValue(1);
  const x = useSharedValue(0);

  // A tile pops when it changes: unlocked, finished, more stars, or became the next one. Not when it first appears.
  const look = `${item.state}-${item.stars}-${next}`;
  const seen = useRef(look);
  useEffect(() => {
    if (seen.current === look) return;
    seen.current = look;
    pop.set(withSequence(withTiming(1.1, { duration: 90 }), withSpring(1, SPRING)));
  }, [look, pop]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: sink.get() * pop.get() }] }));

  const fill = next ? t.accent : t.surface;
  const edge = next ? t.accentEdge : t.border;
  const ink = next ? INK_ON_ACCENT : locked ? t.muted : t.text;
  const small = Math.round(size * 0.2);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={levelLabel(item, showStars)}
      accessibilityState={{ disabled: locked }}
      // On the web only a disabled button is announced as one, so a locked tile there takes no press and does not shake.
      disabled={Platform.OS === 'web' && locked ? true : undefined}
      onPressIn={() => {
        if (!locked) sink.set(withTiming(0.92, { duration: 90 }));
      }}
      onPressOut={() => sink.set(withSpring(1, SPRING))}
      onPress={() => {
        if (locked) {
          const d = { duration: 50 };
          x.set(withSequence(withTiming(-5, d), withTiming(5, d), withTiming(-3, d), withTiming(3, d), withTiming(0, d)));
        }
        onPress();
      }}
    >
      <Animated.View style={[{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: fill, borderBottomWidth: 5, borderBottomColor: edge, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: locked ? 0.55 : 1 }, move]}>
        {locked ? <Padlock size={Math.round(size * 0.36)} color={ink} /> : null}
        <Text numberOfLines={1} style={{ color: ink, fontSize: locked ? Math.round(size * 0.2) : Math.round(size * 0.34), lineHeight: locked ? Math.round(size * 0.24) : Math.round(size * 0.4), fontWeight: '900', fontVariant: ['tabular-nums'] }}>
          {item.level}
        </Text>
        {done && showStars ? (
          <View style={{ flexDirection: 'row', gap: 1 }}>
            {Array.from({ length: MAX_STARS }, (_, i) => (
              <Star key={i} earned={i < item.stars} size={small} theme={t} />
            ))}
          </View>
        ) : done ? (
          <Glyph kind="tick" size={small} color={t.right} />
        ) : next ? (
          <Glyph kind="play" size={small} color={ink} />
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

export function LevelPicker({ count, progress, onSelect, unlock, unlockAhead, showStars = true, tile = 64, title, theme: overrides, scheme, haptics = true, style }: LevelPickerProps) {
  const t = usePlaycnTheme(overrides, scheme);
  const n = levelCount(count);
  const items = levelStates(n, progress, { unlock, unlockAhead });
  const next = nextLevel(n, progress);
  const size = typeof tile === 'number' && Number.isFinite(tile) ? Math.min(160, Math.max(44, Math.round(tile))) : 64;

  const press = (item: LevelItem) => {
    const locked = item.state === 'locked';
    if (haptics && Platform.OS !== 'web') {
      if (locked) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      else Haptics.selectionAsync().catch(() => {});
    }
    if (!locked) onSelect?.(item.level);
  };

  return (
    <View style={[{ alignSelf: 'stretch', gap: 14 }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 2 }}>
          <Text accessibilityRole="header" style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>
            {title}
          </Text>
          {showStars ? (
            <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {totalStars(n, progress)} of {n * MAX_STARS} stars
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
        {items.map((item) => (
          <Tile key={item.level} item={item} next={item.level === next} size={size} showStars={showStars} theme={t} onPress={() => press(item)} />
        ))}
      </View>
    </View>
  );
}
