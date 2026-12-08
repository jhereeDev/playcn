import { Activity, StrictMode, useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { GameSession, type SessionRound } from './game-session';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** A stand-in game: two buttons, right and wrong. */
function Game({ round, report }: Pick<SessionRound, 'round' | 'report'>) {
  return (
    <>
      <Text>Game {round}</Text>
      <Pressable accessibilityRole="button" onPress={() => report(true, 500)}>
        <Text>Right</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => report(false)}>
        <Text>Wrong</Text>
      </Pressable>
    </>
  );
}

const play = (r: SessionRound) => <Game key={r.key} round={r.round} report={r.report} />;

it('auto-advances, tracks the streak, and summarises once at the end', async () => {
  const finish = jest.fn();
  await render(<GameSession rounds={3} onFinish={finish} haptics={false}>{play}</GameSession>);
  expect(screen.getByText('Round 1 of 3')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Right'));
  });
  expect(screen.getByText('Streak 1')).toBeTruthy();
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(screen.getByText('Game 1')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Wrong'));
  });
  await act(async () => {
    jest.advanceTimersByTime(2200);
  });
  await act(async () => {
    fireEvent.press(screen.getByText('Right'));
  });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(finish).toHaveBeenCalledTimes(1);
  expect(finish.mock.calls[0][0]).toMatchObject({ rounds: 3, correct: 2, best: 1, averageMs: 500 });
  expect(screen.getByText('Good run')).toBeTruthy();
  expect(screen.getByText('2 of 3 right')).toBeTruthy();
});

it('counts a round once: double reports and reports from an old round are ignored', async () => {
  const onRound = jest.fn();
  let old: SessionRound['report'] | null = null;
  await render(
    <GameSession rounds={3} onRound={onRound} autoAdvance={false} haptics={false}>
      {(r) => {
        if (r.round === 0) old = r.report;
        return play(r);
      }}
    </GameSession>,
  );
  await act(async () => {
    fireEvent.press(screen.getByText('Right'));
    fireEvent.press(screen.getByText('Wrong'));
  });
  expect(onRound).toHaveBeenCalledTimes(1);
  // Waits for Next when auto-advance is off.
  await act(async () => {
    jest.advanceTimersByTime(10000);
  });
  expect(screen.getByText('Game 0')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Next'));
  });
  expect(screen.getByText('Game 1')).toBeTruthy();
  await act(async () => {
    old!(false);
  });
  expect(onRound).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Next')).toBeNull();
});

it('Next cancels the pending auto-advance, so no round is skipped', async () => {
  await render(<GameSession rounds={3} haptics={false}>{play}</GameSession>);
  await act(async () => {
    fireEvent.press(screen.getByText('Right'));
  });
  await act(async () => {
    fireEvent.press(screen.getByText('Next'));
  });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(screen.getByText('Game 1')).toBeTruthy();
});

it('Play again starts a fresh run with fresh game keys', async () => {
  const keys: string[] = [];
  await render(
    <GameSession rounds={1} haptics={false}>
      {(r) => {
        keys.push(r.key);
        return play(r);
      }}
    </GameSession>,
  );
  await act(async () => {
    fireEvent.press(screen.getByText('Right'));
  });
  await act(async () => {
    fireEvent.press(screen.getByText('See results'));
  });
  expect(screen.getByText('Perfect run')).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText('Play again'));
  });
  expect(screen.getByText('Round 1 of 1')).toBeTruthy();
  expect(new Set(keys).size).toBe(2);
});

it('a custom summary replaces the default', async () => {
  await render(
    <GameSession rounds={1} haptics={false} renderSummary={(s, again) => <Text onPress={again}>Score {s.correct}</Text>}>
      {play}
    </GameSession>,
  );
  await act(async () => {
    fireEvent.press(screen.getByText('Wrong'));
  });
  await act(async () => {
    jest.advanceTimersByTime(2200);
  });
  expect(screen.getByText('Score 0')).toBeTruthy();
});

/** A game that answers as soon as it mounts, from an effect. */
function Instant({ round, report }: Pick<SessionRound, 'round' | 'report'>) {
  useEffect(() => {
    report(round % 2 === 0, 100);
  }, [round, report]);
  return null;
}

it('auto-advances under StrictMode when a game reports from a mount effect', async () => {
  const onFinish = jest.fn();
  await render(
    <StrictMode>
      <GameSession rounds={3} onFinish={onFinish} autoAdvance={{ right: 10, wrong: 10 }} haptics={false}>
        {({ key, round, report }) => <Instant key={key} round={round} report={report} />}
      </GameSession>
    </StrictMode>,
  );
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      jest.advanceTimersByTime(20);
    });
  }
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(onFinish.mock.calls[0][0]).toMatchObject({ rounds: 3, correct: 2 });
});

it('a pending auto-advance survives the session being hidden and shown again', async () => {
  const onFinish = jest.fn();
  const el = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <GameSession rounds={3} onFinish={onFinish} autoAdvance={{ right: 1000, wrong: 1000 }} haptics={false}>
        {({ key, round, report }) => <Instant key={key} round={round} report={report} />}
      </GameSession>
    </Activity>
  );
  const view = await render(el('visible'));
  await act(async () => {
    view.rerender(el('hidden'));
  });
  await act(async () => {
    view.rerender(el('visible'));
  });
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
  }
  expect(onFinish).toHaveBeenCalledTimes(1);
});
