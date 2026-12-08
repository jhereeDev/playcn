// Builds public/r/<name>.json, shadcn registry items, from registry/. Run: npm run registry
// Each item carries its files' full source, so `npx shadcn add <url>` (or any tool reading the same format)
// can write them into a user's project with no access to this repo.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');

// Not in the JSON's `dependencies`: shadcn would npm-install their latest versions, which clash with the versions
// Expo pins per SDK. Each item's `docs` line tells users to run `npx expo install` with this list instead.
const NEEDS = ['react-native-reanimated', 'react-native-worklets', 'react-native-svg', 'expo-haptics'];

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

const out = join(root, 'public', 'r');
mkdirSync(out, { recursive: true });

const index = [];
for (const item of items) {
  const json = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: item.name,
    type: 'registry:component',
    title: item.title,
    description: item.description,
    docs: `Then run: npx expo install ${NEEDS.join(' ')}`,
    files: item.files.map(([path, type]) => ({
      path,
      type,
      // '@components' follows the user's components alias (src/components, a workspace package, …).
      target: `@components/playcn/${path.split('/').pop()}`,
      content: relocateHeader(read(path), path),
    })),
  };
  writeFileSync(join(out, `${item.name}.json`), JSON.stringify(json, null, 2) + '\n');
  index.push({ name: item.name, type: json.type, title: item.title, description: item.description });
}
writeFileSync(
  join(out, 'registry.json'),
  JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'playcn', homepage: 'https://playcn.scalelabsai.dev', items: index }, null, 2) + '\n',
);
console.log(`built ${items.length} item(s) into public/r/`);
