import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { DailyChallenge } from './daily-challenge';
import { dayKey } from './daily-challenge.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const DAY = new Date(2026, 11, 8, 9);

it('shows the day, the streak and a start button', async () => {
  await render(<DailyChallenge date={DAY} history={['2026-12-06', '2026-12-07']} haptics={false} />);
  expect(screen.getByText('Tuesday 8 December')).toBeTruthy();
  expect(screen.getByText('2 days in a row')).toBeTruthy();
  expect(screen.getByText('5 rounds · the same for everyone today')).toBeTruthy();
  expect(screen.getByText('Start')).toBeTruthy();
});

it('starts a run of the given length', async () => {
  await render(<DailyChallenge date={DAY} rounds={3} haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Start'));
  });
  expect(screen.getByText('Round 1 of 3')).toBeTruthy();
  expect(screen.queryByText('Start')).toBeNull();
});

it('a finished day is closed unless replay is allowed', async () => {
  const view = await render(<DailyChallenge date={DAY} history={['2026-12-08']} haptics={false} />);
  expect(screen.getByText('Done for today. Come back tomorrow for a new one.')).toBeTruthy();
  expect(screen.queryByText('Start')).toBeNull();
  expect(screen.getByText('1 day in a row')).toBeTruthy();
  await view.rerender(<DailyChallenge date={DAY} history={['2026-12-08']} allowReplay haptics={false} />);
  expect(screen.getByText('Play it again')).toBeTruthy();
});

it('reports the end of the run once, with the day', async () => {
  const finish = jest.fn();
  await render(<DailyChallenge date={DAY} rounds={1} games={['colour-clash']} timed={false} onFinish={finish} haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Start'));
  });
  // Any choice ends the only round; the colour names are the choices.
  const choice = screen.getAllByRole('button')[0];
  await act(async () => {
    fireEvent(choice, 'pressIn');
    fireEvent.press(choice);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(finish).toHaveBeenCalledTimes(1);
  expect(finish.mock.calls[0][1]).toBe('2026-12-08');
  expect(finish.mock.calls[0][0]).toMatchObject({ rounds: 1 });
  // The day is closed: the summary offers no way to play it again.
  expect(screen.getByText('Done for today. Come back tomorrow for a new one.')).toBeTruthy();
  expect(screen.queryByText('Play it again')).toBeNull();
  expect(screen.queryByText('Play again')).toBeNull();
});

it('the summary offers a replay only when replay is allowed', async () => {
  await render(<DailyChallenge date={DAY} rounds={1} games={['colour-clash']} timed={false} allowReplay haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Start'));
  });
  const choice = screen.getAllByRole('button')[0];
  await act(async () => {
    fireEvent(choice, 'pressIn');
    fireEvent.press(choice);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(screen.getByText(/^[01] of 1$/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Play it again'));
  });
  expect(screen.getByText('Round 1 of 1')).toBeTruthy();
});

it('a run does not carry over to another day', async () => {
  const view = await render(<DailyChallenge date={DAY} rounds={3} haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Start'));
  });
  expect(screen.getByText('Round 1 of 3')).toBeTruthy();
  await view.rerender(<DailyChallenge date={new Date(2026, 11, 9, 9)} rounds={3} haptics={false} />);
  expect(screen.getByText('Wednesday 9 December')).toBeTruthy();
  expect(screen.getByText('Start')).toBeTruthy();
});

it('with no date, uses today after mount', async () => {
  jest.setSystemTime(new Date(2026, 11, 8, 9));
  await render(<DailyChallenge haptics={false} />);
  expect(dayKey(new Date())).toBe('2026-12-08');
  expect(screen.getByText('Tuesday 8 December')).toBeTruthy();
});

it('starts the run over when the number of rounds changes mid-run', async () => {
  const view = await render(<DailyChallenge date={DAY} rounds={5} games={['colour-clash']} timed={false} haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByText('Start'));
  });
  expect(screen.getByText('Round 1 of 5')).toBeTruthy();
  await view.rerender(<DailyChallenge date={DAY} rounds={2} games={['colour-clash']} timed={false} haptics={false} />);
  expect(screen.getByText('Round 1 of 2')).toBeTruthy();
});
