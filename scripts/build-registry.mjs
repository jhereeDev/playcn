// Builds public/r/<name>.json, shadcn registry items, from registry/. Run: npm run registry
// Each item carries its files' full source, so `npx shadcn add <url>` (or any tool reading the same format)
// can write them into a user's project with no access to this repo.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');

// Not in the JSON's `dependencies`: shadcn would npm-install their latest versions, which clash with the versions
// Expo pins per SDK. Each item's `docs` line tells users to run `npx expo install` with this list instead.
const NEEDS = ['react-native-reanimated', 'react-native-worklets', 'react-native-svg', 'expo-haptics'];

const SITE = 'https://playcn.jhere.site';

// Reaction tap ships the answer clock only if it uses it.
const REACTION_FILES = [
  ['registry/reaction-tap/reaction-tap.tsx', 'registry:component'],
  ['registry/reaction-tap/reaction-tap.logic.ts', 'registry:lib'],
  ...(existsSync(join(root, 'registry/reaction-tap/answer-clock.tsx')) ? [['registry/reaction-tap/answer-clock.tsx', 'registry:lib']] : []),
  ['registry/reaction-tap/theme.ts', 'registry:lib'],
];

const items = [
  {
    name: 'memory-grid',
    title: 'Memory grid',
    description: 'Squares light up, go dark, and are tapped from memory. Seeded rounds, haptics, light and dark, screen-reader mode.',
    files: [
      ['registry/memory-grid/memory-grid.tsx', 'registry:component'],
      ['registry/memory-grid/memory-grid.logic.ts', 'registry:lib'],
      ['registry/memory-grid/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'colour-clash',
    title: 'Colour clash',
    description: "A colour's name printed in another colour's ink. Name the ink before reading wins. Reaction time, optional time limit, custom inks.",
    files: [
      ['registry/colour-clash/colour-clash.tsx', 'registry:component'],
      ['registry/colour-clash/colour-clash.logic.ts', 'registry:lib'],
      ['registry/colour-clash/answer-clock.tsx', 'registry:lib'],
      ['registry/colour-clash/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'odd-one-out',
    title: 'Odd one out',
    description: 'A row of shapes where exactly one differs by shape, ink or fill. Always one fair answer, with the reason shown.',
    files: [
      ['registry/odd-one-out/odd-one-out.tsx', 'registry:component'],
      ['registry/odd-one-out/odd-one-out.logic.ts', 'registry:lib'],
      ['registry/odd-one-out/glyphs.ts', 'registry:lib'],
      ['registry/odd-one-out/glyph.tsx', 'registry:lib'],
      ['registry/odd-one-out/answer-clock.tsx', 'registry:lib'],
      ['registry/odd-one-out/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'quiz-card',
    title: 'Quiz card',
    description: 'Your question as multiple choice or typed. Typed answers forgive case, accents and small typos; strict on numbers.',
    files: [
      ['registry/quiz-card/quiz-card.tsx', 'registry:component'],
      ['registry/quiz-card/quiz-card.logic.ts', 'registry:lib'],
      ['registry/quiz-card/answer-clock.tsx', 'registry:lib'],
      ['registry/quiz-card/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'what-comes-next',
    title: 'What comes next',
    description: 'Number series and shape patterns with the last one missing. Near-miss choices and the rule said plainly.',
    files: [
      ['registry/what-comes-next/what-comes-next.tsx', 'registry:component'],
      ['registry/what-comes-next/what-comes-next.logic.ts', 'registry:lib'],
      ['registry/what-comes-next/glyphs.ts', 'registry:lib'],
      ['registry/what-comes-next/glyph.tsx', 'registry:lib'],
      ['registry/what-comes-next/answer-clock.tsx', 'registry:lib'],
      ['registry/what-comes-next/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'game-session',
    title: 'Game session',
    description: 'Turns any game into a run of rounds: progress, streak, auto-advance and a summary with Play again. Mix games per round.',
    files: [
      ['registry/game-session/game-session.tsx', 'registry:component'],
      ['registry/game-session/game-session.logic.ts', 'registry:lib'],
      ['registry/game-session/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'quick-maths',
    title: 'Quick maths',
    description: 'A sum and four answers, with the near misses people really make. Seeded rounds, optional time limit, four operations.',
    files: [
      ['registry/quick-maths/quick-maths.tsx', 'registry:component'],
      ['registry/quick-maths/quick-maths.logic.ts', 'registry:lib'],
      ['registry/quick-maths/answer-clock.tsx', 'registry:lib'],
      ['registry/quick-maths/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'word-scramble',
    title: 'Word scramble',
    description: 'Shuffled letter tiles to tap back into a word. Your own word list, anagrams accepted, optional time limit.',
    files: [
      ['registry/word-scramble/word-scramble.tsx', 'registry:component'],
      ['registry/word-scramble/word-scramble.logic.ts', 'registry:lib'],
      ['registry/word-scramble/answer-clock.tsx', 'registry:lib'],
      ['registry/word-scramble/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'reaction-tap',
    title: 'Reaction tap',
    description: 'Wait for the signal, then tap. Reports the reaction time and catches a jump start.',
    files: REACTION_FILES,
  },
  {
    name: 'game-hud',
    title: 'Game HUD',
    description: 'Lives, score, streak badge, round dots, a pausable timer bar and a 3-2-1 countdown. Stateless parts for any game.',
    files: [
      ['registry/game-hud/game-hud.tsx', 'registry:component'],
      ['registry/game-hud/game-hud.logic.ts', 'registry:lib'],
      ['registry/game-hud/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'results-screen',
    type: 'registry:block',
    title: 'Results screen',
    description: 'The end of a run: a headline, stars that fill in, the numbers that matter, Play again and Share.',
    files: [
      ['registry/results-screen/results-screen.tsx', 'registry:component'],
      ['registry/results-screen/results-screen.logic.ts', 'registry:lib'],
      ['registry/results-screen/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'level-picker',
    type: 'registry:block',
    title: 'Level picker',
    description: 'A grid of levels: done with stars, the next one open, the rest locked. Progress is plain data you store.',
    files: [
      ['registry/level-picker/level-picker.tsx', 'registry:component'],
      ['registry/level-picker/level-picker.logic.ts', 'registry:lib'],
      ['registry/level-picker/theme.ts', 'registry:lib'],
    ],
  },
  {
    name: 'daily-challenge',
    type: 'registry:block',
    title: 'Daily challenge',
    description: 'One short mixed run a day, the same for every player, seeded from the date. Streak from a list of days you store.',
    // Built from other items: the CLI installs these with it. Their files land in the same folder, so the
    // published copy imports them as siblings (see siblingImports).
    needs: ['game-session', 'colour-clash', 'odd-one-out', 'what-comes-next'],
    files: [
      ['registry/daily-challenge/daily-challenge.tsx', 'registry:component'],
      ['registry/daily-challenge/daily-challenge.logic.ts', 'registry:lib'],
      ['registry/daily-challenge/theme.ts', 'registry:lib'],
    ],
  },
];

// Each component ships its own copy of the files it shares (theme.ts, glyphs.ts, glyph.tsx, answer-clock.tsx) so it
// installs alone.
// The copies must stay identical, or a second install would overwrite a user's file with a different one; the
// build stops if they drift.
const copies = new Map();
for (const item of items) {
  for (const [path] of item.files) {
    const file = path.split('/').pop();
    if (file.startsWith(`${item.name}.`)) continue;
    if (!copies.has(file)) copies.set(file, new Map());
    copies.get(file).set(path, read(path));
  }
}
for (const [file, versions] of copies) {
  if (new Set(versions.values()).size !== 1) {
    console.error(`${file} differs between components (${[...versions.keys()].join(', ')}); copy one over the others before building.`);
    process.exit(1);
  }
}

/**
 * The shadcn CLI drops every comment before a file's first statement, so the header (what the file is, the
 * licence) would never reach users. In the published copy the header moves to just after the imports, or after
 * the first statement in a file with none. The repo's own files keep it on top.
 */
function relocateHeader(src, path) {
  const lines = src.split('\n');
  let i = 0;
  const head = [];
  while (i < lines.length && lines[i].startsWith('//')) head.push(lines[i++]);
  if (!head.length) return src;
  while (lines[i] === '') i++;
  const body = lines.slice(i);
  let end = 0;
  if (body[0].startsWith('import ')) {
    for (let j = 0; j < body.length && (body[j].startsWith('import ') || body[j] === ''); j++) {
      if (body[j].startsWith('import ')) {
        if (!body[j].trimEnd().endsWith(';')) throw new Error(`${path}: keep imports on one line each`);
        end = j + 1;
      }
    }
  } else if (body[0].startsWith('/*')) {
    // The first statement carries its own doc comment, which the CLI would drop too. An empty export goes first,
    // so the header and that comment both follow a statement and survive.
    return ['export {};', '', ...head, '', ...body].join('\n');
  } else {
    let depth = 0;
    for (let j = 0; j < body.length; j++) {
      for (const ch of body[j]) depth += '{[('.includes(ch) ? 1 : ')]}'.includes(ch) ? -1 : 0;
      const line = body[j].trimEnd();
      if (depth === 0 && (line.endsWith(';') || line.endsWith('}'))) {
        end = j + 1;
        break;
      }
    }
    if (!end) throw new Error(`${path}: could not find the end of the first statement`);
  }
  let rest = end;
  while (body[rest] === '') rest++;
  return [...body.slice(0, end), '', ...head, '', ...body.slice(rest)].join('\n');
}

/**
 * In this repo a block imports other components from their own folders ('../game-session/game-session'). In a
 * user's app every playcn file sits in one folder, so the published copy imports them as siblings. Only imports
 * of items the block declares in `needs` are allowed, so a block cannot quietly depend on something the install
 * does not bring.
 */
function siblingImports(src, path, needs = []) {
  return src.replace(/from '\.\.\/([a-z-]+)\/([^']+)'/g, (_, folder, file) => {
    if (!needs.includes(folder)) throw new Error(`${path}: imports from ../${folder}/ but does not list '${folder}' in needs`);
    return `from './${file}'`;
  });
}

/** A file as users receive it. It must open with a statement: the CLI drops any comment that comes before one. */
function published(path, needs) {
  const content = siblingImports(relocateHeader(read(path), path), path, needs);
  if (/^\s*\/[/*]/.test(content)) throw new Error(`${path}: the published file would start with a comment, which the shadcn CLI drops`);
  return content;
}

const names = new Set(items.map((i) => i.name));
for (const item of items) {
  for (const need of item.needs ?? []) if (!names.has(need)) throw new Error(`${item.name}: needs unknown item '${need}'`);
}

const out = join(root, 'public', 'r');
mkdirSync(out, { recursive: true });

const index = [];
for (const item of items) {
  const json = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: item.name,
    type: item.type ?? 'registry:component',
    title: item.title,
    description: item.description,
    docs: `Then run: npx expo install ${NEEDS.join(' ')}`,
    // Full addresses, so they resolve whether or not the user has the @playcn registry in components.json.
    ...(item.needs?.length ? { registryDependencies: item.needs.map((n) => `${SITE}/r/${n}.json`) } : {}),
    files: item.files.map(([path, type]) => ({
      path,
      type,
      // '@components' follows the user's components alias (src/components, a workspace package, …).
      target: `@components/playcn/${path.split('/').pop()}`,
      content: published(path, item.needs),
    })),
  };
  writeFileSync(join(out, `${item.name}.json`), JSON.stringify(json, null, 2) + '\n');
  index.push({ name: item.name, type: json.type, title: item.title, description: item.description, files: item.files.map(([path]) => path.split('/').pop()), needs: item.needs ?? [] });
}
writeFileSync(
  join(out, 'registry.json'),
  JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'playcn', homepage: SITE, items: index.map(({ files, needs, ...rest }) => rest) }, null, 2) + '\n',
);

// llms.txt: the whole registry on one page, for coding agents and people who would rather read than click.
const kinds = [
  ['Games', (i) => i.type === 'registry:component' && !['game-session', 'game-hud'].includes(i.name)],
  ['Around the game', (i) => ['game-session', 'game-hud'].includes(i.name)],
  ['Blocks (whole screens)', (i) => i.type === 'registry:block'],
];
const line = (i) => `- [${i.title}](${SITE}/${i.name}): ${i.description} Install: \`npx shadcn@latest add @playcn/${i.name}\` (registry item: ${SITE}/r/${i.name}.json). Files: ${i.files.join(', ')}.${i.needs.length ? ` Also installs: ${i.needs.join(', ')}.` : ''}`;
const llms = `# playcn

> Copy-paste game and quiz components for React Native and Expo, shadcn-style. One command copies a component's TypeScript source into the app; there is no playcn package to depend on. Free, MIT.

## How to install a component

1. The app needs a components.json in its root (the shadcn CLI reads it). A minimal one for Expo, with the playcn registry:

\`\`\`json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": true },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@playcn": "${SITE}/r/{name}.json" }
}
\`\`\`

Keep cssVariables true: with false the CLI rewrites string literals as Tailwind classes and breaks the SVG paths.

2. \`npx shadcn@latest add @playcn/<name>\` writes the files to playcn/ inside the components folder. Without the registries line, use the full address: \`npx shadcn@latest add ${SITE}/r/<name>.json\`.
3. \`npx expo install ${NEEDS.join(' ')}\` adds the libraries the components use, at the versions the Expo SDK expects. Do not npm-install them at latest.
4. Import from the components folder, for example \`import { MemoryGrid } from '@/components/playcn/memory-grid'\`.

Built on Expo SDK 58, React Native 0.88, Reanimated 4. Plain React Native styles and a theme object: no Tailwind, no NativeWind.

${kinds.map(([title, pick]) => `## ${title}\n\n${index.filter(pick).map(line).join('\n')}`).join('\n\n')}

## Guides

- [Getting started](${SITE}/docs/getting-started)
- [Theming](${SITE}/docs/theming): every component takes \`theme\` (colours laid over light or dark) and \`scheme\` ('light' | 'dark').
- [Rounds and seeds](${SITE}/docs/rounds): a round is plain data; the same seed gives the same round.
- [Accessibility](${SITE}/docs/accessibility)
- [Updating](${SITE}/docs/updating)
- [Changelog](${SITE}/docs/changelog)

## Machine-readable

- Registry index: ${SITE}/r/registry.json
- Source: https://github.com/jhereeDev/playcn
`;
writeFileSync(join(root, 'public', 'llms.txt'), llms);
console.log(`built ${items.length} item(s) into public/r/`);
