// Shared canvas, palettes and lookup tables for the demoscene boot effects.
// Effects draw on a 400x400 canvas; per-pixel effects render into a chunky
// 200x200 buffer that is upscaled 2x.

export const W = 400, H = 400;
export const LW = 200, LH = 200;
export const SIX = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc'];

export interface LogoShape {
  path: string; // SVG path data
  bbox: { x: number; y: number; w: number; h: number }; // in path units
  color: [number, number, number];
}

export const APPLE_LOGO: LogoShape = {
  path: 'M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z',
  bbox: { x: 0, y: 0, w: 814, h: 1000 },
  color: [166, 166, 166],
};

// Ionicons "logo-android", MIT license, https://github.com/ionic-team/ionicons
export const ANDROID_LOGO: LogoShape = {
  path: 'M380.91,199l42.47-73.57a8.63,8.63,0,0,0-3.12-11.76,8.52,8.52,0,0,0-11.71,3.12l-43,74.52c-32.83-15-69.78-23.35-109.52-23.35s-76.69,8.36-109.52,23.35l-43-74.52a8.6,8.6,0,1,0-14.88,8.64L131,199C57.8,238.64,8.19,312.77,0,399.55H512C503.81,312.77,454.2,238.64,380.91,199ZM138.45,327.65a21.46,21.46,0,1,1,21.46-21.46A21.47,21.47,0,0,1,138.45,327.65Zm235,0A21.46,21.46,0,1,1,395,306.19,21.47,21.47,0,0,1,373.49,327.65Z',
  bbox: { x: 0, y: 112, w: 512, h: 288 },
  color: [61, 220, 132],
};

const LOGO_FIT = 250; // longest logo side, canvas px
const CENTER_Y = 0.58; // effects center sits a bit below the bbox middle (the body, not the leaf/antennas)

// Where the logo sits on the canvas, and its effects center in low-res coords.
function placement({ bbox }: LogoShape) {
  const scale = LOGO_FIT / Math.max(bbox.w, bbox.h);
  const ox = (W - bbox.w * scale) / 2 - bbox.x * scale;
  const oy = (H - bbox.h * scale) / 2 - bbox.y * scale;
  return { scale, ox, oy, cx: LW / 2, cy: (oy + (bbox.y + bbox.h * CENTER_Y) * scale) / 2 };
}

// Logo width as a fraction of the canvas width; sizes the canvas so the logo matches a static one.
export const logoWidthFraction = (shape: LogoShape): number => placement(shape).scale * shape.bbox.w / W;

export const clamp8 = (v: number): number => Math.max(0, Math.min(255, v | 0));
// ImageData pixels as little-endian ABGR uint32
export const rgb = (r: number, g: number, b: number): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
export const gray = (v: number): number => rgb(v, v, v);
export const scaleColor = (c: number, f: number): number =>
  rgb(clamp8((c & 255) * f), clamp8((c >> 8 & 255) * f), clamp8((c >> 16 & 255) * f));
export const BLACK = rgb(0, 0, 0);

export const PAL = Uint32Array.from({ length: 256 }, (_, i) => {
  const a = i / 256 * Math.PI * 2;
  return rgb(128 + 127 * Math.sin(a) | 0, 128 + 127 * Math.sin(a + 2.09) | 0, 128 + 127 * Math.sin(a + 4.19) | 0);
});
export const FIRE_PAL = Uint32Array.from({ length: 256 }, (_, i) =>
  rgb(clamp8(i * 3), clamp8((i - 64) * 2.5), clamp8((i - 160) * 3)));

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = canvas.getContext('2d');
  if (!g) {
    throw new Error('2d canvas context is unavailable');
  }
  return g;
}

export function makeCanvas(w = W, h = H): HTMLCanvasElement {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  return k;
}

function drawLogo(g: CanvasRenderingContext2D, shape: LogoShape, color: string, scale = 1): void {
  const { scale: s, ox, oy } = placement(shape);
  g.save();
  g.scale(scale, scale);
  g.translate(ox, oy);
  g.scale(s, s);
  g.fillStyle = color;
  g.fill(new Path2D(shape.path));
  g.restore();
}

function lowResMask(shape: LogoShape): Uint8Array {
  const g = context2d(makeCanvas(LW, LH));
  drawLogo(g, shape, '#fff', LW / W);
  const d = g.getImageData(0, 0, LW, LH).data;
  return Uint8Array.from({ length: LW * LH }, (_, i) => (d[i * 4 + 3] > 0 ? 1 : 0));
}

// Mask pixels on the logo outline: where the fire effect ignites.
function outlinePixels(mask: Uint8Array): number[] {
  const edges: number[] = [];
  for (let y = 1; y < LH - 1; y++) {
    for (let x = 1; x < LW - 1; x++) {
      const i = y * LW + x;
      if (mask[i] && (!mask[i - LW] || !mask[i - 1] || !mask[i + 1] || !mask[i + LW])) {
        edges.push(i);
      }
    }
  }
  return edges;
}

function polarTables(cx: number, cy: number) {
  const angle = new Float32Array(LW * LH), dist = new Float32Array(LW * LH);
  const tunnelAngle = new Int32Array(LW * LH), tunnelDepth = new Int32Array(LW * LH);
  for (let y = 0, i = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++, i++) {
      const r = Math.hypot(x - cx, y - cy);
      dist[i] = r + 0.001;
      angle[i] = Math.atan2(y - cy, x - cx);
      tunnelAngle[i] = (angle[i] / (Math.PI * 2) + 0.5) * 256 | 0;
      tunnelDepth[i] = 2048 / (r + 1) | 0;
    }
  }
  return { angle, dist, tunnelAngle, tunnelDepth };
}

export function createLogoFxKit(ctx: CanvasRenderingContext2D, shape: LogoShape) {
  const { cx, cy } = placement(shape);
  const [r, g, b] = shape.color;
  const tinted = (f: number, mask = [1, 1, 1]): HTMLCanvasElement => {
    const k = makeCanvas();
    drawLogo(context2d(k), shape, `rgb(${r * f * mask[0] | 0},${g * f * mask[1] | 0},${b * f * mask[2] | 0})`);
    return k;
  };
  const logo = tinted(1);
  const shades = Array.from({ length: 16 }, (_, i) => tinted(0.12 + 0.88 * i / 15)); // last shade == logo
  const lowMask = lowResMask(shape);

  const low = makeCanvas(LW, LH), lowG = context2d(low);
  const lowImg = lowG.createImageData(LW, LH), lowPx = new Uint32Array(lowImg.data.buffer);
  const fx = makeCanvas(), fxG = context2d(fx);

  // paint anything, keep only what falls inside the (anti-aliased) logo
  const clipped = (paint: (g: CanvasRenderingContext2D) => void): void => {
    fxG.save();
    fxG.clearRect(0, 0, W, H);
    paint(fxG);
    fxG.restore();
    fxG.globalCompositeOperation = 'destination-in';
    fxG.drawImage(logo, 0, 0);
    fxG.globalCompositeOperation = 'source-over';
    ctx.drawImage(fx, 0, 0);
  };

  const showLow = (clipToLogo: boolean): void => {
    lowG.putImageData(lowImg, 0, 0);
    if (clipToLogo) {
      clipped((g) => { g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, W, H); });
      return;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, W, H);
  };

  const perPixel = (colorAt: (x: number, y: number, i: number) => number): void => {
    for (let y = 0, i = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++, i++) {
        lowPx[i] = lowMask[i] ? colorAt(x, y, i) : BLACK;
      }
    }
    showLow(true);
  };

  return {
    ctx, logo, shades, lowMask, lowPx, fx, fxG, clipped, showLow, perPixel, cx, cy,
    // the logo split into its color channels; drawn aligned with 'lighter' they add back up to it
    red: tinted(1, [1, 0, 0]), green: tinted(1, [0, 1, 0]), blue: tinted(1, [0, 0, 1]),
    edges: outlinePixels(lowMask),
    ...polarTables(cx, cy),
  };
}

export type LogoFxKit = ReturnType<typeof createLogoFxKit>;
