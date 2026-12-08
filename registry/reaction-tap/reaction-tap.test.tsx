import { Activity, StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ReactionTap } from './reaction-tap';
import { createReactionRound, type ReactionRound } from './reaction-tap.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const R: ReactionRound = { waitMs: 1000 };
const S: ReactionRound = { waitMs: 400 };

const pad = () => screen.getByRole('button');
const tick = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
/** A real touch: the finger goes down, then lifts. */
const touch = async () => {
  await act(async () => {
    fireEvent(pad(), 'pressIn');
  });
  await act(async () => {
    fireEvent.press(pad());
  });
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('waits, then shows the signal after waitMs and not before', async () => {
  await render(<ReactionTap round={R} haptics={false} />);
  expect(screen.getByText('Wait…')).toBeTruthy();
  expect(screen.getByLabelText('Wait for the signal, then tap')).toBeTruthy();
  await tick(999);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(1);
  expect(screen.getByText('Tap!')).toBeTruthy();
  expect(screen.getByText('Now!')).toBeTruthy();
  expect(screen.getByLabelText('Tap now')).toBeTruthy();
  expect(screen.queryByText('Wait…')).toBeNull();
});

it('reports the time from the signal to the finger going down', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} haptics={false} onResult={result} />);
  await tick(1000);
  await tick(243);
  await act(async () => {
    fireEvent(pad(), 'pressIn');
  });
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toEqual({ correct: true, early: false, timedOut: false, ms: 243 });
  expect(screen.getByText('243 ms')).toBeTruthy();
  expect(screen.getByText('Quick')).toBeTruthy();
  expect(screen.getByText('243 ms from the signal to your tap: quick.')).toBeTruthy();
  expect(screen.getByLabelText('243 milliseconds, quick')).toBeTruthy();
});

describe('when the JS thread runs the wait timer late', () => {
  let clock = 0;
  beforeEach(() => {
    clock = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => jest.restoreAllMocks());

  it('times the tap from when the signal was actually set, not from when it was due', async () => {
    const result = jest.fn();
    await render(<ReactionTap round={R} haptics={false} onResult={result} />);
    clock = 1080;
    await tick(1000);
    expect(screen.getByText('Tap!')).toBeTruthy();
    clock = 1300;
    await act(async () => {
      fireEvent(pad(), 'pressIn');
    });
    expect(result.mock.calls[0][0]).toEqual({ correct: true, early: false, timedOut: false, ms: 220 });
  });

  it('a tap while the signal is overdue but not yet on screen is still a jump start', async () => {
    const result = jest.fn();
    await render(<ReactionTap round={R} haptics={false} onResult={result} />);
    await tick(900);
    clock = 1050;
    await act(async () => {
      fireEvent(pad(), 'pressIn');
    });
    expect(result.mock.calls[0][0]).toEqual({ correct: false, early: true, timedOut: false, ms: null });
    await tick(5000);
    expect(screen.queryByText('Tap!')).toBeNull();
  });
});

it('stops the time on the way down: a slow lift adds nothing', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} haptics={false} onResult={result} />);
  await tick(1180);
  await act(async () => {
    fireEvent(pad(), 'pressIn');
  });
  await tick(500);
  await act(async () => {
    fireEvent.press(pad());
  });
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0].ms).toBe(180);
});

it('an activation with no press-in (a screen reader double tap) still ends the round', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} haptics={false} onResult={result} />);
  await tick(1320);
  await act(async () => {
    fireEvent.press(pad());
  });
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 320 });
});

it('a press before the signal is a jump start, and the signal never shows afterwards', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} timeLimitMs={500} haptics={false} onResult={result} />);
  await tick(600);
  await touch();
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toEqual({ correct: false, early: true, timedOut: false, ms: null });
  expect(screen.getByText('Too soon')).toBeTruthy();
  expect(screen.getByText('You tapped before the signal.')).toBeTruthy();
  await tick(10000);
  expect(screen.queryByText('Tap!')).toBeNull();
  expect(screen.queryByText('Now!')).toBeNull();
  expect(screen.getByText('Too soon')).toBeTruthy();
  expect(result).toHaveBeenCalledTimes(1);
});

it('reports once and ignores every extra press', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} timeLimitMs={2000} haptics={false} onResult={result} />);
  await tick(1200);
  await touch();
  await touch();
  await tick(5000);
  await touch();
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 200 });
  expect(screen.getByText('200 ms')).toBeTruthy();
});

it('with no time limit the signal waits for as long as it takes', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} haptics={false} onResult={result} />);
  await tick(61000);
  expect(result).not.toHaveBeenCalled();
  expect(screen.getByText('Tap!')).toBeTruthy();
  await touch();
  expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 60000 });
  expect(screen.getByText('Slow')).toBeTruthy();
});

it('times out as a miss when no tap comes in time, and a late tap changes nothing', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} timeLimitMs={800} haptics={false} onResult={result} />);
  await tick(1799);
  expect(result).not.toHaveBeenCalled();
  await tick(1);
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toEqual({ correct: false, early: false, timedOut: true, ms: null });
  expect(screen.getByText('Too slow')).toBeTruthy();
  expect(screen.getByText('No tap in time after the signal.')).toBeTruthy();
  await touch();
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(1);
});

it('the time limit counts from the signal, not from the start of the round', async () => {
  const result = jest.fn();
  await render(<ReactionTap round={R} timeLimitMs={500} haptics={false} onResult={result} />);
  await tick(1400);
  expect(result).not.toHaveBeenCalled();
  await touch();
  expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 400 });
});

it('changing the limit mid-signal moves the deadline: no fresh full time', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={R} timeLimitMs={3000} haptics={false} onResult={result} />);
  await tick(2000);
  await act(async () => {
    view.rerender(<ReactionTap round={R} timeLimitMs={1500} haptics={false} onResult={result} />);
  });
  await tick(499);
  expect(result).not.toHaveBeenCalled();
  await tick(1);
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toMatchObject({ timedOut: true });
});

it('a tap after the deadline is a timeout even if it beats the timer callback', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={R} timeLimitMs={3000} haptics={false} onResult={result} />);
  await tick(2500);
  // The deadline moves into the past; its timer is scheduled but has not run when the tap lands.
  await act(async () => {
    view.rerender(<ReactionTap round={R} timeLimitMs={1000} haptics={false} onResult={result} />);
  });
  expect(result).not.toHaveBeenCalled();
  await touch();
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toEqual({ correct: false, early: false, timedOut: true, ms: null });
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(1);
});

it('changing the limit after a result never reports again', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={R} timeLimitMs={3000} haptics={false} onResult={result} />);
  await tick(1100);
  await touch();
  await act(async () => {
    view.rerender(<ReactionTap round={R} timeLimitMs={200} haptics={false} onResult={result} />);
  });
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 100 });
});

it('a new round clears the result and waits again from zero', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={R} timeLimitMs={2000} haptics={false} onResult={result} />);
  await tick(1250);
  await touch();
  await act(async () => {
    view.rerender(<ReactionTap round={S} timeLimitMs={2000} haptics={false} onResult={result} />);
  });
  expect(screen.getByText('Wait…')).toBeTruthy();
  expect(screen.queryByText('250 ms')).toBeNull();
  await tick(399);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(1);
  expect(screen.getByText('Tap!')).toBeTruthy();
  await tick(150);
  await touch();
  expect(result).toHaveBeenCalledTimes(2);
  expect(result.mock.calls[1][0]).toMatchObject({ correct: true, ms: 150 });
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(2);
});

it('a new round after a jump start plays normally', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={R} haptics={false} onResult={result} />);
  await tick(100);
  await touch();
  await act(async () => {
    view.rerender(<ReactionTap round={S} haptics={false} onResult={result} />);
  });
  await tick(400);
  expect(screen.getByText('Tap!')).toBeTruthy();
  await tick(90);
  await touch();
  expect(result).toHaveBeenCalledTimes(2);
  expect(result.mock.calls[0][0].early).toBe(true);
  expect(result.mock.calls[1][0]).toMatchObject({ correct: true, ms: 90 });
  expect(screen.getByText('Lightning')).toBeTruthy();
});

it('changing the key starts a new round', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap key="a" round={R} haptics={false} onResult={result} />);
  await tick(1100);
  await touch();
  await act(async () => {
    view.rerender(<ReactionTap key="b" round={R} haptics={false} onResult={result} />);
  });
  expect(screen.getByText('Wait…')).toBeTruthy();
  await tick(1000);
  expect(screen.getByText('Tap!')).toBeTruthy();
});

it('calls the latest onResult, not the one in place when the round started', async () => {
  const first = jest.fn();
  const second = jest.fn();
  const view = await render(<ReactionTap round={R} haptics={false} onResult={first} />);
  await tick(500);
  await act(async () => {
    view.rerender(<ReactionTap round={R} haptics={false} onResult={second} />);
  });
  await tick(700);
  await touch();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
  expect(second.mock.calls[0][0]).toMatchObject({ correct: true, ms: 200 });
});

/** The id of the timer the component set with this delay, so a test can check that exact timer was cleared. */
function timerWith(set: jest.SpyInstance, delay: number) {
  const i = set.mock.calls.findIndex((c) => c[1] === delay);
  expect(i).toBeGreaterThanOrEqual(0);
  return set.mock.results[i].value as unknown;
}

it('unmounting clears the wait timer: no signal, no report', async () => {
  const result = jest.fn();
  const set = jest.spyOn(globalThis, 'setTimeout');
  const cleared = jest.spyOn(globalThis, 'clearTimeout');
  const view = await render(<ReactionTap round={{ waitMs: 1234 }} timeLimitMs={500} haptics={false} onResult={result} />);
  const wait = timerWith(set, 1234);
  await tick(300);
  expect(cleared).not.toHaveBeenCalledWith(wait);
  await act(async () => {
    view.unmount();
  });
  expect(cleared).toHaveBeenCalledWith(wait);
  await tick(5000);
  expect(result).not.toHaveBeenCalled();
  set.mockRestore();
  cleared.mockRestore();
});

it('unmounting during the signal clears the time limit timer', async () => {
  const result = jest.fn();
  const set = jest.spyOn(globalThis, 'setTimeout');
  const cleared = jest.spyOn(globalThis, 'clearTimeout');
  const view = await render(<ReactionTap round={R} timeLimitMs={567} haptics={false} onResult={result} />);
  await tick(1000);
  const limit = timerWith(set, 567);
  await tick(100);
  expect(cleared).not.toHaveBeenCalledWith(limit);
  await act(async () => {
    view.unmount();
  });
  expect(cleared).toHaveBeenCalledWith(limit);
  await tick(5000);
  expect(result).not.toHaveBeenCalled();
  set.mockRestore();
  cleared.mockRestore();
});

it('an inline round literal does not restart the wait when the parent re-renders', async () => {
  const result = jest.fn();
  const view = await render(<ReactionTap round={{ waitMs: 1000 }} haptics={false} onResult={result} />);
  await tick(700);
  await act(async () => {
    view.rerender(<ReactionTap round={{ waitMs: 1000 }} haptics={false} onResult={result} />);
  });
  await tick(299);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(1);
  expect(screen.getByText('Tap!')).toBeTruthy();
  await act(async () => {
    view.rerender(<ReactionTap round={{ waitMs: 1000 }} haptics={false} onResult={result} />);
  });
  expect(screen.getByText('Tap!')).toBeTruthy();
  await tick(210);
  await touch();
  await act(async () => {
    view.rerender(<ReactionTap round={{ waitMs: 1000 }} haptics={false} onResult={result} />);
  });
  expect(screen.getByText('210 ms')).toBeTruthy();
  expect(result).toHaveBeenCalledTimes(1);
});

it('under StrictMode the wait runs once, re-renders do not restart it, and it reports once', async () => {
  const result = jest.fn();
  const el = () => (
    <StrictMode>
      <ReactionTap round={{ waitMs: 1000 }} timeLimitMs={800} haptics={false} onResult={result} />
    </StrictMode>
  );
  const view = await render(el());
  await tick(600);
  await act(async () => {
    view.rerender(el());
  });
  await tick(399);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(1);
  expect(screen.getByText('Tap!')).toBeTruthy();
  await tick(800);
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0]).toMatchObject({ timedOut: true });
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(1);
});

it('a jump start under StrictMode reports once and never shows the signal', async () => {
  const result = jest.fn();
  await render(
    <StrictMode>
      <ReactionTap round={R} haptics={false} onResult={result} />
    </StrictMode>,
  );
  await tick(500);
  await touch();
  await tick(5000);
  expect(result).toHaveBeenCalledTimes(1);
  expect(result.mock.calls[0][0].early).toBe(true);
  expect(screen.queryByText('Tap!')).toBeNull();
});

describe('when its effects run again (a hidden screen shown again)', () => {
  const el = (mode: 'visible' | 'hidden', onResult: (r: unknown) => void) => (
    <Activity mode={mode}>
      <ReactionTap round={R} timeLimitMs={2000} haptics={false} onResult={onResult} />
    </Activity>
  );

  it('the wait is not restarted', async () => {
    const result = jest.fn();
    const view = await render(el('visible', result));
    await tick(600);
    await act(async () => {
      view.rerender(el('hidden', result));
    });
    await act(async () => {
      view.rerender(el('visible', result));
    });
    await tick(399);
    expect(screen.queryByText('Tap!')).toBeNull();
    await tick(1);
    expect(screen.getByText('Tap!')).toBeTruthy();
  });

  it('a finished round stays finished', async () => {
    const result = jest.fn();
    const view = await render(el('visible', result));
    await tick(1300);
    await touch();
    await act(async () => {
      view.rerender(el('hidden', result));
    });
    await act(async () => {
      view.rerender(el('visible', result));
    });
    await tick(10000);
    expect(result).toHaveBeenCalledTimes(1);
    expect(result.mock.calls[0][0]).toMatchObject({ correct: true, ms: 300 });
    expect(screen.getByText('300 ms')).toBeTruthy();
  });

  it('a jump start stays a jump start: the signal does not come back', async () => {
    const result = jest.fn();
    const view = await render(el('visible', result));
    await tick(200);
    await touch();
    await act(async () => {
      view.rerender(el('hidden', result));
    });
    await act(async () => {
      view.rerender(el('visible', result));
    });
    await tick(10000);
    expect(result).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Tap!')).toBeNull();
    expect(screen.getByText('Too soon')).toBeTruthy();
  });
});

it('a seed gives the same wait every time, and the wait range is honoured', async () => {
  const { waitMs } = createReactionRound({ seed: 7, minWaitMs: 500, maxWaitMs: 900 });
  await render(<ReactionTap seed={7} minWaitMs={500} maxWaitMs={900} haptics={false} />);
  await tick(waitMs - 1);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(1);
  expect(screen.getByText('Tap!')).toBeTruthy();
});

it('with no seed it makes a random round after mount, inside the range', async () => {
  const result = jest.fn();
  await render(<ReactionTap minWaitMs={500} maxWaitMs={900} haptics={false} onResult={result} />);
  expect(screen.getByText('Wait…')).toBeTruthy();
  await tick(499);
  expect(screen.queryByText('Tap!')).toBeNull();
  await tick(401);
  expect(screen.getByText('Tap!')).toBeTruthy();
});

it('throws a clear error for a round that cannot be played', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<ReactionTap round={{ waitMs: -5 }} />)).rejects.toThrow(/invalid round/);
});
