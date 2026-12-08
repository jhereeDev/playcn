import * as Haptics from 'expo-haptics';
import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';

import { ResultsScreen } from './results-screen';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

const buzz = Haptics.notificationAsync as jest.Mock;
const nothing = () => {};

beforeEach(() => buzz.mockClear());

it('shows the headline, the stars, the score and the stat rows, each with a spoken label', async () => {
  await render(<ResultsScreen correct={8} rounds={10} bestStreak={5} averageMs={840} title="Colour clash" onPlayAgain={nothing} haptics={false} />);
  expect(screen.getByRole('header')).toHaveTextContent('Strong run');
  expect(screen.getByText('Colour clash')).toBeTruthy();
  expect(screen.getByLabelText('2 of 3 stars')).toBeTruthy();
  expect(screen.getByLabelText('8 of 10 right')).toBeTruthy();
  expect(screen.getByLabelText('Best streak: 5')).toBeTruthy();
  expect(screen.getByLabelText('Average time: 0.84s')).toBeTruthy();
  // The score is drawn large, so it is not repeated as a row.
  expect(screen.queryByText('Right')).toBeNull();
});

it('leaves out the rows it has no numbers for', async () => {
  await render(<ResultsScreen correct={2} rounds={10} averageMs={null} onPlayAgain={nothing} haptics={false} />);
  expect(screen.getByText('Keep at it')).toBeTruthy();
  expect(screen.getByLabelText('0 of 3 stars')).toBeTruthy();
  expect(screen.queryByText('Best streak')).toBeNull();
  expect(screen.queryByText('Average time')).toBeNull();
});

it('follows custom thresholds', async () => {
  await render(<ResultsScreen correct={5} rounds={10} thresholds={[0.5, 0.2, 0.3]} onPlayAgain={nothing} haptics={false} />);
  expect(screen.getByLabelText('3 of 3 stars')).toBeTruthy();
});

it('survives junk numbers', async () => {
  await render(<ResultsScreen correct={NaN} rounds={0} onPlayAgain={nothing} />);
  expect(screen.getByText('Nothing played')).toBeTruthy();
  expect(screen.getByLabelText('0 of 0 right')).toBeTruthy();
  expect(screen.getByLabelText('0 of 3 stars')).toBeTruthy();
  expect(buzz).not.toHaveBeenCalled();
});

it('Play again, Share and Home each call their handler once', async () => {
  const again = jest.fn();
  const share = jest.fn();
  const home = jest.fn();
  await render(<ResultsScreen correct={8} rounds={10} title="Colour clash" onPlayAgain={again} onShare={share} onHome={home} haptics={false} />);
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Play again' }));
  });
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Share' }));
  });
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Home' }));
  });
  expect(again).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith('I got 8 of 10 in Colour clash.');
  expect(home).toHaveBeenCalledTimes(1);
});

it('has only Play again when no other handler is given', async () => {
  await render(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} haptics={false} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByText('Share')).toBeNull();
  expect(screen.queryByText('Home')).toBeNull();
});

it('takes its own words for the share and home buttons', async () => {
  await render(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} onShare={nothing} shareLabel="Send to a friend" onHome={nothing} homeLabel="All games" haptics={false} />);
  expect(screen.getByRole('button', { name: 'Send to a friend' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'All games' })).toBeTruthy();
  expect(screen.queryByText('Share')).toBeNull();
});

it('shows the New best badge only when the old best was beaten', async () => {
  const view = await render(<ResultsScreen correct={8} rounds={10} previousBest={6} onPlayAgain={nothing} haptics={false} />);
  expect(screen.getByText('New best')).toBeTruthy();
  expect(screen.getByLabelText('Personal best: Up from 6')).toBeTruthy();
  await view.rerender(<ResultsScreen correct={8} rounds={10} previousBest={8} onPlayAgain={nothing} haptics={false} />);
  expect(screen.queryByText('New best')).toBeNull();
  expect(screen.queryByText('Personal best')).toBeNull();
  await view.rerender(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} haptics={false} />);
  expect(screen.queryByText('New best')).toBeNull();
});

it('draws children between the stats and the buttons', async () => {
  await render(
    <ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} haptics={false}>
      <Text>Come back tomorrow</Text>
    </ResultsScreen>,
  );
  expect(screen.getByText('Come back tomorrow')).toBeTruthy();
});

it('buzzes once when it appears with a star', async () => {
  const view = await render(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} />);
  expect(buzz).toHaveBeenCalledTimes(1);
  expect(buzz).toHaveBeenCalledWith('success');
  await view.rerender(<ResultsScreen correct={10} rounds={10} onPlayAgain={nothing} />);
  expect(buzz).toHaveBeenCalledTimes(1);
});

it('does not buzz twice under StrictMode', async () => {
  await render(
    <StrictMode>
      <ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} />
    </StrictMode>,
  );
  expect(buzz).toHaveBeenCalledTimes(1);
});

it('does not buzz with haptics off, with no stars, or on web', async () => {
  await render(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} haptics={false} />);
  await render(<ResultsScreen correct={1} rounds={10} onPlayAgain={nothing} />);
  const os = Platform.OS;
  Platform.OS = 'web';
  try {
    await render(<ResultsScreen correct={8} rounds={10} onPlayAgain={nothing} />);
  } finally {
    Platform.OS = os;
  }
  expect(buzz).not.toHaveBeenCalled();
});
