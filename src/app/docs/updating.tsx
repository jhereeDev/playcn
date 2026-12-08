import { Code, DocPage, H2, LinkButton, Note, P, Rows, Steps } from '../../docs/ui';

const UPDATE = `git add components/playcn
git commit -m "Before updating playcn"
npx shadcn@latest add https://playcn.jhere.site/r/memory-grid.json --overwrite
git diff`;

const LABELS: [string, string, string][] = [
  ['Added', 'safe', 'A new component, prop or option. Your code keeps working.'],
  ['Changed', 'safe', 'Looks or behaviour changed without touching props, results or round shapes.'],
  ['Fixed', 'safe', 'A bug fix.'],
  ['Breaking', 'read first', 'You may have to change your code after updating. The entry says what and how.'],
];

const BREAKING: [string, string, string][] = [
  ['Props', 'breaking', 'A prop removed or renamed, or a default that changes what players see.'],
  ['Results', 'breaking', 'A field removed, renamed or retyped in what onAnswer or onComplete receives.'],
  ['Rounds', 'breaking', 'A round shape changed so that a stored round no longer plays.'],
  ['Theme', 'breaking', 'A colour key removed or renamed in PlaycnTheme.'],
  ['Libraries', 'breaking', 'A new library to install, or a higher minimum Expo SDK.'],
];

export default function Updating() {
  return (
    <DocPage slug="updating">
      <P>
        playcn is not a package, so nothing updates by itself and nothing breaks when a new version comes out. The files in your app are yours and stay as they are until you choose to copy newer ones over them.
      </P>
      <H2>Taking an update</H2>
      <Steps
        steps={[
          { title: 'Read the changelog', body: <P small>See what changed since you installed, and whether any entry is marked breaking.</P> },
          {
            title: 'Commit, overwrite, read the diff',
            body: (
              <>
                <Code copy={UPDATE}>{UPDATE}</Code>
                <P small>Use the path of your own playcn folder in the first line, so the files are committed even if they were never added. Git then shows exactly what the update changes. Keep it, or throw it away with git checkout.</P>
              </>
            ),
          },
          { title: 'Update your other playcn components too', body: <P small>They share theme.ts and a few other files. Updating all of them together keeps those shared files matching what each component expects.</P> },
        ]}
      />
      <Note label="If you edited your copy">The overwrite replaces your edits. The diff shows them as removed lines: put back the ones you want, or skip the update for that file.</Note>
      <H2>Versions</H2>
      <P>
        There are no version numbers. A copied file has nothing to pin a number to, so the changelog is by date instead, and every entry carries one of four labels.
      </P>
      <Rows rows={LABELS} />
      <H2>What counts as breaking</H2>
      <Rows rows={BREAKING} />
      <P small>Anything else, such as a new optional prop, a colour tweak or an internal rewrite, is not breaking.</P>
      <H2>Staying on an old version</H2>
      <P>Do nothing: your copy is the pin. The registry URL always serves the latest files, and every earlier version is in the Git history on GitHub.</P>
      <LinkButton label="See the changelog" href="/docs/changelog" primary />
    </DocPage>
  );
}
