import React, { RefObject } from 'react';

declare enum DevicePlatform {
    IOS = "ios",
    ANDROID = "android"
}
declare enum DeviceType {
    REAL = "real",
    EMULATOR = "emulator",
    SIMULATOR = "simulator"
}
interface DeviceDescriptor {
    id: string;
    name: string;
    model?: string;
    platform: DevicePlatform;
    type: DeviceType;
    version?: string;
    state?: "online" | "offline";
}
interface ScreenSize {
    width: number;
    height: number;
    scale: number;
}
interface DeviceInfo {
    id: string;
    name: string;
    model?: string;
    platform: string;
    type: string;
    screenSize: ScreenSize;
}
interface DeviceInfoResponse {
    device: DeviceInfo;
}
interface ScreenshotResponse {
    data: string;
}
interface ScreencaptureResponse {
    format: string;
    streamUrl?: string;
    sessionUrl?: string;
    sessionId?: string;
    webrtcServerUrl?: string;
    iceServers?: Array<{
        urls: string[] | string;
    }>;
}
type ButtonType = 'HOME' | 'BACK' | 'APP_SWITCH' | 'POWER' | 'VOLUME_UP' | 'VOLUME_DOWN';
type ScreenCaptureFormat = 'mjpeg' | 'avc';
declare class ConnectionError extends Error {
    readonly isConnectionError = true;
    constructor(message: string);
}
declare class RequestCancelledError extends Error {
    constructor();
}
/** Boot screen while a device is provisioned: 'default' shows the static logo,
 *  'fx' plays demoscene effects on the platform logo (Apple / Android head). */
type BootSequence = 'default' | 'fx';
interface DeviceViewProps {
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
interface DeviceViewHandle {
    takeScreenshot: () => void;
    home: () => void;
    volumeUp: () => void;
    volumeDown: () => void;
}
interface GesturePoint {
    x: number;
    y: number;
    duration: number;
}
type StreamRenderMode = 'canvas' | 'video';

declare const DeviceView: React.ForwardRefExoticComponent<DeviceViewProps & React.RefAttributes<DeviceViewHandle>>;

interface WebRtcSessionInfo {
    sessionId: string;
    webrtcServerUrl: string;
    iceServers?: Array<{
        urls: string[] | string;
    }>;
}
interface WebRtcStreamOptions {
    onTrack: (stream: MediaStream) => void;
    onError?: (error: Error) => void;
    onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
    onIceConnectionStateChange?: (state: RTCIceConnectionState) => void;
}
declare class WebRtcStream {
    private session;
    private options;
    private pc;
    private pendingIceCandidates;
    private offerSent;
    private isActive;
    private currentStream;
    private rpcIdCounter;
    private statsTimer;
    private prevStats;
    private prevStatsTime;
    constructor(session: WebRtcSessionInfo, options: WebRtcStreamOptions);
    start(): Promise<void>;
    stop(): void;
    private createPeerConnection;
    private logSessionIdentity;
    private startStatsLogging;
    private logReceiverStats;
    private setupH264Transceiver;
    private createAndSetOffer;
    private sendOfferToWebrtcServerWithRetry;
    private sendOfferToWebrtcServer;
    private setRemoteAnswerFromSdp;
    private buildIceServers;
    private sendIceCandidate;
    private flushPendingIceCandidates;
    private sleep;
}

interface AvcFrameCallback {
    (frame: VideoFrame): void;
}
interface AvcErrorCallback {
    (error: Error): void;
}
interface AvcStreamOptions {
    onFrame: AvcFrameCallback;
    onError?: AvcErrorCallback;
    width?: number;
    height?: number;
}
declare class AvcStream {
    private reader;
    private options;
    private isActive;
    private decoder;
    private buffer;
    private sps;
    private pps;
    private isConfigured;
    private frameCount;
    constructor(reader: ReadableStreamDefaultReader<Uint8Array>, options: AvcStreamOptions);
    private initializeDecoder;
    start(): void;
    stop(): void;
    private parseNalUnit;
    private configureDecoder;
    private buildAvcCBox;
    private decodeFrame;
    private processAvcStream;
}

interface MjpegFrameCallback {
    (mimeType: string, body: Uint8Array): void;
}
interface MjpegErrorCallback {
    (error: Error): void;
}
interface MjpegStreamOptions {
    onFrame: MjpegFrameCallback;
    onError?: MjpegErrorCallback;
}
declare class MjpegStream {
    private reader;
    private options;
    private isActive;
    constructor(reader: ReadableStreamDefaultReader<Uint8Array>, options: MjpegStreamOptions);
    start(): void;
    stop(): void;
    private processMjpegStream;
}

interface Logger {
    info(message: string): void;
    warn(message: string): void;
    error(message: string, error?: Error): void;
}
type ReconnectEvent = 'reconnecting' | 'reconnected' | 'failed';
declare class JsonRpcClient {
    readonly url: string;
    private authToken?;
    private idCounter;
    private ws;
    private wsState;
    private pendingRequests;
    private reconnectAttempts;
    private isReconnecting;
    private isClosedByCaller;
    private hasGivenUp;
    private messageQueue;
    private connectionListeners;
    private logger;
    private sessionToken?;
    onReconnectEvent?: (event: ReconnectEvent) => void;
    constructor(url: string, logger?: Logger, authToken?: string | undefined);
    private exchangeTokenForSession;
    private getWebSocketUrl;
    private connectWebSocket;
    private waitForConnection;
    private addConnectionListener;
    private removeConnectionListener;
    private notifyConnectionListeners;
    private attachWebSocketHandlers;
    private handleWebSocketOpen;
    private handleWebSocketMessage;
    private handleWebSocketError;
    private handleWebSocketClose;
    private reconnect;
    private failAllPendingRequests;
    private flushMessageQueue;
    private sendViaWebSocket;
    sendJsonRpcRequest: <T>(method: string, params: any, timeoutMs?: number) => Promise<T>;
    get isDisconnected(): boolean;
    disconnect(): void;
}

interface DeviceClientApi {
    getDeviceInfo(): Promise<DeviceInfoResponse>;
    boot(): Promise<void>;
    reboot(): Promise<void>;
    shutdown(): Promise<void>;
    tap(x: number, y: number): Promise<void>;
    gesture(actions: Array<{
        type: string;
        duration?: number;
        x?: number;
        y?: number;
        button?: number;
    }>): Promise<void>;
    inputText(text: string, timeoutMs?: number): Promise<void>;
    pressButton(button: ButtonType): Promise<void>;
    takeScreenshot(): Promise<ScreenshotResponse>;
    screenCaptureStart(format: ScreenCaptureFormat, scale?: number): Promise<ScreencaptureResponse>;
}
declare class DeviceClient implements DeviceClientApi {
    private readonly jsonRpcClient;
    private readonly deviceId;
    constructor(jsonRpcClient: JsonRpcClient, deviceId: string);
    private request;
    getDeviceInfo(): Promise<DeviceInfoResponse>;
    boot(): Promise<void>;
    reboot(): Promise<void>;
    shutdown(): Promise<void>;
    tap(x: number, y: number): Promise<void>;
    gesture(actions: Array<{
        type: string;
        duration?: number;
        x?: number;
        y?: number;
        button?: number;
    }>): Promise<void>;
    inputText(text: string, timeoutMs?: number): Promise<void>;
    pressButton(button: ButtonType): Promise<void>;
    takeScreenshot(): Promise<ScreenshotResponse>;
    screenCaptureStart(format: ScreenCaptureFormat, scale?: number): Promise<ScreencaptureResponse>;
}
declare function createNoOpDeviceClient(): DeviceClientApi;

interface NinePatchSkin {
    platform: 'ios' | 'android';
    image: string;
    imageWidth: number;
    imageHeight: number;
    slice: number;
    bezel: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    screenCornerRadius: number;
    buttons: {
        side: 'left' | 'right';
        top: number;
        height: number;
        depth: number;
    }[];
}
interface NinePatchSkinProps {
    skin: NinePatchSkin;
    screenSize: ScreenSize;
    isBooting?: boolean;
    bootSequence?: BootSequence;
    children: React.ReactNode;
}
declare function nativeScreenSlot(skin: NinePatchSkin, screenSize: ScreenSize): {
    width: number;
    height: number;
};
declare function nativeFrameSize(skin: NinePatchSkin, screenSize: ScreenSize): {
    width: number;
    height: number;
};
declare function mapButtonTop(skin: NinePatchSkin, frameHeight: number, button: {
    top: number;
    height: number;
}): number;
declare const NinePatchSkinView: React.FC<NinePatchSkinProps>;

interface DeviceDisplayRect {
    x: number;
    y: number;
    width: number;
    height: number;
    cornerRadius: number;
}
interface DeviceSkin {
    frameImage: string;
    frameWidth: number;
    frameHeight: number;
    display: DeviceDisplayRect;
    ninePatch?: NinePatchSkin;
}
declare const NoDeviceSkin: DeviceSkin;
declare function getDeviceSkinForDevice(device: DeviceDescriptor): DeviceSkin;

declare const iosNinePatchSkin: NinePatchSkin;

declare const androidNinePatchSkin: NinePatchSkin;

type BootPhase = 'allocating' | 'connecting';
interface BootScreenProps {
    platform: 'ios' | 'android';
    phase?: BootPhase;
    sequence?: BootSequence;
}
declare const BootScreen: React.FC<BootScreenProps>;

interface BootingDeviceViewProps {
    platform: 'ios' | 'android';
    showControls?: boolean;
    bootSequence?: BootSequence;
}
declare const BootingDeviceView: React.FC<BootingDeviceViewProps>;

declare enum DeviceState {
    UNKNOWN = "UNKNOWN",
    BOOTING = "BOOTING",
    CONNECTING = "CONNECTING",
    CONNECTED = "CONNECTED"
}
declare const DeviceViewport: React.FC<{
    screenSize: ScreenSize;
    onTap: (x: number, y: number) => void;
    onGesture: (points: Array<GesturePoint>) => void | Promise<void>;
    connectProgressMessage?: string;
    streamMode?: StreamRenderMode;
    videoRef?: RefObject<HTMLVideoElement | null>;
    canvasRef: RefObject<HTMLCanvasElement | null>;
    state: DeviceState;
    isBooting?: boolean;
    bootSequence?: BootSequence;
    platform?: 'ios' | 'android';
}>;

interface DeviceStreamHandle {
    getCanvas: () => HTMLCanvasElement | null;
}
interface DeviceStreamProps {
    state: DeviceState;
    connectProgressMessage?: string;
    selectedDevice: DeviceDescriptor;
    screenSize: ScreenSize;
    deviceSkin: DeviceSkin;
    streamMode?: StreamRenderMode;
    videoRef?: React.RefObject<HTMLVideoElement | null>;
    isBooting?: boolean;
    bootSequence?: BootSequence;
    onTap: (x: number, y: number) => void;
    onGesture: (points: Array<GesturePoint>) => void | Promise<void>;
    onKeyDown: (key: string) => void;
    onRotateDevice?: () => void;
    onTakeScreenshot: () => void;
    onDeviceHome: () => void;
    onDeviceBack?: () => void;
    onAppSwitch?: () => void;
    onIncreaseVolume?: () => void;
    onDecreaseVolume?: () => void;
    onTogglePower?: () => void;
    onInstallApp?: () => void;
    onOpenUrl?: () => void;
    showControls?: boolean;
}
declare const DeviceInstance: React.ForwardRefExoticComponent<DeviceStreamProps & React.RefAttributes<DeviceStreamHandle>>;

interface DeviceControlsProps {
    disabled?: boolean;
    onRotateDevice?: () => void;
    onTakeScreenshot?: () => void;
    onDeviceHome?: () => void;
    onDeviceBack?: () => void;
    onAppSwitch?: () => void;
    onIncreaseVolume?: () => void;
    onDecreaseVolume?: () => void;
    onTogglePower?: () => void;
    onInstallApp?: () => void;
    onOpenUrl?: () => void;
}
declare const DeviceControls: React.FC<DeviceControlsProps>;

export { AvcStream, type BootPhase, BootScreen, type BootScreenProps, type BootSequence, BootingDeviceView, type BootingDeviceViewProps, type ButtonType, ConnectionError, DeviceClient, type DeviceClientApi, DeviceControls, type DeviceDescriptor, type DeviceInfo, type DeviceInfoResponse, DeviceInstance, DevicePlatform, type DeviceSkin, DeviceState, type DeviceStreamHandle, type DeviceStreamProps, DeviceType, DeviceView, type DeviceViewHandle, type DeviceViewProps, DeviceViewport, type GesturePoint, JsonRpcClient, MjpegStream, type NinePatchSkin, NinePatchSkinView, NoDeviceSkin, RequestCancelledError, type ScreenCaptureFormat, type ScreenSize, type ScreencaptureResponse, type ScreenshotResponse, type StreamRenderMode, type WebRtcSessionInfo, WebRtcStream, type WebRtcStreamOptions, androidNinePatchSkin, createNoOpDeviceClient, getDeviceSkinForDevice, iosNinePatchSkin, mapButtonTop, nativeFrameSize, nativeScreenSlot };
