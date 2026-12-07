import { describe, it, expect } from 'vitest';
import { isSessionClosedError, preferH264 } from './WebRtcStream';

describe('isSessionClosedError', () => {
  it('is terminal once the server reports the session already closed', () => {
    expect(
      isSessionClosedError(
        'JSON-RPC error: Server error - session sc-28d1298d392946f7 existed but closed 2s ago: reason=ice-closed, publisher lived 5.47s, gotVideo=false',
      ),
    ).toBe(true);
    expect(isSessionClosedError('viewer offer for already-closed session')).toBe(true);
  });

  it('is NOT terminal for the transient "publisher not connected yet" case', () => {
    expect(
      isSessionClosedError('JSON-RPC error: Server error - client not connected yet, no track available'),
    ).toBe(false);
  });

  it('is NOT terminal for arbitrary/unknown errors', () => {
    expect(isSessionClosedError('network timeout')).toBe(false);
  });
});

const h264: RTCRtpCodec = { mimeType: 'video/H264', clockRate: 90000 };
const vp8: RTCRtpCodec = { mimeType: 'video/VP8', clockRate: 90000 };

function transceiverThatAccepts(preferred: RTCRtpCodec[]) {
  return { setCodecPreferences: (codecs: RTCRtpCodec[]) => { preferred.push(...codecs); } };
}

function transceiverThatRejectsPreferences() {
  return {
    setCodecPreferences: () => {
      throw new Error('Invalid codec preferences: Missing codec from send codec capabilities.');
    },
  };
}

describe('preferH264', () => {
  it('asks for H264 only', () => {
    const preferred: RTCRtpCodec[] = [];
    preferH264(transceiverThatAccepts(preferred), [vp8, h264]);
    expect(preferred).toEqual([h264]);
  });

  it('keeps the stream alive when the browser rejects the preferences', () => {
    expect(() => preferH264(transceiverThatRejectsPreferences(), [vp8, h264])).not.toThrow();
  });
});
