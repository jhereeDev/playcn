import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { LevelPicker } from './level-picker';
import { withResult, type LevelProgress } from './level-picker.logic';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const P: LevelProgress = { 1: { stars: 3 }, 2: { stars: 2 } };
const press = (label: string) => act(async () => { fireEvent.press(screen.getByLabelText(label)); });

beforeEach(() => jest.clearAllMocks());

it('draws one button per level', async () => {
  await render(<LevelPicker count={8} progress={P} />);
  expect(screen.getAllByRole('button')).toHaveLength(8);
  expect(screen.getByLabelText('Level 1, done, 3 of 3 stars')).toBeTruthy();
  expect(screen.getByLabelText('Level 2, done, 2 of 3 stars')).toBeTruthy();
  expect(screen.getByLabelText('Level 3, open')).toBeTruthy();
  expect(screen.getByLabelText('Level 4, locked')).toBeTruthy();
  expect(screen.getByLabelText('Level 8, locked')).toBeTruthy();
});

it('holds the count between 1 and 500 and works with no progress', async () => {
  const view = await render(<LevelPicker count={0} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByLabelText('Level 1, open')).toBeTruthy();
  await view.rerender(<LevelPicker count={3} progress={null as unknown as LevelProgress} />);
  expect(screen.getAllByRole('button')).toHaveLength(3);
});

it('pressing an open level calls onSelect once with its number', async () => {
  const select = jest.fn();
  await render(<LevelPicker count={5} progress={P} onSelect={select} haptics={false} />);
  await press('Level 3, open');
  expect(select).toHaveBeenCalledTimes(1);
  expect(select).toHaveBeenCalledWith(3);
});

it('pressing a done level calls onSelect, so it can be replayed', async () => {
  const select = jest.fn();
  await render(<LevelPicker count={5} progress={P} onSelect={select} haptics={false} />);
  await press('Level 1, done, 3 of 3 stars');
  expect(select).toHaveBeenCalledTimes(1);
  expect(select).toHaveBeenCalledWith(1);
});

it('pressing a locked level calls nothing', async () => {
  const select = jest.fn();
  await render(<LevelPicker count={5} progress={P} onSelect={select} haptics={false} />);
  await press('Level 4, locked');
  await press('Level 5, locked');
  expect(select).not.toHaveBeenCalled();
});

it('marks locked tiles as disabled, and only those', async () => {
  await render(<LevelPicker count={4} progress={P} />);
  expect(screen.getByLabelText('Level 4, locked')).toBeDisabled();
  expect(screen.getByLabelText('Level 3, open')).toBeEnabled();
  expect(screen.getByLabelText('Level 1, done, 3 of 3 stars')).toBeEnabled();
});

it("opens everything with unlock='all' and a few with unlockAhead", async () => {
  const select = jest.fn();
  const view = await render(<LevelPicker count={5} progress={P} unlock="all" onSelect={select} haptics={false} />);
  expect(screen.queryByLabelText(/locked/)).toBeNull();
  await press('Level 5, open');
  expect(select).toHaveBeenCalledWith(5);
  await view.rerender(<LevelPicker count={6} progress={P} unlockAhead={2} onSelect={select} haptics={false} />);
  expect(screen.getByLabelText('Level 4, open')).toBeTruthy();
  expect(screen.getByLabelText('Level 5, locked')).toBeTruthy();
});

it('shows the title with the stars earned out of the total', async () => {
  await render(<LevelPicker count={8} progress={P} title="World 1" />);
  expect(screen.getByRole('header', { name: 'World 1' })).toBeTruthy();
  expect(screen.getByText('5 of 24 stars')).toBeTruthy();
});

it('draws no heading and no summary without a title', async () => {
  await render(<LevelPicker count={8} progress={P} />);
  expect(screen.queryByRole('header')).toBeNull();
  expect(screen.queryByText(/of 24 stars/)).toBeNull();
});

it('showStars={false} hides the stars, the summary and the star count in labels', async () => {
  const view = await render(<LevelPicker count={8} progress={P} title="World 1" />);
  const withStars = JSON.stringify(view.toJSON()).split('RNSVGPath').length;
  await view.rerender(<LevelPicker count={8} progress={P} title="World 1" showStars={false} />);
  expect(screen.getByText('World 1')).toBeTruthy();
  expect(screen.queryByText(/stars/)).toBeNull();
  expect(screen.queryByLabelText(/stars/)).toBeNull();
  expect(screen.getByLabelText('Level 1, done')).toBeTruthy();
  expect(screen.getByLabelText('Level 2, done')).toBeTruthy();
  // Two done tiles: three stars each become one tick each.
  expect(JSON.stringify(view.toJSON()).split('RNSVGPath').length).toBeLessThan(withStars);
});

it('ticks on a chosen level and warns on a locked one, unless haptics are off', async () => {
  const view = await render(<LevelPicker count={5} progress={P} />);
  await press('Level 3, open');
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  await press('Level 5, locked');
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('warning');
  jest.clearAllMocks();
  await view.rerender(<LevelPicker count={5} progress={P} haptics={false} />);
  await press('Level 3, open');
  await press('Level 5, locked');
  expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
});

it('unlocks the next level when the parent records a result', async () => {
  function Game() {
    const [progress, setProgress] = useState<LevelProgress>({});
    return <LevelPicker count={3} progress={progress} haptics={false} onSelect={(level) => setProgress((p) => withResult(p, level, 2))} />;
  }
  await render(<Game />);
  expect(screen.getByLabelText('Level 2, locked')).toBeTruthy();
  await press('Level 1, open');
  expect(screen.getByLabelText('Level 1, done, 2 of 3 stars')).toBeTruthy();
  expect(screen.getByLabelText('Level 2, open')).toBeTruthy();
  expect(screen.getByLabelText('Level 3, locked')).toBeTruthy();
  await press('Level 2, open');
  await press('Level 3, open');
  expect(screen.queryByLabelText(/open|locked/)).toBeNull();
});
