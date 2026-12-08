# playcn

Copy-paste games for React Native. Playable, accessible game and quiz components for Expo. One command copies
the source into your app, and you own the code. Free and MIT.

Docs and live demo: https://playcn.jhere.site

## Components

| Component | What it is |
|---|---|
| Memory grid | Squares light up, a fuse burns down, they go dark. Tap the ones that were lit. |
| Colour clash | A colour's name printed in another colour's ink. Name the ink before reading wins. |
| Odd one out | A row of shapes; exactly one differs by shape, ink or fill. Always one fair answer, with the reason. |
| What comes next | Number series and shape patterns with the last one missing. Near-miss choices, the rule said after. |
| Quiz card | Your question as multiple choice or typed. Typed answers forgive case, accents and small typos. |
| Quick maths | A sum and up to four answers, with the wrong ones built from common slips. |
| Word scramble | Shuffled letter tiles to tap back into a word, from your own list. |
| Reaction tap | Wait for the signal, then tap. Reports the time and catches a tap that comes too soon. |
| Game session | Any game as a run of rounds: progress, streak, auto-advance and a summary. Mix games per round. |
| Game HUD | Lives, score, streak badge, round dots, a timer bar that pauses and a countdown, as separate parts. |

Blocks are whole screens:

| Block | What it is |
|---|---|
| Results screen | The end of a run: a headline, stars, the numbers that matter, Play again and Share. |
| Level picker | A grid of levels: done with stars, the next one open, the rest locked. |
| Daily challenge | One short mixed run a day, the same for every player, seeded from the date. Installs the games it uses. |

`public/llms.txt` (served at https://playcn.jhere.site/llms.txt) lists all of it on one page for coding agents.

## Install

```bash
npx shadcn@latest add @playcn/memory-grid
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
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@playcn": "https://playcn.jhere.site/r/{name}.json" }
}
```

The `registries` line is what makes the short `@playcn/<name>` work, along with `npx shadcn@latest list @playcn`
and `view @playcn/<name>`. Without it, pass the full address: `https://playcn.jhere.site/r/memory-grid.json`.

Keep `cssVariables: true`. With `false`, the CLI rewrites every string literal as if it were Tailwind classes
(it removes repeated words), which breaks SVG paths and view boxes.

Every component ships the same `theme.ts`, and the shape games (odd one out, what comes next) the same `glyphs.ts`
and `glyph.tsx`, and the timed one-answer games the same `answer-clock.tsx`. Installing a second one, the CLI asks whether to overwrite them: either answer is fine, unless you
edited your copy, in which case say no. The build refuses to publish copies that differ.

Swap `memory-grid` for any name in the tables above, in kebab case (`colour-clash`, `daily-challenge`), or run
`npx shadcn@latest list @playcn`. Or skip the CLI: copy the files in `registry/<component>/` (not the tests) into
one folder. A block that imports from `../<component>/` expects those files in the same folder too.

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
npm test           # component and logic tests, then the CLI's
npm run typecheck
npm run registry   # rebuild public/r/*.json from registry/
```

`cli/` holds a small CLI of its own (`npx playcn add <name>`), which needs no `components.json`. It is not on npm
yet.

## Licence

MIT. Built by Jheremiah Figueroa.
