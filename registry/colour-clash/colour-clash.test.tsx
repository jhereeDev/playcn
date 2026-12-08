import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ColourClash } from './colour-clash';
import type { ClashRound } from './colour-clash.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const R: ClashRound = { word: 'red', ink: 'blue', ask: 'ink', options: ['green', 'red', 'blue', 'orange'], answer: 'blue' };
const S: ClashRound = { word: 'green', ink: 'purple', ask: 'word', options: ['purple', 'green'], answer: 'green' };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('shows the word in its ink and asks the question', async () => {
  await render(<ColourClash round={R} haptics={false} />);
  expect(screen.getByText('What colour is the ink?')).toBeTruthy();
  expect(screen.getByLabelText('The word red, printed in blue ink')).toBeTruthy();
  expect(screen.getByText('RED')).toBeTruthy();
});

it('reports the first choice once and ignores the rest', async () => {
  const answer = jest.fn();
  await render(<ColourClash round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Red'));
    fireEvent.press(screen.getByText('Blue'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, picked: 'red', answer: 'blue', timedOut: false });
  expect(screen.getByText('Not quite')).toBeTruthy();
  expect(screen.getByText('The word says red, but it is printed in blue.')).toBeTruthy();
});

it('times out as a miss, and a late tap changes nothing', async () => {
  const answer = jest.fn();
  await render(<ColourClash round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(2100);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, picked: null, correct: false });
  await act(async () => {
    fireEvent.press(screen.getByText('Blue'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a new round unlocks, clears and restarts the clock', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Blue'));
  });
  await act(async () => {
    view.rerender(<ColourClash round={S} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText('What does the word say?')).toBeTruthy();
  expect(screen.queryByText(/Right ·/)).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  await act(async () => {
    fireEvent.press(screen.getByText('Green'));
  });
  expect(answer).toHaveBeenCalledTimes(2);
  expect(answer.mock.calls[1][0]).toMatchObject({ correct: true, picked: 'green' });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

it('never reports after unmount', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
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
  await expect(render(<ColourClash round={{ ...R, answer: 'red' }} />)).rejects.toThrow(/invalid round/);
});

it('changing the limit after an answer never reports again', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Blue'));
  });
  await act(async () => {
    view.rerender(<ColourClash round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0].correct).toBe(true);
});

it('changing the limit mid-round keeps the clock: no fresh full time', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });
  await act(async () => {
    view.rerender(<ColourClash round={R} timeLimitMs={2500} haptics={false} onAnswer={answer} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, ms: 2500 });
});

it('a tap after the deadline is a timeout even if it beats the timer callback', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  // The deadline moves into the past; its timer is scheduled but has not run when the tap lands.
  await act(async () => {
    view.rerender(<ColourClash round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
  });
  expect(answer).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent(screen.getByText('Blue'), 'pressIn');
    fireEvent.press(screen.getByText('Blue'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, correct: false, picked: null, ms: 1000 });
});

it('throws a clear error when an ink has no colour', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<ColourClash inks={['cyan', 'magenta']} seed={1} />)).rejects.toThrow(/no colour for "cyan", "magenta"/);
  await expect(render(<ColourClash inks={['cyan', 'magenta']} inkColors={{ cyan: '#0AA', magenta: '#A0A' }} seed={1} />)).resolves.toBeTruthy();
});

it('an inline round literal does not restart the round when the parent re-renders', async () => {
  const answer = jest.fn();
  const view = await render(<ColourClash round={{ ...R }} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Blue'));
  });
  await act(async () => {
    view.rerender(<ColourClash round={{ ...R }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText(/^Right/)).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
});
