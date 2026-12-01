import React from 'react';
import { ANDROID_BOOT_GIF, IOS_BOOT_LOGO } from './skins/bootAssets';
import { BootSequence } from './types';
import { LogoFx } from './fx/LogoFx';
import { APPLE_LOGO, ANDROID_LOGO, logoWidthFraction } from './fx/logoFxKit';

// allocating: the device is still being provisioned, no stream exists yet.
// connecting: the device landed and the video stream is starting.
export type BootPhase = 'allocating' | 'connecting';

// The boot animation plays alone first; the progress bar appears after this.
const PROGRESS_DELAY_SECONDS = 4;
const PROGRESS_REVEAL_SECONDS = 0.3;

// How long the fake progress bar takes to fill once it appears. With the delay,
// android totals ~34s and ios ~144s, matching typical provisioning times.
const PROGRESS_FILL_SECONDS = { android: 30, ios: 140 };

// Logo width as a fraction of the screen width (static ios logo, and both fx logos).
const LOGO_WIDTH = { ios: 0.22, android: 0.5 };
const FX_SHAPES = { ios: APPLE_LOGO, android: ANDROID_LOGO };

const CONNECTING_MESSAGE = 'Starting video stream';

// The android gif has a white background, so android is dark-on-light.
const COLORS = {
  android: { background: '#fff', track: '#e5e5ea', foreground: '#3a3a3c' },
  ios: { background: '#000', track: '#3a3a3c', foreground: '#fff' },
};

const KEYFRAMES = `
@keyframes device-view-boot-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes device-view-boot-reveal { from { opacity: 0; } to { opacity: 1; } }
`;

export interface BootScreenProps {
  platform: 'ios' | 'android';
  phase?: BootPhase;
  sequence?: BootSequence;
}

// A fake boot screen: the android boot gif or the Apple logo. While allocating,
// a progress bar appears after a delay; while connecting, a message replaces it.
export const BootScreen: React.FC<BootScreenProps> = ({ platform, phase = 'allocating', sequence = 'default' }) => {
  const colors = sequence === 'fx' ? COLORS.ios : COLORS[platform]; // fx always draws on black
  const fxShape = FX_SHAPES[platform];

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: colors.background,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '7%',
      }}
    >
      {sequence === 'fx' ? (
        // the fx canvas has margin around the logo; size it so the logo itself gets LOGO_WIDTH
        <LogoFx shape={fxShape} style={{ width: `${LOGO_WIDTH[platform] / logoWidthFraction(fxShape) * 100}%` }} />
      ) : platform === 'android' ? (
        <img src={ANDROID_BOOT_GIF} alt="" style={{ width: '70%' }} />
      ) : (
        <img src={IOS_BOOT_LOGO} alt="" style={{ width: `${LOGO_WIDTH.ios * 100}%` }} />
      )}

      {phase === 'connecting' ? (
        <p style={{ margin: 0, fontSize: '14px', fontFamily: 'system-ui, sans-serif', color: colors.foreground }}>
          {CONNECTING_MESSAGE}
        </p>
      ) : (
        <div
          style={{
            width: '60%',
            height: '4px',
            borderRadius: '2px',
            background: colors.track,
            overflow: 'hidden',
            opacity: 0,
            animation: `device-view-boot-reveal ${PROGRESS_REVEAL_SECONDS}s linear ${PROGRESS_DELAY_SECONDS}s forwards`,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              background: colors.foreground,
              transformOrigin: 'left',
              transform: 'scaleX(0)',
              animation: `device-view-boot-progress ${PROGRESS_FILL_SECONDS[platform]}s linear ${PROGRESS_DELAY_SECONDS}s forwards`,
            }}
          />
        </div>
      )}

      <style>{KEYFRAMES}</style>
    </div>
  );
};
