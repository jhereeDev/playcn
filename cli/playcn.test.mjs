import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { defaultDir, parseArgs, planWrites, REGISTRY, resolveItems, run, targetPath } from './bin/playcn.mjs';

const R = 'https://example.test/r';
const file = (name, content) => ({ path: `registry/x/${name}`, type: 'registry:lib', target: `@components/playcn/${name}`, content });
const ITEMS = {
  theme: null,
  grid: { name: 'grid', description: 'A grid.', docs: 'Then run: npx expo install a b', files: [file('grid.tsx', 'grid\n'), file('theme.ts', 'theme\n')] },
  clash: { name: 'clash', description: 'A clash.', docs: 'Then run: npx expo install a b', files: [file('clash.tsx', 'clash\n'), file('theme.ts', 'theme\n')] },
  daily: { name: 'daily', description: 'A block.', registryDependencies: [`${R}/grid.json`, `${R}/clash.json`], files: [file('daily.tsx', 'daily\n')] },
  published: { name: 'published', registryDependencies: [`${REGISTRY}/grid.json`], files: [file('published.tsx', 'p' + String.fromCharCode(10))] },
  loop: { name: 'loop', registryDependencies: [`${R}/loop.json`], files: [file('loop.tsx', 'loop\n')] },
  outside: { name: 'outside', registryDependencies: ['https://elsewhere.test/r/evil.json'], files: [file('outside.tsx', 'x\n')] },
  bare: { name: 'bare', registryDependencies: ['button'], files: [file('bare.tsx', 'x\n')] },
  escape: { name: 'escape', files: [{ path: 'x', target: '@components/playcn/..', content: 'x' }] },
  clashing: { name: 'clashing', files: [file('theme.ts', 'a different theme\n')] },
};
const fetcher = async (url) => {
  if (url === `${R}/registry.json`) return { ok: true, status: 200, json: async () => ({ items: [{ name: 'grid', description: 'A grid.' }, { name: 'clash', description: 'A clash.' }] }) };
  const m = /^https:\/\/example\.test\/r\/([a-z-]+)\.json$/.exec(url);
  const item = m ? ITEMS[m[1]] : null;
  return item ? { ok: true, status: 200, json: async () => item } : { ok: false, status: 404, json: async () => ({}) };
};

function app(setup = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'playcn-'));
  writeFileSync(join(dir, 'package.json'), '{}');
  setup(dir);
  return dir;
}
const go = async (argv, cwd) => {
  const lines = [];
  const code = await run([...argv, '--registry', R], { fetcher, cwd, log: (l) => lines.push(l) });
  return { code, out: lines.join('\n') };
};

test('parses commands, names and options', () => {
  assert.deepEqual(parseArgs(['add', '@playcn/grid', 'clash', '--dir', 'x', '--overwrite']), { command: 'add', names: ['grid', 'clash'], dir: 'x', overwrite: true, dryRun: false, registry: REGISTRY, help: false });
  assert.equal(parseArgs(['--registry', 'https://a.test/r/']).registry, 'https://a.test/r');
  assert.throws(() => parseArgs(['add', '--nope']), /Unknown option/);
  assert.throws(() => parseArgs(['add', '--dir']), /needs a value/);
  assert.throws(() => parseArgs(['add', '--dir', '--overwrite']), /needs a value/);
});

test('picks components/ or src/components/', () => {
  const plain = app();
  const src = app((d) => mkdirSync(join(d, 'src')));
  const both = app((d) => (mkdirSync(join(d, 'src')), mkdirSync(join(d, 'components'))));
  assert.equal(defaultDir(plain), join('components', 'playcn'));
  assert.equal(defaultDir(src), join('src', 'components', 'playcn'));
  assert.equal(defaultDir(both), join('components', 'playcn'));
  for (const d of [plain, src, both]) rmSync(d, { recursive: true });
});

test('resolves what a block needs, each once, needs first', async () => {
  const items = await resolveItems(['daily', 'grid'], R, fetcher);
  assert.deepEqual(items.map((i) => i.name), ['grid', 'clash', 'daily']);
});

test('reads a dependency named by its published address from the registry in use', async () => {
  assert.deepEqual((await resolveItems(['published'], R, fetcher)).map((i) => i.name), ['grid', 'published']);
});

test('survives a dependency loop and refuses anything outside the registry', async () => {
  assert.deepEqual((await resolveItems(['loop'], R, fetcher)).map((i) => i.name), ['loop']);
  await assert.rejects(resolveItems(['outside'], R, fetcher), /outside this registry/);
  await assert.rejects(resolveItems(['bare'], R, fetcher), /outside this registry/);
  await assert.rejects(resolveItems(['missing'], R, fetcher), /No component called "missing"/);
  await assert.rejects(resolveItems(['../etc'], R, fetcher), /not a component name/);
});

test('never writes outside the folder', () => {
  assert.throws(() => targetPath('/tmp/x', { target: '@components/playcn/..' }), /Refusing/);
  assert.throws(() => targetPath('/tmp/x', { target: 'a\\b.ts' }), /Refusing/);
  assert.throws(() => targetPath('/tmp/x', { target: '' }), /Refusing/);
  assert.ok(targetPath('/tmp/x', { target: '@components/playcn/grid.tsx' }).endsWith('grid.tsx'));
});

test('adds a block with everything it needs, byte for byte', async () => {
  const cwd = app();
  const { code, out } = await go(['add', 'daily'], cwd);
  assert.equal(code, 0);
  for (const [name, content] of [['daily.tsx', 'daily\n'], ['grid.tsx', 'grid\n'], ['clash.tsx', 'clash\n'], ['theme.ts', 'theme\n']]) {
    assert.equal(readFileSync(join(cwd, 'components', 'playcn', name), 'utf8'), content);
  }
  assert.match(out, /created\s+components\/playcn\/daily\.tsx/);
  assert.match(out, /npx expo install a b/);
  assert.equal(out.match(/npx expo install/g).length, 1);
  rmSync(cwd, { recursive: true });
});

test('leaves edited files alone unless told to overwrite, and says so', async () => {
  const cwd = app();
  await go(['add', 'grid'], cwd);
  const theme = join(cwd, 'components', 'playcn', 'theme.ts');
  writeFileSync(theme, 'my theme\n');
  let r = await go(['add', 'clash'], cwd);
  assert.equal(readFileSync(theme, 'utf8'), 'my theme\n');
  assert.match(r.out, /kept yours\s+components\/playcn\/theme\.ts/);
  assert.match(r.out, /--overwrite/);
  r = await go(['add', 'clash', '--overwrite'], cwd);
  assert.equal(readFileSync(theme, 'utf8'), 'theme\n');
  assert.match(r.out, /replaced\s+components\/playcn\/theme\.ts/);
  r = await go(['add', 'clash'], cwd);
  assert.match(r.out, /unchanged\s+components\/playcn\/theme\.ts/);
  rmSync(cwd, { recursive: true });
});

test('treats a file that differs only by line endings as unchanged', async () => {
  const cwd = app();
  await go(['add', 'grid'], cwd);
  writeFileSync(join(cwd, 'components', 'playcn', 'grid.tsx'), 'grid\r\n');
  const r = await go(['add', 'grid'], cwd);
  assert.match(r.out, /unchanged\s+components\/playcn\/grid\.tsx/);
  rmSync(cwd, { recursive: true });
});

test('a dry run writes nothing', async () => {
  const cwd = app();
  const r = await go(['add', 'grid', '--dry-run'], cwd);
  assert.match(r.out, /would create/);
  assert.equal(existsSync(join(cwd, 'components')), false);
  rmSync(cwd, { recursive: true });
});

test('honours --dir and refuses to run outside an app', async () => {
  const cwd = app();
  await go(['add', 'grid', '--dir', 'app/games'], cwd);
  assert.ok(existsSync(join(cwd, 'app', 'games', 'grid.tsx')));
  rmSync(cwd, { recursive: true });
  const empty = mkdtempSync(join(tmpdir(), 'playcn-'));
  await assert.rejects(go(['add', 'grid'], empty), /No package\.json/);
  rmSync(empty, { recursive: true });
});

test('refuses a registry whose items disagree about a shared file, or that try to escape', async () => {
  const cwd = app();
  await assert.rejects(go(['add', 'grid', 'clashing'], cwd), /differs between grid and clashing/);
  await assert.rejects(go(['add', 'escape'], cwd), /Refusing/);
  assert.equal(existsSync(join(cwd, 'components')), false);
  rmSync(cwd, { recursive: true });
});

test('lists, views and helps', async () => {
  const cwd = app();
  assert.match((await go(['list'], cwd)).out, /grid\s+A grid\.[\s\S]*2 components/);
  assert.match((await go(['view', 'daily'], cwd)).out, /grid: A grid\.[\s\S]*daily: A block\.\n\s+daily\.tsx/);
  assert.match((await go(['--help'], cwd)).out, /npx playcn add/);
  await assert.rejects(go(['add'], cwd), /Which component/);
  await assert.rejects(go(['frobnicate', 'x'], cwd), /Unknown command/);
  rmSync(cwd, { recursive: true });
});

test('explains a network failure', async () => {
  const cwd = app();
  const down = async () => { throw new Error('getaddrinfo ENOTFOUND'); };
  await assert.rejects(run(['list'], { fetcher: down, cwd, log: () => {} }), /Could not reach .*Check your connection/);
  rmSync(cwd, { recursive: true });
});

test('treats names that differ only by case as one file', () => {
  const a = { name: 'a', files: [file('theme.ts', 'one')] };
  const b = { name: 'b', files: [file('THEME.ts', 'two')] };
  assert.throws(() => planWrites([a, b], mkdtempSync(join(tmpdir(), 'playcn-')), false), /differs between/);
});

test('refuses a destination that is a link', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'playcn-'));
  const outside = join(mkdtempSync(join(tmpdir(), 'playcn-')), 'outside.ts');
  try {
    symlinkSync(outside, join(dir, 'theme.ts'));
  } catch {
    t.skip('this account cannot create links');
    return;
  }
  assert.throws(() => planWrites([{ name: 'a', files: [file('theme.ts', 'one')] }], dir, true), /is a link/);
  assert.equal(existsSync(outside), false);
});
