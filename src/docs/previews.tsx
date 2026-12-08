// Small looping previews for the home gallery, made from each game's own pieces: lit squares, a clashing word,
// shapes with one odd, a series with a gap, a forgiven typo, a filling run. Docs-only. They hold still when the
// system asks for reduced motion.

import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { GLYPH_INK_COLORS, GlyphShape, inkColorFor } from '../../registry/odd-one-out/glyph';
import type { Glyph } from '../../registry/odd-one-out/glyphs';
import { INK_ON_ACCENT, MONO, useSite, type Slug } from './ui';

/** A counter that ticks every `ms`, or stays at 0 under reduced motion. */
function useTick(ms: number) {
  const still = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setN((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms, still]);
  return n;
}

const LIT = [
  [0, 5, 10, 14],
  [2, 3, 9, 12],
  [1, 6, 11, 13],
  [4, 7, 8, 15],
];

function MemoryPreview() {
  const { t } = useSite();
  const n = useTick(1100);
  const lit = LIT[n % LIT.length];
  return (
    <View style={{ width: 112, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {Array.from({ length: 16 }, (_, i) => (
        <View key={i} style={{ width: 23, height: 23, borderRadius: 6, backgroundColor: lit.includes(i) ? t.accent : t.surface, borderBottomWidth: 3, borderBottomColor: lit.includes(i) ? t.accentEdge : t.border }} />
      ))}
    </View>
  );
}

const CLASH: [string, string][] = [
  ['RED', 'blue'],
  ['GREEN', 'purple'],
  ['BLUE', 'orange'],
  ['PURPLE', 'green'],
  ['ORANGE', 'red'],
];

function ClashPreview() {
  const { t, scheme } = useSite();
  const n = useTick(1300);
  const [word, ink] = CLASH[n % CLASH.length];
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ backgroundColor: t.surface, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 3, borderBottomColor: t.border, minWidth: 150, alignItems: 'center' }}>
        <Text style={{ color: inkColorFor(GLYPH_INK_COLORS, ink, scheme), fontSize: 30, fontWeight: '900', letterSpacing: 1 }}>{word}</Text>
      </View>
      <Text style={{ color: t.muted, fontFamily: MONO, fontSize: 11 }}>ink: {ink}</Text>
    </View>
  );
}

const ODD: { items: Glyph[]; odd: number }[] = [
  { items: [{ shape: 'star', ink: 'blue', fill: 'solid' }, { shape: 'star', ink: 'blue', fill: 'solid' }, { shape: 'star', ink: 'orange', fill: 'solid' }, { shape: 'star', ink: 'blue', fill: 'solid' }], odd: 2 },
  { items: [{ shape: 'circle', ink: 'green', fill: 'outline' }, { shape: 'square', ink: 'green', fill: 'outline' }, { shape: 'circle', ink: 'green', fill: 'outline' }, { shape: 'circle', ink: 'green', fill: 'outline' }], odd: 1 },
  { items: [{ shape: 'hexagon', ink: 'purple', fill: 'solid' }, { shape: 'hexagon', ink: 'purple', fill: 'solid' }, { shape: 'hexagon', ink: 'purple', fill: 'solid' }, { shape: 'hexagon', ink: 'purple', fill: 'outline' }], odd: 3 },
  { items: [{ shape: 'triangle', ink: 'red', fill: 'solid' }, { shape: 'diamond', ink: 'red', fill: 'solid' }, { shape: 'diamond', ink: 'red', fill: 'solid' }, { shape: 'diamond', ink: 'red', fill: 'solid' }], odd: 0 },
];

function OddPreview() {
  const { t, scheme } = useSite();
  const n = useTick(1600);
  const round = ODD[n % ODD.length];
  const show = n % 2 === 1;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {round.items.map((g, i) => (
        <View key={i} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: show && i === round.odd ? t.right : 'transparent' }}>
          <GlyphShape glyph={g} size={26} color={inkColorFor(GLYPH_INK_COLORS, g.ink, scheme) ?? t.text} />
        </View>
      ))}
    </View>
  );
}

const SERIES = [
  [3, 6, 9, 12, 15],
  [2, 4, 8, 16, 32],
  [1, 4, 9, 16, 25],
  [1, 1, 2, 3, 5, 8],
];

function NextPreview() {
  const { t, gold } = useSite();
  const n = useTick(1400);
  const s = SERIES[Math.floor(n / 2) % SERIES.length];
  const reveal = n % 2 === 1;
  const shown = s.slice(0, -1);
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {shown.map((x, i) => (
        <View key={i} style={{ minWidth: 30, height: 36, paddingHorizontal: 4, borderRadius: 8, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{x}</Text>
        </View>
      ))}
      <View style={{ minWidth: 30, height: 36, paddingHorizontal: 4, borderRadius: 8, backgroundColor: reveal ? t.right : 'transparent', borderWidth: 2, borderStyle: reveal ? 'solid' : 'dashed', borderColor: reveal ? t.right : t.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: reveal ? t.onRight : gold, fontWeight: '900', fontSize: 15 }}>{reveal ? s[s.length - 1] : '?'}</Text>
      </View>
    </View>
  );
}

const TYPO = 'jupitr';

function QuizPreview() {
  const { t } = useSite();
  const n = useTick(260);
  const step = n % 16;
  const typed = TYPO.slice(0, Math.min(step, TYPO.length));
  const done = step >= TYPO.length + 2;
  return (
    <View style={{ gap: 8, width: 190 }}>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 13 }}>Shortest day in the solar system?</Text>
      <View style={{ backgroundColor: t.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: done ? t.right : t.border }}>
        <Text style={{ color: t.text, fontFamily: MONO, fontSize: 14 }}>
          {typed}
          {done ? '' : '|'}
        </Text>
      </View>
      <Text style={{ color: done ? t.right : 'transparent', fontWeight: '800', fontSize: 12 }}>Right · Spelled Jupiter.</Text>
    </View>
  );
}

function SessionPreview() {
  const { t } = useSite();
  const n = useTick(700);
  const filled = n % 8;
  const marks = [true, true, false, true, true, true];
  return (
    <View style={{ width: 190, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: t.muted, fontWeight: '700', fontSize: 12 }}>Round {Math.min(filled + 1, 6)} of 6</Text>
        <Text style={{ color: t.muted, fontWeight: '700', fontSize: 12 }}>Streak {filled > 3 ? filled - 3 : Math.min(filled, 2)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {marks.map((right, i) => (
          <View key={i} style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: i < filled ? (right ? t.right : t.wrong) : i === filled ? t.accent : t.border }} />
        ))}
      </View>
      <View style={{ alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, backgroundColor: filled >= 6 ? t.accent : 'transparent' }}>
        <Text style={{ color: filled >= 6 ? INK_ON_ACCENT : 'transparent', fontWeight: '900', fontSize: 13 }}>Sharp · 5 of 6</Text>
      </View>
    </View>
  );
}

function MathsPreview() {
  const { t } = useSite();
  const n = useTick(600);
  const picked = n % 4 >= 2;
  return (
    <View style={{ width: 170, gap: 10, alignItems: 'center' }}>
      <Text style={{ color: t.text, fontWeight: '900', fontSize: 26 }}>7 × 8</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {[54, 56, 63, 48].map((v) => {
          const right = picked && v === 56;
          return (
            <View key={v} style={{ width: 78, paddingVertical: 6, borderRadius: 10, alignItems: 'center', backgroundColor: right ? t.right : t.surface, opacity: picked && !right ? 0.45 : 1 }}>
              <Text style={{ color: right ? INK_ON_ACCENT : t.text, fontWeight: '800', fontSize: 14 }}>{v}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const SCRAMBLED = 'LPAENT';
const WORD = 'PLANET';

function ScramblePreview() {
  const { t } = useSite();
  const n = useTick(450);
  const placed = Math.min(n % 10, WORD.length);
  const done = placed === WORD.length;
  // Each placed letter leaves the first tile that still holds it.
  const left = SCRAMBLED.split('');
  for (const ch of WORD.slice(0, placed)) left[left.indexOf(ch)] = '';
  const tile = (ch: string, key: number, on: boolean) => (
    <View key={key} style={{ width: 24, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: ch ? (on ? t.right : t.surface) : 'transparent', borderWidth: ch ? 0 : 1.5, borderColor: t.border }}>
      <Text style={{ color: on ? INK_ON_ACCENT : t.text, fontWeight: '900', fontSize: 14 }}>{ch}</Text>
    </View>
  );
  return (
    <View style={{ gap: 10, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>{WORD.split('').map((ch, i) => tile(i < placed ? ch : '', i, done))}</View>
      <View style={{ flexDirection: 'row', gap: 4 }}>{left.map((ch, i) => tile(ch, i, false))}</View>
    </View>
  );
}

function ReactionPreview() {
  const { t } = useSite();
  const n = useTick(500);
  const step = n % 8;
  const go = step >= 3 && step < 5;
  const done = step >= 5;
  return (
    <View style={{ width: 150, height: 96, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: go ? t.right : t.surface, borderWidth: 2, borderColor: go ? t.right : t.border }}>
      <Text style={{ color: go ? INK_ON_ACCENT : t.text, fontWeight: '900', fontSize: done ? 24 : 18 }}>{done ? '231 ms' : go ? 'Tap!' : 'Wait…'}</Text>
    </View>
  );
}

function HudPreview() {
  const { t } = useSite();
  const n = useTick(600);
  const step = n % 8;
  const lives = step < 5 ? 3 : 2;
  return (
    <View style={{ width: 190, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i < lives ? t.wrong : 'transparent', borderWidth: 2, borderColor: i < lives ? t.wrong : t.muted }} />
          ))}
        </View>
        <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: step >= 3 && step < 5 ? t.accent : t.surface }}>
          <Text style={{ color: step >= 3 && step < 5 ? INK_ON_ACCENT : t.text, fontWeight: '800', fontSize: 12 }}>Streak {step < 5 ? step : 0}</Text>
        </View>
        <Text style={{ color: t.text, fontWeight: '900', fontSize: 16 }}>{Math.min(step, 4) * 10}</Text>
      </View>
      <View style={{ height: 7, borderRadius: 4, backgroundColor: t.border, overflow: 'hidden' }}>
        <View style={{ height: 7, width: `${100 - step * 12}%`, backgroundColor: t.accent }} />
      </View>
    </View>
  );
}

function Star({ on, size = 18 }: { on: boolean; size?: number }) {
  const { t } = useSite();
  return <GlyphShape glyph={{ shape: 'star', ink: 'orange', fill: on ? 'solid' : 'outline' }} size={size} color={on ? t.accent : t.muted} />;
}

function ResultsPreview() {
  const { t } = useSite();
  const n = useTick(500);
  const stars = Math.min(n % 7, 3);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <Star key={i} on={i < stars} size={26} />
        ))}
      </View>
      <Text style={{ color: t.text, fontWeight: '900', fontSize: 18 }}>8 of 10</Text>
      <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, backgroundColor: t.accent }}>
        <Text style={{ color: INK_ON_ACCENT, fontWeight: '900', fontSize: 12 }}>Play again</Text>
      </View>
    </View>
  );
}

function LevelsPreview() {
  const { t } = useSite();
  const n = useTick(800);
  const open = 3 + (n % 4);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: 4 * 38 + 18 }}>
      {Array.from({ length: 8 }, (_, i) => {
        const done = i < open;
        const next = i === open;
        return (
          <View key={i} style={{ width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: next ? t.accent : t.surface, borderWidth: 1.5, borderColor: done ? t.right : next ? t.accentEdge : t.border, opacity: done || next ? 1 : 0.45 }}>
            <Text style={{ color: next ? INK_ON_ACCENT : t.text, fontWeight: '900', fontSize: 14 }}>{i + 1}</Text>
          </View>
        );
      })}
    </View>
  );
}

function DailyPreview() {
  const { t } = useSite();
  const n = useTick(700);
  const day = n % 7;
  return (
    <View style={{ gap: 8, alignItems: 'center' }}>
      <Text style={{ color: t.muted, fontWeight: '800', fontSize: 11, letterSpacing: 1 }}>TODAY</Text>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <View key={i} style={{ width: 22, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: i < day ? t.right : i === day ? t.accent : t.surface }}>
            <Text style={{ color: i <= day ? INK_ON_ACCENT : t.muted, fontWeight: '900', fontSize: 11 }}>{d}</Text>
          </View>
        ))}
      </View>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 13 }}>5 rounds · same for everyone</Text>
    </View>
  );
}

export const PREVIEWS: Record<Slug, () => React.JSX.Element> = {
  'memory-grid': MemoryPreview,
  'colour-clash': ClashPreview,
  'odd-one-out': OddPreview,
  'what-comes-next': NextPreview,
  'quiz-card': QuizPreview,
  'quick-maths': MathsPreview,
  'word-scramble': ScramblePreview,
  'reaction-tap': ReactionPreview,
  'game-session': SessionPreview,
  'game-hud': HudPreview,
  'results-screen': ResultsPreview,
  'level-picker': LevelsPreview,
  'daily-challenge': DailyPreview,
};
