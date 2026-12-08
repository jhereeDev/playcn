import { assertRound, createQuizRound, matches, normalize, roundProblem, scoreQuiz, type QuizQuestion } from './quiz-card.logic';

const Q: QuizQuestion = { prompt: 'Largest planet?', answer: 'Jupiter', wrong: ['Saturn', 'Mars', 'Venus', 'Earth'], why: 'More than twice the mass of the rest combined.' };

it('plays as choice with wrong answers, typed without', () => {
  const r = createQuizRound(Q, { seed: 1 });
  expect(r.mode).toBe('choice');
  expect(r.options).toHaveLength(4);
  expect(r.options.filter((o) => o === 'Jupiter')).toHaveLength(1);
  expect(createQuizRound({ prompt: 'Capital of Peru?', answer: 'Lima' }).mode).toBe('type');
  expect(createQuizRound(Q, { mode: 'type' })).toMatchObject({ mode: 'type', options: [] });
});

it('same seed, same order; choices clamps to what there is', () => {
  expect(createQuizRound(Q, { seed: 9 })).toEqual(createQuizRound(Q, { seed: 9 }));
  expect(createQuizRound(Q, { seed: 9, choices: 99 }).options).toHaveLength(5);
  expect(createQuizRound(Q, { seed: 9, choices: 1 }).options).toHaveLength(2);
  expect(createQuizRound(Q, { seed: 9, choices: NaN }).options).toHaveLength(4);
});

it('drops wrong answers that are really right, so no choice is right twice', () => {
  const r = createQuizRound({ prompt: 'Biggest US state?', answer: 'Alaska', also: ['AK'], wrong: ['alaska ', 'ak', 'Texas', 'Texas'] }, { seed: 2 });
  expect(r.options.sort()).toEqual(['Alaska', 'Texas']);
});

it('typed answers forgive case, accents, articles and small slips in long words', () => {
  expect(matches('jupiter', 'Jupiter')).toBe(true);
  expect(matches('  The Jupiter! ', 'Jupiter')).toBe(true);
  expect(matches('jupitr', 'Jupiter')).toBe(true);
  expect(matches('Sao Paulo', 'São Paulo')).toBe(true);
  expect(matches('Mediteranean', 'Mediterranean')).toBe(true);
  expect(matches('USA', 'United States', ['USA'])).toBe(true);
});

it('stays strict on short answers and numbers', () => {
  expect(matches('cat', 'car')).toBe(false);
  expect(matches('13', '12')).toBe(false);
  expect(matches('0.5', '.5')).toBe(true);
  expect(matches('1/2', '0.5')).toBe(true);
  expect(matches('', 'Jupiter')).toBe(false);
  expect(matches('!!!', 'Jupiter')).toBe(false);
  expect(normalize('An apple')).toBe('apple');
});

it('validates questions and rounds', () => {
  expect(() => createQuizRound({ prompt: ' ', answer: 'x' })).toThrow(/prompt/);
  expect(() => createQuizRound({ prompt: 'Q', answer: '' })).toThrow(/answer/);
  const r = createQuizRound(Q, { seed: 3 });
  expect(roundProblem(r)).toBeNull();
  expect(roundProblem({ ...r, options: [...r.options, 'Jupiter'] })).toMatch(/exactly once/);
  expect(roundProblem({ ...r, options: ['Jupiter'] })).toMatch(/at least 2/);
  expect(roundProblem({ ...r, options: ['Jupiter', 'Mars', 'mars'] })).toMatch(/differ/);
  expect(roundProblem({ ...r, mode: 'type' })).toMatch(/no options/);
  expect(() => assertRound({ ...r, mode: 'speak' as never })).toThrow(/invalid round: mode/);
});

it('scores choices exactly and typing forgivingly', () => {
  const c = createQuizRound(Q, { seed: 4 });
  expect(scoreQuiz(c, 'Jupiter', 1500.6)).toEqual({ correct: true, given: 'Jupiter', answer: 'Jupiter', ms: 1501, timedOut: false });
  expect(scoreQuiz(c, null, 3000)).toMatchObject({ correct: false, given: null, timedOut: true });
  expect(scoreQuiz(c, 'jupiter', 10).correct).toBe(false);
  const t = createQuizRound(Q, { mode: 'type' });
  expect(scoreQuiz(t, 'jupitr', 10).correct).toBe(true);
});
