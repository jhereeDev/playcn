import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { WordScramble } from './word-scramble';
import type { ScrambleRound } from './word-scramble.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const R: ScrambleRound = { word: 'CAT', tiles: ['T', 'C', 'A'], accepted: ['ACT'] };
const S: ScrambleRound = { word: 'FROG', tiles: ['G', 'O', 'R', 'F'], accepted: [] };

const tap = (label: string) => fireEvent.press(screen.getByLabelText(label));
const spell = async (word: string) => {
  await act(async () => {
    for (const letter of word) tap(`letter ${letter}`);
  });
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('shows a tile per letter and an empty slot for each', async () => {
  await render(<WordScramble round={R} haptics={false} />);
  expect(screen.getByText('Unscramble the word')).toBeTruthy();
  for (const letter of ['T', 'C', 'A']) expect(screen.getByLabelText(`letter ${letter}`)).toBeTruthy();
  for (const n of [1, 2, 3]) expect(screen.getByLabelText(`Slot ${n} of 3, empty`)).toBeTruthy();
});

it('a tile goes to the next empty slot, and a filled slot sends its letter back', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await act(async () => tap('letter A'));
  await act(async () => tap('letter T'));
  expect(screen.getByLabelText('Slot 1 of 3, letter A')).toBeTruthy();
  expect(screen.getByLabelText('Slot 2 of 3, letter T')).toBeTruthy();
  expect(screen.getByLabelText('Slot 3 of 3, empty')).toBeTruthy();
  expect(screen.getByLabelText('letter A, placed')).toBeTruthy();
  expect(screen.queryByLabelText('letter A')).toBeNull();

  await act(async () => tap('Slot 1 of 3, letter A'));
  expect(screen.getByLabelText('Slot 1 of 3, empty')).toBeTruthy();
  expect(screen.getByLabelText('letter A')).toBeTruthy();
  // The next tile fills the gap, not the end.
  await act(async () => tap('letter C'));
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
  expect(screen.getByLabelText('Slot 3 of 3, empty')).toBeTruthy();
  expect(answer).not.toHaveBeenCalled();
});

it('two fast taps on one tile place it once', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    const tile = screen.getByLabelText('letter C');
    fireEvent.press(tile);
    fireEvent.press(tile);
    fireEvent.press(tile);
  });
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
  expect(screen.getByLabelText('Slot 2 of 3, empty')).toBeTruthy();
  expect(screen.getByLabelText('Slot 3 of 3, empty')).toBeTruthy();
  expect(answer).not.toHaveBeenCalled();
});

it('scores the word once, when the last slot fills', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await spell('CA');
  expect(answer).not.toHaveBeenCalled();
  await spell('T');
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, given: 'CAT', answer: 'CAT', timedOut: false });
  expect(screen.getByText(/^Right · /)).toBeTruthy();
  expect(screen.getByText('CAT is the word. ACT would count too.')).toBeTruthy();
  // Nothing moves after the round is scored.
  await act(async () => tap('Slot 1 of 3, letter C'));
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
});

it('the last tile and a slot tapped in one go: the word stands and is reported once', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await spell('CA');
  await act(async () => {
    const slot = screen.getByLabelText('Slot 1 of 3, letter C');
    const last = screen.getByLabelText('letter T');
    fireEvent.press(last);
    fireEvent.press(slot);
    fireEvent.press(last);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, given: 'CAT' });
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
});

it('accepts another word with the same letters', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await spell('ACT');
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, given: 'ACT', answer: 'CAT' });
  expect(screen.getByText('ACT counts: it uses the same letters as CAT.')).toBeTruthy();
  expect(screen.getByLabelText('Slot 1 of 3, letter A')).toBeTruthy();
});

it('a wrong word is a miss, and the slots show the right one', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} haptics={false} onAnswer={answer} />);
  await spell('TCA');
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, given: 'TCA', answer: 'CAT', timedOut: false });
  expect(screen.getByText('Not quite')).toBeTruthy();
  expect(screen.getByText('The word was CAT, not TCA. ACT would count too.')).toBeTruthy();
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
  expect(screen.getByLabelText('Slot 2 of 3, letter A')).toBeTruthy();
  expect(screen.getByLabelText('Slot 3 of 3, letter T')).toBeTruthy();
});

it('times out as a miss, and late taps change nothing', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await spell('C');
  await act(async () => {
    jest.advanceTimersByTime(2100);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, given: null, correct: false, answer: 'CAT', ms: 2000 });
  expect(screen.getByText("Time's up")).toBeTruthy();
  expect(screen.getByText('The word was CAT. ACT would count too.')).toBeTruthy();
  expect(screen.getByLabelText('Slot 2 of 3, letter A')).toBeTruthy();
  await act(async () => tap('letter A'));
  await act(async () => tap('letter T'));
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a fill after the deadline is a timeout even if it beats the timer callback', async () => {
  const answer = jest.fn();
  const view = await render(<WordScramble round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await spell('CA');
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  // The deadline moves into the past; its timer is scheduled but has not run when the last tile lands.
  await act(async () => {
    view.rerender(<WordScramble round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
  });
  expect(answer).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent(screen.getByLabelText('letter T'), 'pressIn');
    tap('letter T');
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, correct: false, given: null, ms: 1000 });
});

it('times the round to the finger going down on the last tile', async () => {
  const answer = jest.fn();
  await render(<WordScramble round={R} timeLimitMs={5000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent(screen.getByLabelText('letter C'), 'pressIn');
    tap('letter C');
    jest.advanceTimersByTime(700);
  });
  await act(async () => {
    fireEvent(screen.getByLabelText('letter A'), 'pressIn');
    tap('letter A');
    jest.advanceTimersByTime(800);
    fireEvent(screen.getByLabelText('letter T'), 'pressIn');
    jest.advanceTimersByTime(300);
    tap('letter T');
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, ms: 1500 });
});

it('a new round unlocks, clears the slots and restarts the clock', async () => {
  const answer = jest.fn();
  const view = await render(<WordScramble round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  await spell('CAT');
  await act(async () => {
    view.rerender(<WordScramble round={S} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  expect(screen.queryByText(/Right ·/)).toBeNull();
  for (const n of [1, 2, 3, 4]) expect(screen.getByLabelText(`Slot ${n} of 4, empty`)).toBeTruthy();
  await act(async () => {
    jest.advanceTimersByTime(1500);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  await spell('FROG');
  expect(answer).toHaveBeenCalledTimes(2);
  expect(answer.mock.calls[1][0]).toMatchObject({ correct: true, given: 'FROG' });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

it('never reports after unmount', async () => {
  const answer = jest.fn();
  const view = await render(<WordScramble round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
  await act(async () => {
    view.unmount();
  });
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  expect(answer).not.toHaveBeenCalled();
});

it('changing the limit after an answer never reports again', async () => {
  const answer = jest.fn();
  const view = await render(<WordScramble round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
  await spell('CAT');
  await act(async () => {
    view.rerender(<WordScramble round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0].correct).toBe(true);
});

it('throws a clear error for a round that cannot be played', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<WordScramble round={{ ...R, tiles: ['C', 'A', 'T'] }} />)).rejects.toThrow(/invalid round: tiles must not already spell the word/);
  await expect(render(<WordScramble round={{ ...R, tiles: ['C', 'A', 'B'] }} />)).rejects.toThrow(/invalid round: tiles must be the letters of CAT/);
  await expect(render(<WordScramble seed={1} words={['aaa']} />)).rejects.toThrow(/two different letters/);
});

it('an inline round literal does not restart the round when the parent re-renders', async () => {
  const answer = jest.fn();
  const view = await render(<WordScramble round={{ ...R, tiles: [...R.tiles] }} haptics={false} onAnswer={answer} />);
  await spell('CA');
  await act(async () => {
    view.rerender(<WordScramble round={{ ...R, tiles: [...R.tiles] }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByLabelText('Slot 1 of 3, letter C')).toBeTruthy();
  expect(screen.getByLabelText('Slot 2 of 3, letter A')).toBeTruthy();
  await spell('T');
  await act(async () => {
    view.rerender(<WordScramble round={{ ...R, tiles: [...R.tiles] }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText(/^Right/)).toBeTruthy();
  expect(answer).toHaveBeenCalledTimes(1);
});

it('a seed and inline words give the same round on every render', async () => {
  const view = await render(<WordScramble seed={5} words={['frog']} haptics={false} />);
  expect(screen.getByLabelText('Slot 4 of 4, empty')).toBeTruthy();
  const first = screen.getAllByLabelText(/^letter [A-Z]$/)[0];
  const letter = String(first.props.accessibilityLabel).slice(-1);
  await act(async () => {
    fireEvent.press(first);
  });
  await act(async () => {
    view.rerender(<WordScramble seed={5} words={['frog']} haptics={false} />);
  });
  expect(screen.getByLabelText(`Slot 1 of 4, letter ${letter}`)).toBeTruthy();
});

it('with no seed the random round arrives after mount', async () => {
  await render(<WordScramble words={['frog']} haptics={false} />);
  await act(async () => {});
  expect(screen.getByLabelText('Slot 4 of 4, empty')).toBeTruthy();
  expect(screen.getAllByLabelText(/^letter [FROG]$/)).toHaveLength(4);
});
