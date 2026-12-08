// Builds public/r/<name>.json, shadcn registry items, from registry/. Run: npm run registry
// Each item carries its files' full source, so `npx shadcn add <url>` (or any tool reading the same format)
// can write them into a user's project with no access to this repo.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const items = [
  {
    name: 'memory-grid',
    title: 'Memory grid',
    description: 'Squares light up, go dark, and are tapped from memory. Seeded rounds, haptics, light and dark, screen-reader mode.',
    // Not in the JSON's `dependencies`: shadcn would npm-install their latest versions, which clash with the
    // versions Expo pins per SDK. The docs tell users to run `npx expo install` with this list instead.
    needs: ['react-native-reanimated', 'react-native-worklets', 'react-native-svg', 'expo-haptics'],
    files: [
      ['registry/memory-grid/memory-grid.tsx', 'registry:component'],
      ['registry/memory-grid/memory-grid.logic.ts', 'registry:lib'],
      ['registry/memory-grid/theme.ts', 'registry:lib'],
    ],
  },
];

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
    docs: `Then run: npx expo install ${item.needs.join(' ')}`,
    files: item.files.map(([path, type]) => ({
      path,
      type,
      // '@components' follows the user's components alias (src/components, a workspace package, …).
      target: `@components/playcn/${path.split('/').pop()}`,
      content: readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n'),
    })),
  };
  writeFileSync(join(out, `${item.name}.json`), JSON.stringify(json, null, 2) + '\n');
  index.push({ name: item.name, type: json.type, title: item.title, description: item.description });
}
writeFileSync(
  join(root, 'public', 'r', 'registry.json'),
  JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'playcn', homepage: 'https://playcn.scalelabsai.dev', items: index }, null, 2) + '\n',
);
console.log(`built ${items.length} item(s) into public/r/`);
