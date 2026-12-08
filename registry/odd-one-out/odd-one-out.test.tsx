import { Activity, StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Glyph } from './glyphs';
import { OddOneOut } from './odd-one-out';
import type { OddRound } from './odd-one-out.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const g = (shape: Glyph['shape'], ink: string, fill: Glyph['fill']): Glyph => ({ shape, ink, fill });
// The purple one is odd: the others are all red. Shapes are all different, fills all solid.
const R: OddRound = { items: [g('star', 'red', 'solid'), g('circle', 'red', 'solid'), g('diamond', 'purple', 'solid'), g('square', 'red', 'solid')], answer: 2, trait: 'ink' };

it('names each shape for screen readers and asks the question', async () => {
  await render(<OddOneOut round={R} haptics={false} />);
  expect(screen.getByText('Which one is the odd one out?')).toBeTruthy();
  expect(screen.getByLabelText('solid purple diamond')).toBeTruthy();
  expect(screen.getByLabelText('solid red circle')).toBeTruthy();
});

it('reports the first tap once, marks right and wrong, and explains', async () => {
  const answer = jest.fn();
  await render(<OddOneOut round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByLabelText('solid red circle'));
    fireEvent.press(screen.getByLabelText('solid purple diamond'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, picked: 1, answer: 2 });
  expect(screen.getByText('Not quite')).toBeTruthy();
  expect(screen.getByText('The others are all red.')).toBeTruthy();
  expect(screen.getByLabelText('solid purple diamond, the odd one out')).toBeTruthy();
  expect(screen.getByLabelText('solid red circle, your answer, wrong')).toBeTruthy();
});

it('a right answer shows the time', async () => {
  const answer = jest.fn();
  await render(<OddOneOut round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent(screen.getByLabelText('solid purple diamond'), 'pressIn');
    fireEvent.press(screen.getByLabelText('solid purple diamond'));
  });
  expect(answer.mock.calls[0][0].correct).toBe(true);
  expect(screen.getByText(/^Right · \d+\.\d\ds$/)).toBeTruthy();
});

it('a new round unlocks and clears', async () => {
  const answer = jest.fn();
  const view = await render(<OddOneOut round={R} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByLabelText('solid purple diamond'));
  });
  const next: OddRound = { ...R, items: R.items.map((x) => (x.shape === 'diamond' ? { ...x, shape: 'hexagon' as const } : x)) };
  await act(async () => {
    view.rerender(<OddOneOut round={next} haptics={false} onAnswer={answer} />);
  });
  expect(screen.queryByText(/^Right/)).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByLabelText('solid purple hexagon'));
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

it('seeded rounds render straight away', async () => {
  await render(<OddOneOut seed={3} count={6} haptics={false} />);
  expect(screen.getAllByRole('button')).toHaveLength(6);
});

it('throws a clear error for an ink with no colour or an unfair round', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<OddOneOut seed={1} inks={['teal', 'pink']} />)).rejects.toThrow(/no colour for "teal", "pink"/);
  await expect(render(<OddOneOut seed={1} inks={['teal', 'pink']} inkColors={{ teal: '#0A8', pink: '#E4A' }} />)).resolves.toBeTruthy();
  await expect(render(<OddOneOut round={{ ...R, answer: 0 }} />)).rejects.toThrow(/invalid round/);
});

describe('time limit', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('times out as a miss, and a late tap changes nothing', async () => {
    const answer = jest.fn();
    await render(<OddOneOut round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, picked: null, timedOut: true, ms: 2000 });
    expect(screen.getByText("Time's up")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('solid purple diamond, the odd one out'));
    });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('changing the limit after an answer never reports again; mid-round it keeps the clock', async () => {
    const answer = jest.fn();
    const view = await render(<OddOneOut round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    await act(async () => {
      view.rerender(<OddOneOut round={R} timeLimitMs={2500} haptics={false} onAnswer={answer} />);
    });
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, ms: 2500 });
    await act(async () => {
      view.rerender(<OddOneOut round={R} timeLimitMs={9000} haptics={false} onAnswer={answer} />);
      jest.advanceTimersByTime(10000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('a tap after the deadline is a timeout even if it beats the timer callback', async () => {
    const answer = jest.fn();
    const view = await render(<OddOneOut round={R} timeLimitMs={3000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    await act(async () => {
      view.rerender(<OddOneOut round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
    });
    await act(async () => {
      fireEvent(screen.getByLabelText('solid purple diamond'), 'pressIn');
      fireEvent.press(screen.getByLabelText('solid purple diamond'));
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, correct: false, picked: null, ms: 1000 });
  });

  it('a new round after a timeout starts clean: it does not inherit the expiry', async () => {
    const answer = jest.fn();
    const view = await render(<OddOneOut round={R} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    const next: OddRound = { ...R, items: R.items.map((x) => (x.shape === 'diamond' ? { ...x, shape: 'hexagon' as const } : x)) };
    await act(async () => {
      view.rerender(<OddOneOut round={next} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Time's up")).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('solid purple hexagon'));
    });
    expect(answer).toHaveBeenCalledTimes(2);
    expect(answer.mock.calls[1][0]).toMatchObject({ correct: true, timedOut: false });
  });

  it('an answered round stays answered when its effects run again (a hidden screen shown again)', async () => {
    const answer = jest.fn();
    const el = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <OddOneOut round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />
      </Activity>
    );
    const view = await render(el('visible'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('solid purple diamond'));
    });
    await act(async () => {
      view.rerender(el('hidden'));
    });
    await act(async () => {
      view.rerender(el('visible'));
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ correct: true, timedOut: false });
  });

  it('times out once under StrictMode', async () => {
    const answer = jest.fn();
    await render(
      <StrictMode>
        <OddOneOut round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />
      </StrictMode>,
    );
    await act(async () => {
      jest.advanceTimersByTime(2500);
    });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('a limit raised in the same moment the old one expires takes the expiry back', async () => {
    const answer = jest.fn();
    const view = await render(<OddOneOut round={R} timeLimitMs={2000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(2000);
      view.rerender(<OddOneOut round={R} timeLimitMs={9000} haptics={false} onAnswer={answer} />);
    });
    expect(answer).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(7000);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ timedOut: true, ms: 9000 });
  });
});
