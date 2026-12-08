# playcn

Copy-paste game and quiz components for React Native / Expo, shadcn-style: one command copies a playable
component's source into the user's app. Free, MIT. Built by Jheremiah Figueroa (Jhere). Orchestrated from the AIOS
at `D:/Jhere-dev/projects/playcn/` (status, spec, validation gate).

## Layout
- `registry/<component>/`: the files users receive. Each component is self-contained: `<name>.tsx`,
  `<name>.logic.ts` (pure, tested), `theme.ts` (shared, identical copy per component).
- `src/app/`: the docs site (expo-router, web export).
- `scripts/build-registry.mjs` builds `public/r/<name>.json` (shadcn registry items). Run `npm run registry`
  after any change under `registry/` and commit the JSON with it.

## v1 scope
Core: the memory grid · Done = one-command install into a fresh Expo app, plays on iOS, Android and web, live
docs page, posted on X · Out of scope: other components, NativeWind, paid blocks, accounts, analytics.

## Conventions
- Plain React Native styles plus the `PlaycnTheme` object. No NativeWind, no `@expo/vector-icons`.
- Registry files import only react, react-native, reanimated, react-native-svg, expo-haptics and each other
  (relative imports). No `@/` aliases inside `registry/`.
- Components are extracted from Answer First (`D:/coding_projects/applock`) and made generic. Never copy its
  question packs, chess positions or generator, Lapis, or its palette names.
- react-native-web's `AccessibilityInfo.isScreenReaderEnabled()` always resolves true: never auto-detect a
  screen reader on web.
- Commit in small, working increments. No AI attribution in commits. Commits and pushes need Jhere's yes.

## Commands
`npm run web` · `npm test` · `npm run typecheck` · `npm run registry` · `npm run export:web`

@AGENTS.md
