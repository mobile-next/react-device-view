import { GesturePoint, ScreenSize } from './types';

// Kill switch: while false, the wheel scrolls the page and never reaches the device.
// Off because on Android a scroll sometimes taps what is under the pointer (TASK-0607).
export const WHEEL_SCROLL_ENABLED: boolean = false;

// Wheel events that arrive this close together become one swipe.
const COLLECT_MS = 50;
const SWIPE_MS = 100;

const PIXELS_PER_LINE = 16;

// Shares of the screen. A shorter swipe could be read as a tap; one that starts or ends closer to
// an edge could open the notifications or go home.
const MIN_TRAVEL = 0.04;
const EDGE_MARGIN = 0.1;

export interface WheelMovement {
  // device pixels, positive is right and down
  dx: number;
  dy: number;
  // the pointer, in device pixels
  x: number;
  y: number;
}

type WheelDelta = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode'>;
type StreamRect = Pick<DOMRect, 'width' | 'height'>;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// Firefox reports a mouse wheel in lines, other browsers in CSS pixels.
export function toDeviceDelta(event: WheelDelta, rect: StreamRect, screenSize: ScreenSize) {
  const unitX = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? PIXELS_PER_LINE : rect.width;
  const unitY = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? PIXELS_PER_LINE : rect.height;
  return {
    dx: (event.deltaX * unitX * screenSize.width) / rect.width,
    dy: (event.deltaY * unitY * screenSize.height) / rect.height,
  };
}

// Where a finger starts and ends along one axis to scroll by delta. The finger moves against the
// scroll, and starts at the pointer unless there is no room for the whole movement from there.
function fingerTravel(delta: number, pointer: number, size: number) {
  const min = Math.ceil(size * EDGE_MARGIN);
  const max = Math.floor(size * (1 - EDGE_MARGIN));
  const distance = Math.round(clamp(Math.abs(delta), size * MIN_TRAVEL, max - min));
  if (delta > 0) {
    const start = clamp(pointer, min + distance, max);
    return { start, end: start - distance };
  }
  const start = clamp(pointer, min, max - distance);
  return { start, end: start + distance };
}

// The swipe that scrolls by a wheel movement, along its main axis only.
export function wheelSwipe({ dx, dy, x, y }: WheelMovement, screenSize: ScreenSize): Array<GesturePoint> {
  if (dx === 0 && dy === 0) return [];

  let from = { x, y };
  let to = { x, y };
  if (Math.abs(dy) >= Math.abs(dx)) {
    const { start, end } = fingerTravel(dy, y, screenSize.height);
    from = { x, y: start };
    to = { x, y: end };
  } else {
    const { start, end } = fingerTravel(dx, x, screenSize.width);
    from = { x: start, y };
    to = { x: end, y };
  }

  return [
    { ...from, duration: 0 },
    { ...to, duration: SWIPE_MS },
    // The finger rests before it lifts, so the device does not add a fling of its own to the
    // momentum a trackpad already sends. onGesture gives the last point a fixed 100 ms.
    { ...to, duration: SWIPE_MS },
  ];
}

// Joins wheel movements into swipes and sends one at a time. What arrives during a swipe goes into
// the next one, so a long scroll never leaves a queue of swipes to play after it.
export function createWheelScroller(send: (movement: WheelMovement) => unknown) {
  let pending: WheelMovement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isSending = false;

  const schedule = () => {
    if (pending && !isSending && timer === undefined) {
      timer = setTimeout(flush, COLLECT_MS);
    }
  };

  const flush = async () => {
    timer = undefined;
    const movement = pending;
    pending = null;
    if (!movement) return;

    isSending = true;
    try {
      await send(movement);
    } catch (error) {
      console.error('device-view: error sending a wheel swipe:', error);
    } finally {
      isSending = false;
      schedule();
    }
  };

  return {
    add({ dx, dy, x, y }: WheelMovement) {
      pending = { dx: (pending?.dx ?? 0) + dx, dy: (pending?.dy ?? 0) + dy, x, y };
      schedule();
    },
    // Forgets what was not sent yet.
    cancel() {
      clearTimeout(timer);
      timer = undefined;
      pending = null;
    },
  };
}
