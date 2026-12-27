import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWheelScroller, toDeviceDelta, WheelMovement, wheelSwipe } from './wheelScroll';

const screen = { width: 400, height: 1000, scale: 1 };
const rect = { width: 200, height: 500 };

describe('toDeviceDelta', () => {
  it('scales CSS pixels to device pixels', () => {
    expect(toDeviceDelta({ deltaX: 5, deltaY: 100, deltaMode: 0 }, rect, screen)).toEqual({ dx: 10, dy: 200 });
  });

  it('reads line and page units', () => {
    expect(toDeviceDelta({ deltaX: 0, deltaY: 3, deltaMode: 1 }, rect, screen).dy).toBe(96);
    expect(toDeviceDelta({ deltaX: 0, deltaY: 1, deltaMode: 2 }, rect, screen).dy).toBe(1000);
  });
});

describe('wheelSwipe', () => {
  const ends = (movement: WheelMovement) => {
    const points = wheelSwipe(movement, screen);
    return [points[0], points[points.length - 1]].map(({ x, y }) => [x, y]);
  };

  it('moves the finger up from the pointer to scroll down', () => {
    expect(ends({ dx: 0, dy: 200, x: 200, y: 500 })).toEqual([[200, 500], [200, 300]]);
  });

  it('moves the finger down to scroll up', () => {
    expect(ends({ dx: 0, dy: -200, x: 200, y: 500 })).toEqual([[200, 500], [200, 700]]);
  });

  it('follows only the main axis', () => {
    expect(ends({ dx: 100, dy: 20, x: 200, y: 500 })).toEqual([[200, 500], [100, 500]]);
  });

  it('rests where it ends, so the device does not fling', () => {
    const points = wheelSwipe({ dx: 0, dy: 200, x: 200, y: 500 }, screen);
    expect(points[2]).toMatchObject({ x: points[1].x, y: points[1].y });
  });

  it('makes a tiny movement long enough not to be a tap', () => {
    expect(ends({ dx: 0, dy: 1, x: 200, y: 500 })).toEqual([[200, 500], [200, 460]]);
  });

  it('starts further in when the pointer is too close to the edge', () => {
    expect(ends({ dx: 0, dy: 200, x: 200, y: 20 })).toEqual([[200, 300], [200, 100]]);
    expect(ends({ dx: 0, dy: -200, x: 200, y: 990 })).toEqual([[200, 700], [200, 900]]);
  });

  it('keeps a huge movement away from the edges', () => {
    expect(ends({ dx: 0, dy: 9000, x: 200, y: 500 })).toEqual([[200, 900], [200, 100]]);
  });

  it('is nothing when the movements cancelled out', () => {
    expect(wheelSwipe({ dx: 0, dy: 0, x: 200, y: 500 }, screen)).toEqual([]);
  });
});

describe('createWheelScroller', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const down = (dy: number, y = 500) => ({ dx: 0, dy, x: 200, y });

  it('joins movements into one, at the last pointer position', async () => {
    const send = vi.fn();
    const scroller = createWheelScroller(send);
    scroller.add(down(10, 500));
    scroller.add(down(20, 510));
    await vi.runAllTimersAsync();
    expect(send.mock.calls).toEqual([[down(30, 510)]]);
  });

  it('collects what arrives during a swipe into the next one', async () => {
    let finish = () => {};
    const send = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const scroller = createWheelScroller(send);
    scroller.add(down(10));
    await vi.runAllTimersAsync();
    scroller.add(down(20));
    scroller.add(down(30));
    await vi.runAllTimersAsync();
    expect(send).toHaveBeenCalledTimes(1);
    finish();
    await vi.runAllTimersAsync();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith(down(50));
  });

  it('keeps scrolling after a swipe fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const send = vi.fn().mockRejectedValueOnce(new Error('device released'));
    const scroller = createWheelScroller(send);
    scroller.add(down(10));
    await vi.runAllTimersAsync();
    scroller.add(down(20));
    await vi.runAllTimersAsync();
    expect(log).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith(down(20));
    log.mockRestore();
  });

  it('drops what arrived during a swipe when cancelled', async () => {
    let finish = () => {};
    const send = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const scroller = createWheelScroller(send);
    scroller.add(down(10));
    await vi.runAllTimersAsync();
    scroller.add(down(20));
    scroller.cancel();
    finish();
    await vi.runAllTimersAsync();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends nothing after cancel', async () => {
    const send = vi.fn();
    const scroller = createWheelScroller(send);
    scroller.add(down(10));
    scroller.cancel();
    await vi.runAllTimersAsync();
    expect(send).not.toHaveBeenCalled();
  });
});
