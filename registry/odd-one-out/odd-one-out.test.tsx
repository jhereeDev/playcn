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
