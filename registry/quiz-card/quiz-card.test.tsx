import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { QuizCard } from './quiz-card';
import type { QuizRound } from './quiz-card.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const C: QuizRound = { prompt: 'Largest planet?', answer: 'Jupiter', also: [], why: 'Over twice the rest combined.', mode: 'choice', options: ['Mars', 'Jupiter', 'Saturn'] };

it('asks, takes the first choice once, marks it and explains', async () => {
  const answer = jest.fn();
  await render(<QuizCard round={C} haptics={false} onAnswer={answer} />);
  expect(screen.getByText('Largest planet?')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Saturn'));
    fireEvent.press(screen.getByText('Jupiter'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, given: 'Saturn', answer: 'Jupiter' });
  expect(screen.getByLabelText('Jupiter, right answer')).toBeTruthy();
  expect(screen.getByLabelText('Saturn, your answer, wrong')).toBeTruthy();
  expect(screen.getByText('Over twice the rest combined.')).toBeTruthy();
});

it('typed: Check waits for text, forgives a slip and shows the spelling', async () => {
  const answer = jest.fn();
  await render(<QuizCard question={{ prompt: 'Largest planet?', answer: 'Jupiter' }} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Check answer'));
  });
  expect(answer).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText('Your answer'), 'jupitr');
  });
  await act(async () => {
    fireEvent(screen.getByLabelText('Your answer'), 'submitEditing');
  });
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, given: 'jupitr' });
  expect(screen.getByText('Right')).toBeTruthy();
  expect(screen.getByText('Spelled Jupiter.')).toBeTruthy();
});

it('typed: a wrong answer shows the right one', async () => {
  await render(<QuizCard question={{ prompt: 'Capital of Peru?', answer: 'Lima' }} haptics={false} />);
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText('Your answer'), 'Cusco');
  });
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Check answer'));
  });
  expect(screen.getByText("Not quite. It's Lima.")).toBeTruthy();
});

it('an inline question literal does not restart the round on re-render', async () => {
  const answer = jest.fn();
  const ui = () => <QuizCard question={{ prompt: 'Largest planet?', answer: 'Jupiter', wrong: ['Mars', 'Saturn'] }} seed={1} haptics={false} onAnswer={answer} />;
  const view = await render(ui());
  await act(async () => {
    fireEvent.press(screen.getByText('Jupiter'));
  });
  await act(async () => {
    view.rerender(ui());
  });
  expect(screen.getByText('Right')).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a new question unlocks and clears the typed text', async () => {
  const answer = jest.fn();
  const view = await render(<QuizCard question={{ prompt: 'Capital of Peru?', answer: 'Lima' }} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText('Your answer'), 'Lima');
  });
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Check answer'));
  });
  await act(async () => {
    view.rerender(<QuizCard question={{ prompt: 'Capital of Chile?', answer: 'Santiago' }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByLabelText('Your answer').props.value).toBe('');
  expect(screen.queryByText('Right')).toBeNull();
});

it('throws clearly without a question or with a bad round', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<QuizCard />)).rejects.toThrow(/pass a question or a round/);
  await expect(render(<QuizCard round={{ ...C, options: ['Mars'] }} />)).rejects.toThrow(/invalid round/);
});

describe('time limit', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a typed question times out, locks the field and shows the answer', async () => {
    const answer = jest.fn();
    await render(<QuizCard question={{ prompt: 'Capital of Peru?', answer: 'Lima' }} timeLimitMs={5000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Your answer'), 'Lim');
      jest.advanceTimersByTime(5000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, given: null, timedOut: true, ms: 5000 });
    expect(screen.getByText("Time's up. It's Lima.")).toBeTruthy();
    expect(screen.getByLabelText('Your answer').props.editable).toBe(false);
  });

  it('a choice in time beats the clock and the timer never fires afterwards', async () => {
    const answer = jest.fn();
    await render(<QuizCard round={C} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
      fireEvent(screen.getByText('Jupiter'), 'pressIn');
      fireEvent.press(screen.getByText('Jupiter'));
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, timedOut: false });
  });
});
