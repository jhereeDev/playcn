import { useState } from 'react';
import { Text, View } from 'react-native';

import { usePlaycnTheme } from '../../registry/memory-grid/theme';
import { QuizCard } from '../../registry/quiz-card/quiz-card';
import type { QuizQuestion, QuizResult } from '../../registry/quiz-card/quiz-card.logic';
import { Button, Code, H2, Install, P, Page, Props, Stage, Toggle, useRounds } from '../docs/ui';

const QUESTIONS: QuizQuestion[] = [
  { prompt: 'Which planet has the shortest day?', answer: 'Jupiter', wrong: ['Mercury', 'Earth', 'Mars'], why: 'It spins once in under 10 hours.' },
  { prompt: 'What is the capital of Australia?', answer: 'Canberra', wrong: ['Sydney', 'Melbourne', 'Perth'], why: 'Picked as a compromise between Sydney and Melbourne.' },
  { prompt: 'How many sides does a hexagon have?', answer: '6', wrong: ['5', '7', '8'] },
  { prompt: 'Which gas do plants take in for photosynthesis?', answer: 'Carbon dioxide', also: ['CO2'], wrong: ['Oxygen', 'Nitrogen', 'Hydrogen'] },
  { prompt: 'What is the largest ocean?', answer: 'Pacific', also: ['Pacific Ocean'], wrong: ['Atlantic', 'Indian', 'Arctic'], why: 'It covers about a third of the planet.' },
  { prompt: 'Which language has the most native speakers?', answer: 'Mandarin', also: ['Mandarin Chinese', 'Chinese'], wrong: ['English', 'Spanish', 'Hindi'] },
];

const USAGE = `import { QuizCard } from '@/components/playcn/quiz-card';

<QuizCard
  question={{
    prompt: 'What is the capital of Australia?',
    answer: 'Canberra',
    wrong: ['Sydney', 'Melbourne', 'Perth'],
    why: 'Picked as a compromise between Sydney and Melbourne.',
  }}
  onAnswer={(r) => console.log(r.correct, r.given, r.ms)}
/>

// Typed: leave out wrong, or pass mode="type". "canbera" and "the Canberra" both count.
<QuizCard question={{ prompt: 'Capital of Australia?', answer: 'Canberra' }} />`;

const PROPS: [string, string, string][] = [
  ['question', 'QuizQuestion', 'prompt, answer, and optionally wrong (choices), also (other accepted spellings) and why (shown after).'],
  ['onAnswer', '(result) => void', 'Called once per question: correct, given (the choice or the typed text; null on a timeout), answer, timedOut, ms.'],
  ['timeLimitMs', 'number', 'Time to answer before it counts as a miss; shows a fuse. Default: no limit.'],
  ['mode', "'choice' | 'type'", "Default 'choice' when the question has wrong answers, otherwise 'type'."],
  ['choices', 'number', 'How many choices, 2 up to 1 + the wrong answers. Default 4.'],
  ['seed', 'number', 'Same seed, same order of choices. Default random.'],
  ['round', 'QuizRound', 'Play an exact round from createQuizRound() instead of a question.'],
  ['placeholder', 'string', 'Placeholder for typed answers. Default "Type your answer".'],
  ['theme', 'Partial<PlaycnTheme>', 'Colours over the system light or dark theme.'],
  ['scheme', "'light' | 'dark'", 'Pin the scheme instead of following the system.'],
  ['haptics', 'boolean', 'Tap and result haptics on iOS and Android. Default true.'],
];

export default function QuizCardPage() {
  const t = usePlaycnTheme();
  const [typed, setTyped] = useState(false);
  const [last, setLast] = useState<QuizResult | null>(null);
  const { round, next, later, cancel } = useRounds(() => setLast(null));
  const q = QUESTIONS[round % QUESTIONS.length];
  return (
    <Page title="Quiz card · playcn" description="A copy-paste quiz question card for React Native and Expo: multiple choice or typed.">
      <H2>Quiz card</H2>
      <P>One question you write, played as multiple choice or typed. Typed answers forgive case, accents, punctuation, a leading "the" and small typos in long words, and stay strict about numbers and short answers, where one letter changes the meaning.</P>
      <Stage>
        <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', gap: 14 }}>
          <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>
            Question {(round % QUESTIONS.length) + 1} of {QUESTIONS.length}
          </Text>
          <QuizCard
            key={`${round}-${typed}`}
            question={q}
            mode={typed ? 'type' : 'choice'}
            onAnswer={(r) => {
              setLast(r);
              // Typed answers stay up until Next, so there is time to read the spelling.
              if (!typed) later(r.correct ? 1300 : 2800);
            }}
          />
        </View>
        <Toggle
          label="Typed answers"
          a11y="Typed answers"
          on={typed}
          onChange={(v) => {
            cancel();
            setLast(null);
            setTyped(v);
          }}
        />
        <Button
          label={last ? 'Next' : 'Skip'}
          onPress={next}
        />
      </Stage>
      <P small>Questions are yours: playcn ships none. Right and wrong are shown with a tick or a cross as well as colour.</P>
      <Install slug="quiz-card" files={['quiz-card.tsx', 'quiz-card.logic.ts', 'answer-clock.tsx', 'theme.ts']} />
      <H2>Use</H2>
      <Code copy={USAGE}>{USAGE}</Code>
      <Props rows={PROPS} />
    </Page>
  );
}
