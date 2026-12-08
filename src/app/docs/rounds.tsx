import { useState } from 'react';

import { MemoryGrid } from '../../../registry/memory-grid/memory-grid';
import { createMemoryRound } from '../../../registry/memory-grid/memory-grid.logic';
import { Code, DocPage, H2, Note, P, Playground, Rows, Segmented, useSite } from '../../docs/ui';

const MAKERS: [string, string, string][] = [
  ['createMemoryRound(options)', 'memory-grid.logic', 'seed, size, count, showMs → size, lit, showMs.'],
  ['createClashRound(options)', 'colour-clash.logic', 'seed, inks, ask, choices, matchChance → the word, its ink, the choices and the answer.'],
  ['createOddRound(options)', 'odd-one-out.logic', 'seed, count, traits, shapes, inks → the shapes, the odd one, and which trait makes it odd.'],
  ['createSequenceRound(options)', 'what-comes-next.logic', 'seed, kind and more → the series, the choices, the answer and why.'],
  ['createQuizRound(question, options)', 'quiz-card.logic', 'Your question plus seed, mode, choices → the prompt and the shuffled choices.'],
];

const DAILY = `import { createMemoryRound } from '@/components/playcn/memory-grid.logic';

// Everyone gets the same puzzle today.
const day = Math.floor(Date.now() / 86_400_000);
const round = createMemoryRound({ seed: day, size: 5 });

<MemoryGrid round={round} onComplete={save} />`;

const STORE = `import { assertRound, createOddRound, roundProblem, scoreOdd } from '@/components/playcn/odd-one-out.logic';

// Make it anywhere: the logic file has no React in it.
const round = createOddRound({ count: 6 });
await db.rounds.insert({ id, round: JSON.stringify(round) });

// Later, or on another device
const saved = JSON.parse(row.round);
roundProblem(saved); // null, or a sentence saying what is wrong
<OddOneOut round={assertRound(saved)} onAnswer={save} />

// Score on the server too, so a client cannot claim a win
const result = scoreOdd(round, picked, ms);`;

const OWN = `<>
  <WhatComesNext
    round={{ kind: 'numbers', items: [1, 1, 2, 3, 5], options: [7, 8, 9], answer: 1, why: 'Fibonacci.' }}
    onAnswer={save}
  />
  <QuizCard
    question={{
      prompt: 'Which planet has the shortest day?',
      answer: 'Jupiter',
      wrong: ['Mercury', 'Earth', 'Mars'],
      why: 'It spins once in under ten hours.',
    }}
    onAnswer={save}
  />
</>`;

const SESSION = `import { record, startSession, summarize } from '@/components/playcn/game-session.logic';

let state = startSession(10);
state = record(state, { correct: true, ms: 840 });
state = record(state, { correct: false });
summarize(state); // { rounds, correct, best, averageMs, answers }`;

export default function Rounds() {
  const { scheme } = useSite();
  const [seed, setSeed] = useState(7);
  const [size, setSize] = useState(4);
  const round = createMemoryRound({ seed, size });
  const call = `createMemoryRound({ seed: ${seed}${size === 4 ? '' : `, size: ${size}`} })\n// size: ${round.size}\n// lit: [${round.lit.join(', ')}]\n// showMs: ${round.showMs}`;
  return (
    <DocPage slug="rounds">
      <P>
        Each of the five games is split in two: a component that draws and animates, and a logic file with no React in it. The logic file makes a round, checks it and scores it. A round is a small plain object, so it can be logged, stored as JSON, sent from a server, or written by hand.
      </P>
      <H2>Same seed, same round</H2>
      <P>Pick a seed. The round is the same every time, on every device.</P>
      <Playground
        stage={<MemoryGrid key={`${seed}-${size}`} scheme={scheme} round={round} />}
        controls={
          <>
            <Segmented label="Seed" value={seed} onChange={setSeed} options={[1, 7, 42, 2026].map((v) => ({ value: v, label: String(v) }))} />
            <Segmented label="Grid size" value={size} onChange={setSize} options={[3, 4, 5].map((v) => ({ value: v, label: `${v}×${v}` }))} />
          </>
        }
        code={call}
      />
      <P small>Leave the seed out and every round is random. The five games take seed as a prop too, for when you do not need the round itself.</P>
      <H2>The functions that make rounds</H2>
      <Rows rows={MAKERS} />
      <H2>A daily puzzle</H2>
      <P>A seed that changes once a day gives every player the same round.</P>
      <Code copy={DAILY}>{DAILY}</Code>
      <H2>Store, replay and score</H2>
      <P>
        Each of the five games has a round prop that plays an exact round. Its logic file also exports roundProblem, which says why a round cannot be played or returns null; assertRound, which throws that reason; and a score function that takes the round and the answer.
      </P>
      <Code copy={STORE}>{STORE}</Code>
      <Note label="Stored rounds and updates">A stored round is read by the code you have installed. If an update changes a round's shape, the changelog marks it as breaking, and roundProblem finds the stored rounds that no longer play.</Note>
      <H2>Write your own</H2>
      <P>You do not need the generator. Write the object, or for the quiz card write a question.</P>
      <Code copy={OWN}>{OWN}</Code>
      <H2>A session is data too</H2>
      <P>The game session has no rounds of its own: it wraps the games. Its logic file holds the run instead, as a plain object, so a run can be saved, resumed or checked on a server.</P>
      <Code copy={SESSION}>{SESSION}</Code>
    </DocPage>
  );
}
