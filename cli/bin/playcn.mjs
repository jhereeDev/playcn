#!/usr/bin/env node
// playcn · the CLI. Copies playcn components into an Expo / React Native app:
//
//   npx playcn add memory-grid
//   npx playcn list
//
// It needs no components.json and no Tailwind setup, and it writes each file exactly as published. It reads the
// same registry JSON the shadcn CLI does, so either tool installs the same files. No dependencies; Node 18+.
// MIT licence, https://playcn.jhere.site

import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const REGISTRY = 'https://playcn.jhere.site/r';
const NAME = /^[a-z0-9][a-z0-9-]*$/;

const HELP = `playcn: copy-paste game components for React Native and Expo

Usage
  npx playcn add <name...>     Copy components into this app
  npx playcn list              Show every component
  npx playcn view <name>       Show what a component installs

Options
  --dir <path>       Where the files go. Default: components/playcn, or src/components/playcn if the app has a src folder
  --overwrite        Replace files that exist and differ. Without it they are left alone
  --dry-run          Show what would happen, write nothing
  --registry <url>   Read another registry. Default: ${REGISTRY}
  -h, --help         This text

Docs: https://playcn.jhere.site`;

/** Split argv into a command, names and options. Throws on an unknown option. */
export function parseArgs(argv) {
  const out = { command: null, names: [], dir: null, overwrite: false, dryRun: false, registry: REGISTRY, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('-')) throw new Error(`${a} needs a value.`);
      return v;
    };
    if (a === '-h' || a === '--help') out.help = true;
    else if (a === '--overwrite') out.overwrite = true;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--dir') out.dir = value();
    else if (a === '--registry') out.registry = value().replace(/\/+$/, '');
    else if (a.startsWith('-')) throw new Error(`Unknown option ${a}. Run: npx playcn --help`);
    else if (!out.command) out.command = a;
    else out.names.push(a.replace(/^@playcn\//, ''));
  }
  return out;
}

/** components/playcn, or src/components/playcn when the app keeps its code in src. */
export function defaultDir(cwd) {
  return existsSync(join(cwd, 'src')) && !existsSync(join(cwd, 'components')) ? join('src', 'components', 'playcn') : join('components', 'playcn');
}

async function getJson(url, fetcher) {
  let res;
  try {
    // Redirects are refused: the registry asked for is the only host this tool reads from.
    res = await fetcher(url, { redirect: 'error' });
  } catch (e) {
    throw new Error(`Could not reach ${url} (${e instanceof Error ? e.message : e}). Check your connection.`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${url} answered ${res.status}.`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${url} did not return JSON.`);
  }
}

/**
 * The items to install for the names asked, with everything they need, each once, needs first. A registry
 * dependency is followed only if it lives in the same registry: this tool never fetches from anywhere else.
 */
export async function resolveItems(names, registry, fetcher) {
  const items = new Map();
  const visit = async (name, askedBy) => {
    if (items.has(name)) return;
    if (!NAME.test(name)) throw new Error(`"${name}" is not a component name. Run: npx playcn list`);
    const item = await getJson(`${registry}/${name}.json`, fetcher);
    if (!item) throw new Error(`No component called "${name}"${askedBy ? ` (needed by ${askedBy})` : ''}. Run: npx playcn list`);
    if (!Array.isArray(item.files)) throw new Error(`${name}: the registry item has no files.`);
    items.set(name, null); // Reserve the slot: a cycle must not loop.
    for (const dep of item.registryDependencies ?? []) {
      // Items name what they need by their published address. Those are playcn's own, so they are read from the
      // registry in use; an address anywhere else is refused.
      const home = typeof dep === 'string' ? [registry, REGISTRY].find((r) => dep.startsWith(`${r}/`)) : undefined;
      const m = home ? /^([a-z0-9-]+)\.json$/.exec(dep.slice(home.length + 1)) : null;
      if (!m) throw new Error(`${name} needs "${dep}", which is outside this registry. Install it yourself, then run this again.`);
      await visit(m[1], name);
    }
    items.delete(name);
    items.set(name, item);
  };
  for (const name of names) await visit(name, null);
  return [...items.values()];
}

/** Where a registry file goes inside `dir`. Refuses anything that would land outside it. */
export function targetPath(dir, file) {
  const name = String(file.target ?? file.path ?? '').split('/').pop();
  if (!name || name === '.' || name === '..' || /[\\/:*?"<>|]/.test(name)) throw new Error(`Refusing to write a file called "${name}".`);
  const full = resolve(dir, name);
  if (dirname(full) !== resolve(dir)) throw new Error(`Refusing to write outside ${dir}.`);
  return full;
}

/** Work out, per file, whether to create it, leave it or replace it. Writes nothing. */
export function planWrites(items, dir, overwrite) {
  const plan = new Map();
  for (const item of items) {
    for (const file of item.files) {
      if (typeof file.content !== 'string') throw new Error(`${item.name}: ${file.path} has no content.`);
      const path = targetPath(dir, file);
      // Two names that differ only by case are one file on Windows and macOS.
      const slot = path.toLowerCase();
      const planned = plan.get(slot);
      if (planned) {
        if (planned.content !== file.content) throw new Error(`${file.path} differs between ${planned.from} and ${item.name}. Report this at https://github.com/jhereeDev/playcn/issues`);
        continue;
      }
      let action = 'create';
      // A link is never followed: it could point at a file outside the folder.
      if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${path} is a link. Remove it, then run this again.`);
      if (existsSync(path)) {
        const same = readFileSync(path, 'utf8').replace(/\r\n/g, '\n') === file.content.replace(/\r\n/g, '\n');
        action = same ? 'same' : overwrite ? 'replace' : 'keep';
      }
      plan.set(slot, { path, content: file.content, action, from: item.name });
    }
  }
  return [...plan.values()];
}

export async function run(argv, { fetcher = globalThis.fetch, cwd = process.cwd(), log = console.log } = {}) {
  const args = parseArgs(argv);
  if (args.help || !args.command) {
    log(HELP);
    return 0;
  }

  if (args.command === 'list') {
    const index = await getJson(`${args.registry}/registry.json`, fetcher);
    if (!index?.items) throw new Error(`${args.registry}/registry.json is not a registry.`);
    const width = Math.max(...index.items.map((i) => i.name.length));
    for (const i of index.items) log(`${i.name.padEnd(width)}  ${i.description ?? ''}`);
    log(`\n${index.items.length} components. Add one with: npx playcn add <name>`);
    return 0;
  }

  if (args.command !== 'add' && args.command !== 'view') throw new Error(`Unknown command "${args.command}". Run: npx playcn --help`);
  if (!args.names.length) throw new Error(`Which component? For example: npx playcn ${args.command} memory-grid`);

  const items = await resolveItems(args.names, args.registry, fetcher);
  if (args.command === 'view') {
    for (const item of items) {
      log(`${item.name}: ${item.description ?? ''}`);
      for (const f of item.files) log(`  ${String(f.target ?? f.path).split('/').pop()}`);
    }
    return 0;
  }

  if (!existsSync(join(cwd, 'package.json'))) throw new Error('No package.json here. Run this in the root of your app.');
  const dir = resolve(cwd, args.dir ?? defaultDir(cwd));
  const shown = (p) => relative(cwd, p).split(sep).join('/');
  const plan = planWrites(items, dir, args.overwrite);

  if (!args.dryRun) {
    mkdirSync(dir, { recursive: true });
    for (const f of plan) {
      if (f.action !== 'create' && f.action !== 'replace') continue;
      // Checked again at the moment of writing, and a new file is created only if nothing is there.
      if (lstatSync(f.path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${f.path} is a link. Remove it, then run this again.`);
      if (realpathSync(dirname(f.path)) !== realpathSync(dir)) throw new Error(`Refusing to write outside ${dir}.`);
      writeFileSync(f.path, f.content, { flag: f.action === 'create' ? 'wx' : 'w' });
    }
  }

  const word = { create: args.dryRun ? 'would create' : 'created', replace: args.dryRun ? 'would replace' : 'replaced', same: 'unchanged', keep: 'kept yours' };
  for (const f of plan) log(`  ${word[f.action].padEnd(13)} ${shown(f.path)}`);
  const kept = plan.filter((f) => f.action === 'keep');
  if (kept.length) log(`\n${kept.length} file${kept.length === 1 ? '' : 's'} already existed with different contents and ${kept.length === 1 ? 'was' : 'were'} left alone. Commit your work, then add --overwrite to take the published version.`);

  const docs = [...new Set(items.map((i) => i.docs).filter(Boolean))];
  log('');
  for (const d of docs) log(d);
  log(`Import from ${shown(dir)}, for example: import { ... } from '@/${shown(dir)}/${args.names[0]}'`);
  return 0;
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  run(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(`playcn: ${e instanceof Error ? e.message : e}`);
      process.exit(1);
    },
  );
}
