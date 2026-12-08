import { Activity, StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react-native';

import { Countdown, Lives, RoundDots, Score, Streak, TimerBar } from './game-hud';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

it('labels lives, score, streak and rounds for screen readers', async () => {
  await render(
    <>
      <Lives lives={2} max={3} />
      <Score value={40} />
      <Streak count={4} />
      <RoundDots total={5} results={[true, false]} />
    </>,
  );
  expect(screen.getByLabelText('2 of 3 lives left')).toBeTruthy();
  expect(screen.getByLabelText('Score 40')).toBeTruthy();
  expect(screen.getByLabelText('Streak 4')).toBeTruthy();
  expect(screen.getByLabelText('Round 3 of 5. 1 right, 1 wrong.')).toBeTruthy();
});

it('keeps lives inside 0..max', async () => {
  await render(<Lives lives={-2} max={3} />);
  expect(screen.getByLabelText('0 of 3 lives left')).toBeTruthy();
});

it('the timer bar ends once, at its duration', async () => {
  const end = jest.fn();
  await render(<TimerBar durationMs={3000} onEnd={end} showClock />);
  expect(screen.getByText('0:03')).toBeTruthy();
  await tick(2900);
  expect(end).not.toHaveBeenCalled();
  await tick(200);
  expect(end).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Time is up')).toBeTruthy();
  await tick(10000);
  expect(end).toHaveBeenCalledTimes(1);
});

it('a paused timer bar keeps its time left and carries on', async () => {
  const end = jest.fn();
  const view = await render(<TimerBar durationMs={3000} onEnd={end} />);
  await tick(1000);
  await view.rerender(<TimerBar durationMs={3000} running={false} onEnd={end} />);
  await tick(60000);
  expect(end).not.toHaveBeenCalled();
  await view.rerender(<TimerBar durationMs={3000} onEnd={end} />);
  await tick(1900);
  expect(end).not.toHaveBeenCalled();
  await tick(200);
  expect(end).toHaveBeenCalledTimes(1);
});

it('the timer bar calls the latest onEnd and survives StrictMode', async () => {
  const first = jest.fn();
  const second = jest.fn();
  const view = await render(<StrictMode><TimerBar durationMs={1000} onEnd={first} /></StrictMode>);
  await view.rerender(<StrictMode><TimerBar durationMs={1000} onEnd={second} /></StrictMode>);
  await tick(1100);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

it('an unmounted timer bar never fires', async () => {
  const end = jest.fn();
  const view = await render(<TimerBar durationMs={1000} onEnd={end} />);
  await view.unmount();
  await tick(5000);
  expect(end).not.toHaveBeenCalled();
});

it('counts down, says Go, then calls onDone once and draws nothing', async () => {
  const done = jest.fn();
  await render(<Countdown stepMs={500} onDone={done} />);
  expect(screen.getByText('3')).toBeTruthy();
  await tick(500);
  expect(screen.getByText('2')).toBeTruthy();
  await tick(500);
  expect(screen.getByText('1')).toBeTruthy();
  await tick(500);
  expect(screen.getByText('Go')).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
  await tick(500);
  expect(done).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Go')).toBeNull();
});

it('a countdown shown again after being hidden does not call onDone twice', async () => {
  const done = jest.fn();
  const view = await render(<Activity mode="visible"><Countdown from={1} goLabel="" stepMs={300} onDone={done} /></Activity>);
  await tick(400);
  expect(done).toHaveBeenCalledTimes(1);
  await view.rerender(<Activity mode="hidden"><Countdown from={1} goLabel="" stepMs={300} onDone={done} /></Activity>);
  await view.rerender(<Activity mode="visible"><Countdown from={1} goLabel="" stepMs={300} onDone={done} /></Activity>);
  await tick(1000);
  expect(done).toHaveBeenCalledTimes(1);
});

it('a timer with no time ends at once, exactly once, and leaves no timer running', async () => {
  const end = jest.fn();
  await render(<TimerBar durationMs={0} onEnd={end} />);
  await tick(1);
  expect(end).toHaveBeenCalledTimes(1);
  await tick(5000);
  expect(end).toHaveBeenCalledTimes(1);
});

it('a finished timer stops ticking', async () => {
  const end = jest.fn();
  const started = jest.spyOn(globalThis, 'setInterval');
  const stopped = jest.spyOn(globalThis, 'clearInterval');
  await render(<TimerBar durationMs={1000} onEnd={end} showClock />);
  const id = started.mock.results[started.mock.results.length - 1].value;
  await tick(1000);
  expect(end).toHaveBeenCalledTimes(1);
  expect(stopped).toHaveBeenCalledWith(id);
});
