import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { WhatComesNext } from './what-comes-next';
import type { SequenceRound } from './what-comes-next.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const N: SequenceRound = { kind: 'numbers', items: [3, 6, 9, 12, 15], options: [17, 18, 21, 16], answer: 1, why: 'Add 3 each time.' };
const star = { shape: 'star', ink: 'red', fill: 'solid' } as const;
const ring = { shape: 'circle', ink: 'blue', fill: 'outline' } as const;
const S: SequenceRound = { kind: 'shapes', items: [star, ring, star, ring, star, ring], options: [ring, star], answer: 1, why: 'Two shapes take turns.' };

it('reads the row aloud with its gap, and asks', async () => {
  await render(<WhatComesNext round={N} haptics={false} />);
  expect(screen.getByText('What number comes next?')).toBeTruthy();
  expect(screen.getByLabelText('3, 6, 9, 12, 15, then blank')).toBeTruthy();
  expect(screen.getByText('?')).toBeTruthy();
});

it('takes the first tap once, marks it, fills the gap and says the rule', async () => {
  const answer = jest.fn();
  await render(<WhatComesNext round={N} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByLabelText('17'));
    fireEvent.press(screen.getByLabelText('18'));
  });
  expect(answer).toHaveBeenCalledTimes(1);
  expect(answer.mock.calls[0][0]).toMatchObject({ correct: false, picked: 0, answer: 1 });
  expect(screen.getByLabelText('18, right answer')).toBeTruthy();
  expect(screen.getByLabelText('17, your answer, wrong')).toBeTruthy();
  expect(screen.queryByText('?')).toBeNull();
  expect(screen.getByText('Add 3 each time.')).toBeTruthy();
});

it('plays shape rounds with spoken names', async () => {
  const answer = jest.fn();
  await render(<WhatComesNext round={S} haptics={false} onAnswer={answer} />);
  expect(screen.getByText('What comes next?')).toBeTruthy();
  await act(async () => {
    fireEvent(screen.getByLabelText('solid red star'), 'pressIn');
    fireEvent.press(screen.getByLabelText('solid red star'));
  });
  expect(answer.mock.calls[0][0].correct).toBe(true);
  expect(screen.getByText(/^Right · \d+\.\d\ds$/)).toBeTruthy();
});

it('an inline round literal does not restart on re-render; a new round does', async () => {
  const answer = jest.fn();
  const view = await render(<WhatComesNext round={{ ...N }} haptics={false} onAnswer={answer} />);
  await act(async () => {
    fireEvent.press(screen.getByLabelText('18'));
  });
  await act(async () => {
    view.rerender(<WhatComesNext round={{ ...N }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.getByText(/^Right/)).toBeTruthy();
  await act(async () => {
    view.rerender(<WhatComesNext round={{ ...N, items: [1, 4, 7, 10, 13], options: [16, 15], answer: 0 }} haptics={false} onAnswer={answer} />);
  });
  expect(screen.queryByText(/^Right/)).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByLabelText('16'));
  });
  expect(answer).toHaveBeenCalledTimes(2);
});

it('throws clearly for a bad round or an ink with no colour', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<WhatComesNext round={{ ...N, answer: 7 }} />)).rejects.toThrow(/invalid round/);
  const teal = { ...S, options: [ring, { ...star, ink: 'teal' }] } as SequenceRound;
  await expect(render(<WhatComesNext round={teal} />)).rejects.toThrow(/no colour for "teal"/);
});

describe('time limit', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('times out as a miss, fills the gap, and a late tap changes nothing', async () => {
    const answer = jest.fn();
    await render(<WhatComesNext round={N} timeLimitMs={1500} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer.mock.calls[0][0]).toMatchObject({ picked: null, timedOut: true, ms: 1500 });
    expect(screen.getByText("Time's up")).toBeTruthy();
    expect(screen.queryByText('?')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('18, right answer'));
    });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('a new round after a timeout starts clean', async () => {
    const answer = jest.fn();
    const view = await render(<WhatComesNext round={N} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await act(async () => {
      view.rerender(<WhatComesNext round={{ ...N, items: [1, 4, 7, 10, 13], options: [16, 15], answer: 0 }} timeLimitMs={1000} haptics={false} onAnswer={answer} />);
    });
    expect(answer).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('16'));
    });
    expect(answer.mock.calls[1][0]).toMatchObject({ correct: true, timedOut: false });
  });
});
