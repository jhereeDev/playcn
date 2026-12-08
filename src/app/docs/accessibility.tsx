import { Code, DocPage, H2, Note, P, Rows } from '../../docs/ui';

const SHARED: [string, string, string][] = [
  ['Labels', 'every game', 'Every button and picture has a spoken label, and after an answer the label says how it went. The wording is listed per game below.'],
  ['Results', 'every game', 'The result line is a polite live region, which Android and web read out. On iOS the result is announced directly.'],
  ['Not colour alone', 'every game', 'Right and wrong also get a tick, a cross or a border.'],
  ['Time limits', 'most games', 'Off unless you set timeLimitMs. Leave it off, or make it long, for players who need more time.'],
  ['Haptics', 'every game', 'On by default on iOS and Android. haptics={false} turns them off.'],
];

const PER_GAME: [string, string, string][] = [
  ['Memory grid', 'screenReader', 'With VoiceOver or TalkBack on, the squares stay lit until the player hides them, instead of going dark on a timer. Squares are labelled by position, and after the round by result, such as "wrong, was not lit". iOS announces "All of them!" or how many were found. Web cannot detect a screen reader, so give web players a toggle and pass screenReader.'],
  ['Colour clash', 'adapted', 'A colour game: players who cannot tell the inks apart cannot play it by sight. The word is a picture labelled "The word red, printed in blue ink", which removes the clash itself, so those reaction times are not comparable with sighted play. iOS announces "Right" or "Wrong. It was blue".'],
  ['Odd one out', 'traits', "Shapes are named in full: \"solid blue circle\". After an answer the odd one is labelled \"the odd one out\". Ink is one of three traits; traits={['shape', 'fill']} deals rounds that never turn on colour."],
  ['What comes next', 'kind', 'The series is read as one line ending "then blank". kind="numbers" gives rounds with no colour or shape in them.'],
  ['Quiz card', 'typed answers', 'The field is labelled "Your answer". Typed answers forgive case, accents, punctuation, a leading "the" and small typos in long words. iOS announces "Right" or "Wrong. The answer is Jupiter".'],
  ['Quick maths', 'spoken sums', 'The sum is labelled in words, "7 times 8", and each choice by its number; after an answer the right one is labelled "right answer". iOS announces "Right" or "Wrong. It was 56".'],
  ['Word scramble', 'tiles and slots', 'Each tile is labelled "letter P", and "letter P, placed" once used; each slot says its position and its letter or that it is empty. iOS announces "Right" or "Wrong. It was PLANET".'],
  ['Reaction tap', 'not comparable', 'The signal is a word and a change of shape as well as a colour. iOS announces "Tap now"; on Android and web the heading is an assertive live region. A screen reader speaks after the signal appears, so those times are not comparable with sighted play.'],
  ['Game session', 'progress', 'Progress is labelled, and the summary reads each round as right or wrong. iOS announces the headline and the score at the end.'],
];

const PARTS: [string, string, string][] = [
  ['Game HUD', 'one label each', 'Each part has one spoken label: "2 of 3 lives left", "Streak 4", "Round 3 of 5. 1 right, 1 wrong.", "0:12 left". A lost life is an outline and a wrong round a shorter segment, so neither relies on colour. The countdown is an assertive live region.'],
  ['Results screen', 'stars', 'The stars are one picture labelled "2 of 3 stars"; an unearned star is an outline. The score and each row are read as one line.'],
  ['Level picker', 'locked levels', 'Each tile is a button labelled with its state: "Level 3, done, 2 of 3 stars", "Level 5, locked". Locked tiles show a padlock. They are also marked disabled; on web a locked tile is a disabled button and cannot be focused or pressed.'],
  ['Daily challenge', 'the games', 'The start screen is plain text and one button. The run is a game session of colour clash, odd one out and what comes next, so their notes above apply; games={[...]} leaves out any that do not suit your players.'],
];

const TOGGLE = `const [untimed, setUntimed] = useState(false);

<>
  <Switch value={untimed} onValueChange={setUntimed} accessibilityLabel="Keep squares lit until I hide them" />
  <MemoryGrid screenReader={untimed ? true : undefined} onComplete={save} />
</>`;

export default function Accessibility() {
  return (
    <DocPage slug="accessibility">
      <P>The games are built to be playable without relying on colour and, where the game allows it, without sight. This page says what each one does, and where it stops.</P>
      <H2>In every game</H2>
      <Rows rows={SHARED} />
      <H2>Game by game</H2>
      <Rows rows={PER_GAME} />
      <H2>Parts and blocks</H2>
      <Rows rows={PARTS} />
      <H2>The memory grid on web</H2>
      <P>Leaving screenReader undefined keeps the detection on iOS and Android. Passing true forces the untimed mode.</P>
      <Code copy={TOGGLE}>{TOGGLE}</Code>
      <H2>What is not done yet</H2>
      <Note label="Reduce motion">The components have no reduce-motion handling of their own. Their animations (press springs, fades, the cells popping and the fuse bar) run on Reanimated, which follows the system setting by default. How each game looks with it on has not been checked on a device.</Note>
      <Note label="Testing">The labels and the result text are covered by tests. The announcements are not, and a full pass with VoiceOver and TalkBack on real devices has not been done. If something reads badly, open an issue on GitHub.</Note>
    </DocPage>
  );
}
