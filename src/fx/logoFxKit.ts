// Shared canvas, palettes and lookup tables for the demoscene boot effects.
// Effects draw on a 400x400 canvas; per-pixel effects render into a chunky
// 200x200 buffer that is upscaled 2x.

export const W = 400, H = 400;
export const LW = 200, LH = 200;
export const CX = LW / 2, CY = LH * 0.55; // logo body center, low-res coords
export const GRAY = '#a6a6a6';
export const SIX = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc'];

const LOGO_PATH = 'M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z';
export const LOGO_W = 814, LOGO_H = 1000, LOGO_SCALE = 0.25;
export const OX = (W - LOGO_W * LOGO_SCALE) / 2, OY = (H - LOGO_H * LOGO_SCALE) / 2;

// Logo width as a fraction of the canvas width; sizes the canvas to match the static logo.
export const LOGO_WIDTH_FRACTION = (LOGO_W * LOGO_SCALE) / W;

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

function drawLogo(g: CanvasRenderingContext2D, logo: Path2D, color: string, scale = 1): void {
  g.save();
  g.scale(scale, scale);
  g.translate(OX, OY);
  g.scale(LOGO_SCALE, LOGO_SCALE);
  g.fillStyle = color;
  g.fill(logo);
  g.restore();
}

function lowResMask(logo: Path2D): Uint8Array {
  const g = context2d(makeCanvas(LW, LH));
  drawLogo(g, logo, '#fff', LW / W);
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

function polarTables() {
  const angle = new Float32Array(LW * LH), dist = new Float32Array(LW * LH);
  const tunnelAngle = new Int32Array(LW * LH), tunnelDepth = new Int32Array(LW * LH);
  for (let y = 0, i = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++, i++) {
      const r = Math.hypot(x - CX, y - CY);
      dist[i] = r + 0.001;
      angle[i] = Math.atan2(y - CY, x - CX);
      tunnelAngle[i] = (angle[i] / (Math.PI * 2) + 0.5) * 256 | 0;
      tunnelDepth[i] = 2048 / (r + 1) | 0;
    }
  }
  return { angle, dist, tunnelAngle, tunnelDepth };
}

export function createLogoFxKit(ctx: CanvasRenderingContext2D) {
  const logoPath = new Path2D(LOGO_PATH);
  const tinted = (color: string): HTMLCanvasElement => {
    const k = makeCanvas();
    drawLogo(context2d(k), logoPath, color);
    return k;
  };
  const logo = tinted(GRAY);
  const shades = Array.from({ length: 16 }, (_, i) => {
    const v = 20 + Math.round(i * 146 / 15); // last shade == logo gray
    return tinted(`rgb(${v},${v},${v})`);
  });
  const lowMask = lowResMask(logoPath);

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
    ctx, logo, shades, lowMask, lowPx, fx, fxG, clipped, showLow, perPixel,
    red: tinted('rgb(166,0,0)'), green: tinted('rgb(0,166,0)'), blue: tinted('rgb(0,0,166)'),
    edges: outlinePixels(lowMask),
    ...polarTables(),
  };
}

export type LogoFxKit = ReturnType<typeof createLogoFxKit>;
