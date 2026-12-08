import { Code, DocPage, H2, LinkButton, Note, P, Rows, Steps } from '../../docs/ui';

const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@playcn": "https://playcn.jhere.site/r/{name}.json" }
}`;

const ADD = 'npx shadcn@latest add @playcn/memory-grid';
const LIBS = 'npx expo install react-native-reanimated react-native-worklets react-native-svg expo-haptics';

const USE = `import { useState } from 'react';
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

const FILES: [string, string, string][] = [
  ['<name>.tsx', 'every component', 'The component: what is drawn, the taps, the animation.'],
  ['<name>.logic.ts', 'every component', 'The rules, with no React in them. For a game: make a round, check it, score it. For the game session, the HUD and the blocks: the sums behind them.'],
  ['theme.ts', 'every component', 'The colours, light and dark. The same file in every component.'],
  ['answer-clock.tsx', 'colour clash, odd one out, what comes next, quiz card', 'The time limit and its fuse bar.'],
  ['glyphs.ts, glyph.tsx', 'odd one out, what comes next', 'The shapes and how they are drawn.'],
];

export default function GettingStarted() {
  return (
    <DocPage slug="getting-started">
      <H2>What you need</H2>
      <P>
        An Expo app written in TypeScript. playcn is built on Expo SDK 58 with Reanimated 4. The components are plain React Native: no Tailwind, no NativeWind, and no playcn package in your dependencies.
      </P>
      <H2>Three steps</H2>
      <Steps
        steps={[
          {
            title: 'Add components.json, once per app',
            body: (
              <>
                <P small>The shadcn CLI reads this file to learn where your components live. Save it in the project root. It assumes the @/ import alias that new Expo apps come with; if yours differs, change the aliases to match. The registries line teaches the CLI the short @playcn name; without it, use the full address, https://playcn.jhere.site/r/memory-grid.json.</P>
                <Code copy={COMPONENTS_JSON}>{COMPONENTS_JSON}</Code>
                <Note label="Keep cssVariables true">With false, the CLI rewrites every string in the files as if it were Tailwind classes, which breaks the SVG shapes and icons.</Note>
              </>
            ),
          },
          {
            title: 'Copy a component in',
            body: (
              <>
                <Code copy={`${ADD}\n${LIBS}`}>{`${ADD}\n${LIBS}`}</Code>
                <P small>
                  The first line writes the files into a playcn folder under your components alias: components/playcn/ or src/components/playcn/. The second adds the four libraries the components use, at the versions your Expo SDK expects. Most Expo apps already have them.
                </P>
              </>
            ),
          },
          {
            title: 'Put it on a screen',
            body: (
              <>
                <Code copy={USE}>{USE}</Code>
                <P small>Changing key starts a new round. Each game reports its result once per round through one callback.</P>
              </>
            ),
          },
        ]}
      />
      <H2>What lands in your app</H2>
      <P>Source files you can read and change. The tests stay in the playcn repo.</P>
      <Rows rows={FILES} />
      <Note label="Installing a second component">
        The CLI asks whether to overwrite shared files such as theme.ts. They are the same files, so either answer works, unless you edited yours: then say no.
      </Note>
      <H2>With the playcn CLI</H2>
      <P>No components.json at all: the playcn CLI copies the same files into components/playcn, leaves files you have edited alone unless you pass --overwrite, and prints the libraries to install. Run npx playcn list to see every component.</P>
      <Code copy="npx playcn add memory-grid">npx playcn add memory-grid</Code>

      <H2>Without the CLI</H2>
      <P>Copy the files from registry/&lt;component&gt;/ in the GitHub repo into one folder, leaving out the tests, and install the four libraries. The result is the same.</P>
      <LinkButton label="Browse the source on GitHub" href="https://github.com/jhereeDev/playcn/tree/main/registry" />
    </DocPage>
  );
}
