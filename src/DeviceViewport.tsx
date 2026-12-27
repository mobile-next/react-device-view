import React, { Ref, useCallback, useEffect, useRef, useState } from 'react';
import { ScreenSize, GesturePoint, StreamRenderMode, BootSequence } from './types';
import { BootScreen } from './BootScreen';
import { toScreenCoords } from './screenCoords';
import { createWheelScroller, toDeviceDelta, wheelSwipe, WHEEL_SCROLL_ENABLED } from './wheelScroll';

export enum DeviceState {
  UNKNOWN = "UNKNOWN",
  BOOTING = "BOOTING",
  CONNECTING = "CONNECTING",
  CONNECTED = "CONNECTED",
}

interface ClickAnimation {
  id: number;
  x: number;
  y: number;
}

interface GestureState {
  isGesturing: boolean;
  startTime: number;
  lastTimestamp: number;
  points: Array<GesturePoint>;
  path: Array<[number, number]>;
}

const ViewportSpinner: React.FC<{ message: string }> = ({ message }) => (
  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#888' }}>
    <div>
      <div style={{
        width: '24px', height: '24px', margin: '0 auto 12px',
        border: '2px solid #333', borderTopColor: '#888', borderRadius: '50%',
        animation: 'device-view-spin 0.6s linear infinite'
      }} />
      <style>{`@keyframes device-view-spin { to { transform: rotate(360deg); } }`}</style>
      <p style={{ margin: 0, fontSize: '14px' }}>{message}</p>
    </div>
  </div>
);

const emptyGestureState: GestureState = {
  isGesturing: false,
  startTime: 0,
  lastTimestamp: 0,
  points: [],
  path: []
};

// Hands the element to the caller's ref, which may be an object or a callback.
function assignRef<T>(ref: Ref<T> | undefined, element: T | null) {
  if (typeof ref === 'function') return ref(element);
  if (ref) ref.current = element;
}

export const DeviceViewport: React.FC<{
  screenSize: ScreenSize;
  onTap: (x: number, y: number) => void;
  onGesture: (points: Array<GesturePoint>) => unknown; // a returned promise holds back the next wheel swipe
  connectProgressMessage?: string;
  streamMode?: StreamRenderMode;
  videoRef?: Ref<HTMLVideoElement | null>;
  canvasRef: Ref<HTMLCanvasElement>;
  state: DeviceState;
  isBooting?: boolean; // fake boot screen until the first stream frame lands
  bootSequence?: BootSequence;
  platform?: 'ios' | 'android';
}> = ({
  screenSize,
  onTap,
  onGesture,
  connectProgressMessage,
  streamMode,
  videoRef,
  canvasRef,
  state,
  isBooting,
  bootSequence,
  platform,
}) => {
  const [clicks, setClicks] = useState<ClickAnimation[]>([]);
  const [gestureState, setGestureState] = useState<GestureState>(emptyGestureState);
  const gestureRef = useRef<GestureState>(emptyGestureState);

  const convertToScreenCoords = (clientX: number, clientY: number, element: HTMLCanvasElement | HTMLVideoElement) =>
    toScreenCoords(clientX, clientY, element.getBoundingClientRect(), screenSize);

  const streamElement = useRef<HTMLElement | null>(null);
  const wheelScroller = useRef<ReturnType<typeof createWheelScroller> | null>(null);

  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    streamElement.current = element;
    return assignRef(videoRef, element);
  }, [videoRef]);

  const attachCanvas = useCallback((element: HTMLCanvasElement | null) => {
    streamElement.current = element;
    return assignRef(canvasRef, element);
  }, [canvasRef]);

  const updateGesture = (newState: GestureState) => {
    gestureRef.current = newState;
    setGestureState(newState);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement | HTMLVideoElement>) => {
    // A swipe still waiting would run after this press, on whatever screen the press opened.
    wheelScroller.current?.cancel();
    const coords = convertToScreenCoords(e.clientX, e.clientY, e.currentTarget);
    const now = Date.now();
    updateGesture({
      isGesturing: false,
      startTime: now,
      lastTimestamp: now,
      points: [{ x: coords.screenX, y: coords.screenY, duration: 0 }],
      path: [[coords.x, coords.y]]
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement | HTMLVideoElement>) => {
    const g = gestureRef.current;
    if (g.points.length === 0) return;
    const coords = convertToScreenCoords(e.clientX, e.clientY, e.currentTarget);
    const now = Date.now();

    if (g.isGesturing || (now - g.startTime) > 100) {
      const duration = now - g.lastTimestamp;
      const newPoint: GesturePoint = { x: coords.screenX, y: coords.screenY, duration };
      updateGesture({
        ...g,
        isGesturing: true,
        points: [...g.points, newPoint],
        path: [...g.path, [coords.x, coords.y]],
        lastTimestamp: now,
      });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement | HTMLVideoElement>) => {
    const g = gestureRef.current;
    if (g.points.length === 0) return;
    const coords = convertToScreenCoords(e.clientX, e.clientY, e.currentTarget);
    const now = Date.now();

    if (g.isGesturing) {
      const duration = now - g.lastTimestamp;
      const finalPoints: Array<GesturePoint> = [...g.points, { x: coords.screenX, y: coords.screenY, duration }];
      onGesture(finalPoints);
    } else {
      const newClick: ClickAnimation = { id: Date.now(), x: coords.x, y: coords.y };
      setClicks(prev => [...prev, newClick]);
      setTimeout(() => { setClicks(prev => prev.filter(c => c.id !== newClick.id)); }, 400);
      onTap(coords.screenX, coords.screenY);
    }

    updateGesture(emptyGestureState);
  };

  // Leaving the stream ends a drag, but a press that never moved is cancelled rather
  // than turned into a tap on the edge pixel.
  const handleMouseLeave = (e: React.MouseEvent<HTMLCanvasElement | HTMLVideoElement>) => {
    if (!gestureRef.current.isGesturing) {
      updateGesture(emptyGestureState);
      return;
    }
    handleMouseUp(e);
  };

  // The listener below outlives a render, so it reads the current props from here.
  const wheelProps = useRef({ onGesture, screenSize });
  wheelProps.current = { onGesture, screenSize };

  // Not onWheel: React's wheel listener is passive, so it cannot stop the page from scrolling.
  useEffect(() => {
    const element = streamElement.current;
    if (!WHEEL_SCROLL_ENABLED || state !== DeviceState.CONNECTED || !element) return;

    const scroller = createWheelScroller((movement) => {
      const points = wheelSwipe(movement, wheelProps.current.screenSize);
      if (points.length > 0) return wheelProps.current.onGesture(points);
    });

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // a trackpad pinch, or browser zoom
      e.preventDefault();
      if (gestureRef.current.points.length > 0) return; // the mouse button is down
      const rect = element.getBoundingClientRect();
      const { screenX, screenY } = toScreenCoords(e.clientX, e.clientY, rect, wheelProps.current.screenSize);
      scroller.add({ ...toDeviceDelta(e, rect, wheelProps.current.screenSize), x: screenX, y: screenY });
    };

    wheelScroller.current = scroller;
    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', handleWheel);
      scroller.cancel();
      wheelScroller.current = null;
    };
  }, [state, streamMode]);

  const streamStyle: React.CSSProperties = {
    cursor: 'crosshair',
    width: '100%',
    height: '100%',
    // 'fill' instead of 'contain': the host box is already sized to the
    // device's exact aspect ratio (DeviceSkin computes it from screenSize
    // before the stream even connects), so there's no letterboxing to do —
    // 'fill' is visually identical here but a simpler transform for the
    // browser to composite.
    objectFit: 'fill',
    maxHeight: '100%',
    maxWidth: '100%',
    touchAction: 'none',
    // Hint eager GPU-layer promotion instead of leaving it to Chromium's lazy
    // default heuristic — the classic translateZ(0)/backface-visibility/
    // will-change trio, applied from first render so the promotion decision
    // isn't made (and locked in) before we get a chance to influence it.
    willChange: 'transform',
    transform: 'translateZ(0)',
    backfaceVisibility: 'hidden'
  };

  return (
    <>
      {/* The boot screen overlays the (mounted but frameless) video/canvas so the
          stream can decode underneath and the reveal is seamless on first frame. */}
      {isBooting && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
          <BootScreen platform={platform ?? 'ios'} phase="connecting" sequence={bootSequence} />
        </div>
      )}

      {!isBooting && (state === DeviceState.BOOTING || state === DeviceState.CONNECTING) && (
        <ViewportSpinner message={connectProgressMessage || 'Connecting...'} />
      )}

      {state === DeviceState.CONNECTED && (
        <>
          {streamMode === 'video' ? (
            <video
              ref={attachVideo}
              style={streamStyle}
              autoPlay
              playsInline
              muted
              disableRemotePlayback
              disablePictureInPicture
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseLeave}
            />
          ) : (
            <canvas
              ref={attachCanvas}
              style={streamStyle}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseLeave}
            />
          )}

          {clicks.map(click => (
            <div
              key={click.id}
              style={{
                position: 'absolute',
                left: `${click.x}px`,
                top: `${click.y}px`,
                width: '20px', height: '20px',
                marginLeft: '-10px', marginTop: '-10px',
                borderRadius: '50%',
                border: '2px solid rgba(0, 255, 136, 0.8)',
                pointerEvents: 'none',
                animation: 'device-view-click 0.4s ease-out forwards',
                zIndex: 10
              }}
            />
          ))}
          <style>{`@keyframes device-view-click { from { transform: scale(1); opacity: 1; } to { transform: scale(2); opacity: 0; } }`}</style>

          {gestureState.isGesturing && gestureState.path.length > 1 && (
            <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}>
              <polyline
                points={gestureState.path.map(([x, y]) => `${x},${y}`).join(' ')}
                fill="none"
                stroke="rgba(0, 255, 136, 0.6)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </>
      )}
    </>
  );
};
