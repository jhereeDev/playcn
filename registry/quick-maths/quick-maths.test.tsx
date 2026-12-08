import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { QuickMaths } from './quick-maths';
import type { MathsRound } from './quick-maths.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const R: MathsRound = { a: 7, b: 8, op: '×', answer: 56, choices: [54, 56, 48, 63] };
const S: MathsRound = { a: 9, b: 4, op: '-', answer: 5, choices: [13, 5] };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('shows the sum, says it in words and offers the choices', async () => {
  await render(<QuickMaths round={R} haptics={false} />);
  expect(screen.getByText('What is the answer?')).toBeTruthy();
  expect(screen.getByText('7 × 8')).toBeTruthy();
  expect(screen.getByLabelText('7 times 8')).toBeTruthy();
  for (const n of R.choices) expect(screen.getByText(String(n))).toBeTruthy();
  expect(screen.queryByText('7 × 8 = 56.')).toBeNull();
});

it('reports the first choice once and ignores the rest', async () => {
  const answer = jest.fn();
  await render(<QuickMaths round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('54'));
    fireEvent.press(screen.getByText('56'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, picked: 54, answer: 56, timedOut: false });
  expect(screen.getByText('Not quite')).toBeTruthy();
  expect(screen.getByText('7 × 8 = 56.')).toBeTruthy();
  expect(screen.getByLabelText('56, right answer')).toBeTruthy();
  expect(screen.getByLabelText('54, wrong')).toBeTruthy();
});

it('marks a right answer and gives the time', async () => {
  const answer = jest.fn();
  await render(<QuickMaths round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(800);
  });
  await act(async () => {
    fireEvent(screen.getByText('56'), 'pressIn');
    fireEvent.press(screen.getByText('56'));
  });
  expect(answer.mock.calls[0][0]).toEqual({ correct: true, picked: 56, answer: 56, timedOut: false, ms: 800 });
  expect(screen.getByText('Right · 0.80s')).toBeTruthy();
  expect(screen.getByText('7 × 8 = 56.')).toBeTruthy();
  expect(screen.queryByLabelText(/wrong/)).toBeNull();
});

it('times out as a miss, and a late tap changes nothing', async () => {
  const answer = jest.fn();
  await render(<QuickMaths round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(2100);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, picked: null, correct: false, answer: 56, ms: 2000 });
  expect(screen.getByText("Time's up")).toBeTruthy();
  expect(screen.getByText('7 × 8 = 56.')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('56'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a new round unlocks, clears and restarts the clock', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('56'));
  });
  await act(async () => {
    view.rerender(<QuickMaths round={S} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText('9 − 4')).toBeTruthy();
  expect(screen.queryByText(/Right ·/)).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  await act(async () => {
    fireEvent.press(screen.getByText('5'));
  });
  expect(answer).toHaveBeenCalledTimes(2);
  expect(answer.mock.calls[1][0]).toMatchObject({ correct: true, picked: 5 });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

it('never reports after unmount', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    view.unmount();
  });
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  expect(answer).not.toHaveBeenCalled();
});

it('throws a clear error for a round that cannot be played', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<QuickMaths round={{ ...R, answer: 54 }} />)).rejects.toThrow(/invalid round: answer must be 56/);
});

it('changing the limit after an answer never reports again', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('56'));
  });
  await act(async () => {
    view.rerender(<QuickMaths round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0].correct).toBe(true);
});

it('changing the limit mid-round keeps the clock: no fresh full time', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });
  await act(async () => {
    view.rerender(<QuickMaths round={R} timeLimitMs={2500} haptics={false} onAnswer={answer} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, ms: 2500 });
});

it('a tap after the deadline is a timeout even if it beats the timer callback', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  // The deadline moves into the past; its timer is scheduled but has not run when the tap lands.
  await act(async () => {
    view.rerender(<QuickMaths round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
  });
  expect(answer).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent(screen.getByText('56'), 'pressIn');
    fireEvent.press(screen.getByText('56'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, correct: false, picked: null, ms: 1000 });
});

it('an inline round literal does not restart the round when the parent re-renders', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths round={{ ...R }} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('56'));
  });
  await act(async () => {
    view.rerender(<QuickMaths round={{ ...R, choices: [...R.choices] }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText(/^Right/)).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a seed gives the same sum every time, and inline ops do not restart it', async () => {
  const answer = jest.fn();
  const view = await render(<QuickMaths seed={7} ops={['×']} max={9} haptics={false} onAnswer={answer} />);
  const sum = screen.getByLabelText(/^\d times \d$/).props.accessibilityLabel as string;
  expect(sum).toMatch(/^\d times \d$/);
  await act(async () => {
    fireEvent.press(screen.getAllByRole('button')[0]);
  });
  await act(async () => {
    view.rerender(<QuickMaths seed={7} ops={['×']} max={9} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByLabelText(sum)).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/ = \d+\.$/)).toBeTruthy();
});

it('with no round and no seed, makes a random playable round after mount', async () => {
  const answer = jest.fn();
  await render(<QuickMaths ops={['+']} choices={3} haptics={false} onAnswer={answer} />);
  expect(screen.getByLabelText(/^\d+ plus \d+$/)).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(3);
});
