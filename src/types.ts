export enum DevicePlatform {
  IOS = "ios",
  ANDROID = "android",
}

export enum DeviceType {
  REAL = "real",
  EMULATOR = "emulator",
  SIMULATOR = "simulator",
}

export interface DeviceDescriptor {
  id: string;
  name: string;
  model?: string;
  platform: DevicePlatform;
  type: DeviceType;
  version?: string;
  state?: "online" | "offline";
}

export interface ScreenSize {
  width: number;
  height: number;
  scale: number;
}

export interface DeviceInfo {
  id: string;
  name: string;
  model?: string;
  platform: string;
  type: string;
  screenSize: ScreenSize;
}

export interface DeviceInfoResponse {
  device: DeviceInfo;
}

export interface ScreenshotResponse {
  data: string;
}

export interface ScreencaptureResponse {
  format: string;
  streamUrl?: string;
  sessionUrl?: string;
  sessionId?: string;
  webrtcServerUrl?: string;
  iceServers?: Array<{ urls: string[] | string }>;
}

export type ButtonType = 'HOME' | 'BACK' | 'APP_SWITCH' | 'POWER' | 'VOLUME_UP' | 'VOLUME_DOWN';

export type ScreenCaptureFormat = 'mjpeg' | 'avc';

export class ConnectionError extends Error {
  public readonly isConnectionError = true;

  constructor(message: string) {
    super(message);
    this.name = 'ConnectionError';
  }
}

// A request abandoned because the client was torn down, not because the
// connection broke. Expected on unmount; callers may ignore it.
export class RequestCancelledError extends Error {
  constructor() {
    super('request cancelled, client disconnected');
    this.name = 'RequestCancelledError';
  }
}

/** Boot screen while a device is provisioned: 'default' shows the static logo,
 *  'fx' plays demoscene effects on the iOS logo (android keeps its boot animation). */
export type BootSequence = 'default' | 'fx';

export interface DeviceViewProps {
  serverUrl: string;
  token: string;
  deviceId: string;
  /** Platform hint so the boot screen (device skin + boot animation) can render
   *  immediately, before device info arrives. Without it that window shows a
   *  plain loading spinner. */
  platform?: 'ios' | 'android';
  showControls?: boolean;
  bootSequence?: BootSequence;
  onError?: (error: Error) => void;
  onConnected?: () => void;
  onDisconnected?: () => void;
  /** Fires once per stream start, when the first frame is actually rendered
   *  (WebRTC video frame, first AVC frame, or first MJPEG frame). */
  onFirstFrame?: () => void;
  onInstallApp?: () => void;
  onOpenUrl?: () => void;
}

export interface DeviceViewHandle {
  takeScreenshot: () => void;
  home: () => void;
  volumeUp: () => void;
  volumeDown: () => void;
}

export interface GesturePoint {
  x: number;
  y: number;
  duration: number;
}

export type StreamRenderMode = 'canvas' | 'video';
