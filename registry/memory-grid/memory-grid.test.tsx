import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { MemoryGrid } from './memory-grid';
import type { MemoryRound } from './memory-grid.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const A: MemoryRound = { size: 2, lit: [0, 3], showMs: 500 };
const B: MemoryRound = { size: 2, lit: [1], showMs: 500 };

const cell = (row: number, col: number) => screen.getByLabelText(new RegExp(`^Row ${row}, column ${col}`));

async function toRecall(ms = 600) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('reports one result a beat after the last tap', async () => {
  const done = jest.fn();
  await render(<MemoryGrid round={A} screenReader={false} haptics={false} onComplete={done} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 1));
    fireEvent.press(cell(2, 1));
  });
  expect(done).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(done).toHaveBeenCalledTimes(1);
  expect(done.mock.calls[0][0]).toMatchObject({ correct: false, right: [0], wrong: [2], missed: [3] });
  expect(screen.getByText('1 of 2 found')).toBeTruthy();
});

it('ignores taps after the round is full, so it never reports twice', async () => {
  const done = jest.fn();
  await render(<MemoryGrid round={A} screenReader={false} haptics={false} onComplete={done} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 1));
    fireEvent.press(cell(2, 2));
    fireEvent.press(cell(1, 2));
    fireEvent.press(cell(2, 1));
  });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(done).toHaveBeenCalledTimes(1);
  expect(done.mock.calls[0][0].correct).toBe(true);
});

it('drops a pending result when the round changes, and the new round still plays', async () => {
  const done = jest.fn();
  const view = await render(<MemoryGrid round={A} screenReader={false} haptics={false} onComplete={done} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 1));
    fireEvent.press(cell(2, 2));
  });
  await act(async () => {
    view.rerender(<MemoryGrid round={B} screenReader={false} haptics={false} onComplete={done} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(done).not.toHaveBeenCalled();
  await toRecall();
  expect(screen.getByText('Tap the 1 squares')).toBeTruthy();
  await act(async () => {
    fireEvent.press(cell(1, 2));
  });
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(done).toHaveBeenCalledTimes(1);
  expect(done.mock.calls[0][0]).toMatchObject({ correct: true, right: [1] });
});

it('calls the latest onComplete, not the one in place at the last tap', async () => {
  const first = jest.fn();
  const second = jest.fn();
  const view = await render(<MemoryGrid round={B} screenReader={false} haptics={false} onComplete={first} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 2));
  });
  await act(async () => {
    view.rerender(<MemoryGrid round={B} screenReader={false} haptics={false} onComplete={second} />);
  });
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

it('never reports after unmount', async () => {
  const done = jest.fn();
  const view = await render(<MemoryGrid round={B} screenReader={false} haptics={false} onComplete={done} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 2));
  });
  await act(async () => {
    view.unmount();
  });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(done).not.toHaveBeenCalled();
});

it('keeps the squares lit in screen-reader mode until the player hides them', async () => {
  await render(<MemoryGrid round={A} screenReader haptics={false} />);
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(screen.getByText('2 squares are lit.')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('I have them. Hide the squares'));
  });
  expect(screen.getByText('Tap the 2 squares')).toBeTruthy();
});

it('throws a clear error for a round that cannot be played', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<MemoryGrid round={{ size: 2, lit: [], showMs: 1 }} screenReader={false} />)).rejects.toThrow(/invalid round/);
});

it('an inline round literal does not restart the round when the parent re-renders', async () => {
  const done = jest.fn();
  const view = await render(<MemoryGrid round={{ size: 2, lit: [0, 3], showMs: 500 }} screenReader={false} haptics={false} onComplete={done} />);
  await toRecall();
  await act(async () => {
    fireEvent.press(cell(1, 1));
  });
  await act(async () => {
    view.rerender(<MemoryGrid round={{ size: 2, lit: [0, 3], showMs: 500 }} screenReader={false} haptics={false} onComplete={done} />);
  });
  await act(async () => {
    fireEvent.press(cell(2, 2));
    jest.advanceTimersByTime(300);
  });
  expect(done).toHaveBeenCalledTimes(1);
  expect(done.mock.calls[0][0]).toMatchObject({ correct: true });
});
