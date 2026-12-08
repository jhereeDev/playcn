# playcn

Copy-paste games for React Native. Playable, accessible game and quiz components for Expo. One command copies
the source into your app, and you own the code. Free and MIT.

Docs and live demo: https://playcn.scalelabsai.dev

## Components

| Component | What it is |
|---|---|
| Memory grid | Squares light up, a fuse burns down, they go dark. Tap the ones that were lit. |
| Colour clash | A colour's name printed in another colour's ink. Name the ink before reading wins. |
| Odd one out | A row of shapes; exactly one differs by shape, ink or fill. Always one fair answer, with the reason. |
| What comes next | Number series and shape patterns with the last one missing. Near-miss choices, the rule said after. |
| Quiz card | Your question as multiple choice or typed. Typed answers forgive case, accents and small typos. |
| Game session | Any game as a run of rounds: progress, streak, auto-advance and a summary. Mix games per round. |

More are coming, one at a time.

## Install

```bash
npx shadcn@latest add https://playcn.scalelabsai.dev/r/memory-grid.json
npx expo install react-native-reanimated react-native-worklets react-native-svg expo-haptics
```

The first line writes `memory-grid.tsx`, `memory-grid.logic.ts` and `theme.ts` to `playcn/` in your components
folder. The second adds the libraries it uses at the versions your Expo SDK expects. No Tailwind needed.

First time using the shadcn CLI in this app? It asks for a `components.json`. This minimal one works in any
Expo app:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" }
}
```

Keep `cssVariables: true`. With `false`, the CLI rewrites every string literal as if it were Tailwind classes
(it removes repeated words), which breaks SVG paths and view boxes.

Every component ships the same `theme.ts`, and the shape games (odd one out, what comes next) the same `glyphs.ts`
and `glyph.tsx`, and the timed one-answer games the same `answer-clock.tsx`. Installing a second one, the CLI asks whether to overwrite them: either answer is fine, unless you
edited your copy, in which case say no. The build refuses to publish copies that differ.

Swap `memory-grid` in the URL for `colour-clash`, `odd-one-out`, `what-comes-next`, `quiz-card` or `game-session`. Or skip the
CLI: copy the files in `registry/<component>/` (not the tests) into one folder.

## Use

```tsx
import { MemoryGrid } from '@/components/playcn/memory-grid';

<MemoryGrid key={round} onComplete={(r) => console.log(r.correct, r.right, r.missed)} />;
```

Change `key` (or pass a new `round`) to start a new round. Rounds are plain data:
`createMemoryRound({ seed })` gives the same round every time for the same seed.

## Develop

```bash
npm install
npm run web        # the docs site
npm test           # logic tests
npm run typecheck
npm run registry   # rebuild public/r/*.json from registry/
```

## Licence

MIT. Built by ScaleLabs AI.
