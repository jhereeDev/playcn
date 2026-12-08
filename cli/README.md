# playcn

Copy [playcn](https://playcn.jhere.site) game components into an Expo / React Native app.

```bash
npx playcn add memory-grid
npx expo install react-native-reanimated react-native-worklets react-native-svg expo-haptics
```

The first line writes the component's TypeScript source to `components/playcn/` (or `src/components/playcn/` if
your app keeps its code in `src`). You own the files; nothing is added to your dependencies. The second line adds
the libraries the components use, at the versions your Expo SDK expects.

```bash
npx playcn list                 # every component
npx playcn view daily-challenge # what one installs, with what it needs
npx playcn add quiz-card game-session --dir app/components/games
npx playcn add memory-grid --overwrite   # take the published version of files you changed
npx playcn add memory-grid --dry-run     # show what would happen
```

Files that already exist and differ from the published ones are left alone unless you pass `--overwrite`.

Unlike the shadcn CLI, this needs no `components.json` and never rewrites the files. Both read the same registry,
so `npx shadcn@latest add @playcn/memory-grid` installs the same thing if you already use shadcn.

No dependencies. Node 18 or newer. MIT.
