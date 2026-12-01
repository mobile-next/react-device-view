import {
  W, H, LW, LH, CX, CY, SIX, OY, LOGO_H, LOGO_SCALE,
  PAL, FIRE_PAL, BLACK, rgb, gray, clamp8, scaleColor, makeCanvas, context2d, LogoFxKit,
} from './logoFxKit';

export interface LogoEffect {
  name: string;
  fps: 15 | 30 | 60;
  init?: () => void;
  draw: (seconds: number, progress: number) => void; // progress runs 0..1 over the effect
}

interface Star { x: number; y: number; z: number }
interface RainColumn { x: number; speed: number; off: number }

const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789';
const SCROLL_TEXT = 'MOBILE NEXT * DEVICE INCOMING *';
const MANDEL_X = -0.743643887037151, MANDEL_Y = 0.131825904205330, MANDEL_ITER = 80;
const KALEIDO_SEG = Math.PI / 4;
const LIFE_GRID = LW / 2; // one game-of-life cell = 2x2 low-res pixels

const rnd = (s: number): number => (Math.random() - 0.5) * 2 * s;

export function createLogoEffects(kit: LogoFxKit): LogoEffect[] {
  const { ctx, shades, lowMask, lowPx, fx, fxG, clipped, showLow, perPixel, dist, angle, tunnelAngle, tunnelDepth } = kit;
  return [
    ...classicEffects(kit),
    { name: 'tunnel', fps: 60, draw(t) {
      const sa = t * 40 | 0, sd = t * 150 | 0, DARK = gray(20);
      perPixel((x, y, i) => {
        if (tunnelDepth[i] > 600) {
          return BLACK;
        }
        const isLit = (((tunnelAngle[i] + sa) >> 4) ^ ((tunnelDepth[i] + sd) >> 4)) & 1;
        return isLit ? PAL[(tunnelDepth[i] + t * 60) & 255] : DARK;
      });
    } },
    matrixRain(kit),
    { name: 'metaballs', fps: 30, draw(t) {
      const balls = [0, 1, 2, 3, 4].map((k) => ({
        x: CX + Math.sin(t * (1 + k * 0.3) + k) * 55,
        y: CY + Math.cos(t * (1.2 + k * 0.2) + k * 2) * 65,
      }));
      perPixel((x, y) => {
        const f = balls.reduce((sum, b) => sum + 300 / ((x - b.x) ** 2 + (y - b.y) ** 2 + 1), 0);
        return f > 1 ? PAL[(f * 40 + t * 50) & 255] : gray(40 + f * 80 | 0);
      });
    } },
    { name: 'moire', fps: 60, draw(t) {
      const ax = CX + Math.sin(t) * 50, ay = CY + Math.cos(t * 0.7) * 60;
      const bx = CX - Math.sin(t * 1.3) * 50, by = CY - Math.cos(t * 0.9) * 60;
      const ON = gray(220), OFF = gray(25);
      perPixel((x, y) => {
        const d1 = Math.hypot(x - ax, y - ay) | 0, d2 = Math.hypot(x - bx, y - by) | 0;
        return (((d1 >> 2) ^ (d2 >> 2)) & 1) ? ON : OFF;
      });
    } },
    { name: 'mosaic', fps: 30, draw(t, p) {
      const b = 1 + Math.round(Math.sin(p * Math.PI * 3) ** 2 * 14);
      for (let y = 0, i = 0; y < LH; y++) {
        for (let x = 0; x < LW; x++, i++) {
          const bx = Math.min(LW - 1, x - x % b + (b >> 1)), by = Math.min(LH - 1, y - y % b + (b >> 1));
          lowPx[i] = lowMask[by * LW + bx] ? PAL[(bx + by + t * 80) & 255] : BLACK;
        }
      }
      showLow(false);
    } },
    shadebobs(kit),
    sineScroller(kit),
    { name: 'kefrens bars', fps: 60, draw(t) {
      const BAR = 14, line = new Uint32Array(LW).fill(BLACK);
      for (let y = 0; y < LH; y++) {
        const bx = (CX - BAR / 2 + Math.sin(y * 0.045 + t * 2.2) * Math.cos(y * 0.013 - t) * 70) | 0;
        const base = PAL[(y * 2 + t * 60) & 255];
        for (let k = 0; k < BAR; k++) {
          if (bx + k >= 0 && bx + k < LW) {
            line[bx + k] = scaleColor(base, Math.sin((k + 0.5) / BAR * Math.PI));
          }
        }
        for (let x = 0, i = y * LW; x < LW; x++, i++) {
          lowPx[i] = lowMask[i] ? line[x] : BLACK;
        }
      }
      showLow(true);
    } },
    { name: 'chessboard', fps: 60, draw(t) {
      const WHITE = gray(230), MAG = rgb(200, 30, 120), BLUE = rgb(40, 120, 220), hy = CY - 15;
      perPixel((x, y) => {
        const dy = y - hy;
        if (Math.abs(dy) < 1) {
          return BLACK;
        }
        const z = 100 / Math.abs(dy);
        const wx = (x - CX) * z * 0.03 + Math.sin(t * 1.5) * 2, wz = z + t * 4;
        const isWhite = (Math.floor(wx) + Math.floor(wz)) & 1;
        return scaleColor(isWhite ? WHITE : (dy > 0 ? MAG : BLUE), Math.min(1, Math.abs(dy) / 45));
      });
    } },
    gameOfLife(kit),
    { name: 'kaleidoscope', fps: 60, draw(t) {
      perPixel((x, y, i) => {
        const a = Math.abs((((angle[i] + t * 0.5) % KALEIDO_SEG) + KALEIDO_SEG) % KALEIDO_SEG - KALEIDO_SEG / 2);
        const r = dist[i], u = Math.cos(a) * r, v = Math.sin(a) * r;
        const w = Math.sin(u * 0.12 + t) + Math.sin(v * 0.2 - t * 1.4) + Math.sin((u + v) * 0.06 + t * 0.5);
        return PAL[(w * 40 + r * 2 - t * 60) & 255];
      });
    } },
    { name: 'magnifying lens', fps: 60, draw(t) {
      const lx = CX + Math.sin(t * 1.3) * 45, ly = CY + Math.cos(t * 0.9) * 55, R2 = 34 * 34;
      const LIGHT = gray(150), DARK = gray(120), DEEP = gray(60);
      perPixel((x, y) => {
        const dx = x - lx, dy = y - ly, d2 = dx * dx + dy * dy;
        if (d2 >= R2) {
          return ((x >> 3 ^ y >> 3) & 1) ? LIGHT : DARK;
        }
        const f = 0.35 + 0.65 * d2 / R2, sx = (lx + dx * f) | 0, sy = (ly + dy * f) | 0;
        const isOn = (sx >> 3 ^ sy >> 3) & 1;
        return scaleColor(isOn ? PAL[(sx + sy + t * 60) & 255] : DEEP, 0.7 + (1 - d2 / R2) * 0.5);
      });
    } },
    { name: 'venetian blinds', fps: 60, draw(t) {
      const SLAT = 10;
      for (let s = 0; s * SLAT < H; s++) {
        const c = Math.abs(Math.cos(t * 3 - s * 0.35)), h = Math.max(0.5, c * SLAT), y0 = s * SLAT;
        ctx.drawImage(shades[4 + Math.round(c * 11)], 0, y0, W, SLAT, 0, y0 + (SLAT - h) / 2, W, h);
      }
    } },
    { name: 'mandelbrot zoom', fps: 30, draw(t) {
      const scale = 3 * Math.pow(0.3, t) / LW;
      perPixel((x, y) => {
        const cr = MANDEL_X + (x - CX) * scale, ci = MANDEL_Y + (y - CY) * scale;
        let zr = 0, zi = 0, n = 0;
        while (n < MANDEL_ITER && zr * zr + zi * zi < 4) {
          [zr, zi] = [zr * zr - zi * zi + cr, 2 * zr * zi + ci];
          n++;
        }
        return n === MANDEL_ITER ? BLACK : PAL[(n * 6 + t * 40) & 255];
      });
    } },
    { name: 'halftone', fps: 60, draw(t) {
      clipped((g) => {
        g.fillStyle = '#111';
        g.fillRect(0, 0, W, H);
        for (let y = 4; y < H; y += 8) {
          for (let x = 4; x < W; x += 8) {
            if (!lowMask[(y >> 1) * LW + (x >> 1)]) {
              continue;
            }
            const v = (Math.sin(x * 0.03 + t * 2) + Math.sin(y * 0.04 - t * 1.5) + Math.sin((x + y) * 0.02 + t) + 3) / 6;
            g.fillStyle = `hsl(${(x + y + t * 80) % 360 | 0} 80% 65%)`;
            g.beginPath();
            g.arc(x, y, 0.5 + v * 4.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      });
    } },
    { name: 'tv static', fps: 30, draw(t) {
      const q = Math.max(0, Math.sin(t * 1.7)) ** 2; // how "tuned in" the logo is
      const rollY = (t * 60) % LH;
      perPixel((x, y) => {
        const roll = ((y - rollY + LH) % LH) < 12 ? 50 : 0;
        return gray(clamp8(Math.random() * 200 * (1 - q) + 166 * q + roll));
      });
    } },
  ];

  // effects 1-8: plasma .. copper bars
  function classicEffects(k: LogoFxKit): LogoEffect[] {
    return [
      { name: 'plasma', fps: 60, draw(t) {
        perPixel((x, y, i) => {
          const v = Math.sin(x * 0.06 + t) + Math.sin(y * 0.05 - t * 1.3) + Math.sin((x + y) * 0.035 + t * 0.7) + Math.sin(dist[i] * 0.08 - t * 2);
          return PAL[(v * 32 + t * 40) & 255];
        });
      } },
      { name: '3d spin', fps: 60, draw(t, p) {
        const a = p * Math.PI * 4; // two full turns, lands facing front
        const cs = Math.cos(a), sn = Math.sin(a), N = 12;
        const face = shades[4 + Math.round(Math.abs(cs) * 11)];
        for (let j = 0; j <= N; j++) {
          const z = (cs >= 0 ? j : N - j) - N / 2; // far layers first
          ctx.save();
          ctx.translate(W / 2 + sn * z * 1.6, Math.sin(t * 2) * 6 * (1 - p));
          ctx.scale(cs, 1);
          ctx.translate(-W / 2, 0);
          ctx.drawImage(j === N ? face : shades[3], 0, 0);
          ctx.restore();
        }
      } },
      fire(k),
      { name: 'rainbow stripes', fps: 60, draw(t) {
        clipped((g) => {
          for (let y = 0; y < H; y += 2) {
            const band = Math.floor((y + t * 60 + Math.sin(y * 0.03 + t * 3) * 12) / 20);
            g.fillStyle = SIX[((band % 6) + 6) % 6];
            g.fillRect(0, y, W, 2);
          }
        });
      } },
      starfield(k),
      { name: 'rgb glitch', fps: 30, draw() {
        const isBig = Math.random() < 0.25, s = isBig ? 12 : 3;
        fxG.clearRect(0, 0, W, H);
        fxG.globalCompositeOperation = 'lighter';
        fxG.drawImage(k.red, rnd(s), rnd(s) / 3);
        fxG.drawImage(k.green, 0, 0);
        fxG.drawImage(k.blue, rnd(s), rnd(s) / 3);
        fxG.globalCompositeOperation = 'source-over';
        for (let y = 0; y < H;) {
          const h = 4 + Math.random() * 30 | 0;
          ctx.drawImage(fx, 0, y, W, h, isBig && Math.random() < 0.3 ? rnd(30) : 0, y, W, h);
          y += h;
        }
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (let y = 0; y < H; y += 3) {
          ctx.fillRect(0, y, W, 1);
        }
      } },
      { name: 'rotozoom', fps: 60, draw(t) {
        const a = t * 0.8, z = 1.5 + Math.sin(t * 1.3);
        const ca = Math.cos(a) * z, sa = Math.sin(a) * z;
        perPixel((x, y) => {
          const dx = x - CX, dy = y - CY;
          const u = (dx * ca - dy * sa + t * 40) | 0, v = (dx * sa + dy * ca) | 0;
          return PAL[(u ^ v) & 255];
        });
      } },
      { name: 'copper bars', fps: 60, draw(t) {
        clipped((g) => {
          g.fillStyle = '#222';
          g.fillRect(0, 0, W, H);
          for (let i = 0; i < 7; i++) {
            const y = H / 2 + Math.sin(t * 2 + i * 0.45) * 110;
            const hue = (i * 50 + t * 60) % 360 | 0;
            const gr = g.createLinearGradient(0, y - 12, 0, y + 12);
            gr.addColorStop(0, `hsl(${hue} 100% 0%)`);
            gr.addColorStop(0.5, `hsl(${hue} 100% 75%)`);
            gr.addColorStop(1, `hsl(${hue} 100% 0%)`);
            g.fillStyle = gr;
            g.fillRect(0, y - 12, W, 24);
          }
        });
      } },
    ];
  }
}

function fire({ lowMask, lowPx, edges, showLow }: LogoFxKit): LogoEffect {
  const heat = new Uint8Array(LW * LH);
  const DARK = gray(45);
  return { name: 'fire', fps: 30, init() { heat.fill(0); }, draw() {
    for (let i = 0; i < LW * (LH - 2); i++) {
      const v = (heat[i + LW - 1] + heat[i + LW] + heat[i + LW + 1] + heat[i + 2 * LW]) >> 2;
      heat[i] = Math.max(0, v - (Math.random() * 5 | 0));
    }
    for (const e of edges) {
      heat[e] = 128 + Math.random() * 127;
    }
    for (let i = 0; i < LW * LH; i++) {
      lowPx[i] = lowMask[i] && heat[i] < 60 ? DARK : FIRE_PAL[heat[i]];
    }
    showLow(false);
  } };
}

function starfield({ clipped }: LogoFxKit): LogoEffect {
  const stars: Star[] = Array.from({ length: 400 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
  return { name: 'starfield', fps: 60, draw(t) {
    clipped((g) => {
      g.fillStyle = '#000a1a';
      g.fillRect(0, 0, W, H);
      for (const s of stars) {
        const z = ((s.z - t * 0.4) % 1 + 1) % 1 + 0.02;
        const b = 1 - z, r = b * 3 + 0.5;
        g.fillStyle = `rgba(255,255,255,${b})`;
        g.fillRect(W / 2 + s.x / z * 60, H / 2 + s.y / z * 60, r, r);
      }
    });
  } };
}

function matrixRain({ clipped }: LogoFxKit): LogoEffect {
  const cols: RainColumn[] = Array.from({ length: W / 10 }, (_, i) => ({ x: i * 10, speed: 80 + Math.random() * 160, off: Math.random() * H }));
  return { name: 'matrix rain', fps: 30, draw(t) {
    clipped((g) => {
      g.fillStyle = '#010a01';
      g.fillRect(0, 0, W, H);
      g.font = '10px monospace';
      for (const col of cols) {
        const head = Math.floor(((col.off + t * col.speed) % (H + 150)) / 10);
        for (let k = 0; k < 15; k++) {
          const row = head - k;
          const ch = GLYPHS[(col.x * 31 + row * 17 + (k % 3 === 0 ? t * 6 | 0 : 0)) % GLYPHS.length];
          g.fillStyle = k === 0 ? '#cfc' : `rgba(0,255,70,${1 - k / 15})`;
          g.fillText(ch, col.x, row * 10);
        }
      }
    });
  } };
}

function shadebobs({ clipped }: LogoFxKit): LogoEffect {
  const bobs = makeCanvas(), bobsG = context2d(bobs);
  return { name: 'shadebobs', fps: 60, init() { bobsG.clearRect(0, 0, W, H); }, draw(t) {
    bobsG.globalCompositeOperation = 'source-over';
    bobsG.fillStyle = 'rgba(0,0,0,.04)';
    bobsG.fillRect(0, 0, W, H);
    bobsG.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const x = W / 2 + Math.sin(t * (1.3 + k * 0.4) + k) * 90;
      const y = H / 2 + Math.cos(t * (1.7 + k * 0.3) + k * 1.7) * 110;
      const gr = bobsG.createRadialGradient(x, y, 0, x, y, 40);
      gr.addColorStop(0, `hsla(${(k * 90 + t * 40) % 360 | 0} 100% 60% / .25)`);
      gr.addColorStop(1, 'hsla(0 0% 0% / 0)');
      bobsG.fillStyle = gr;
      bobsG.fillRect(x - 40, y - 40, 80, 80);
    }
    clipped((g) => {
      g.fillStyle = '#111';
      g.fillRect(0, 0, W, H);
      g.drawImage(bobs, 0, 0);
    });
  } };
}

function sineScroller({ clipped }: LogoFxKit): LogoEffect {
  return { name: 'sine scroller', fps: 60, draw(t) {
    clipped((g) => {
      g.fillStyle = '#05051a';
      g.fillRect(0, 0, W, H);
      g.font = 'bold 40px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const x0 = W - t * 320;
      [...SCROLL_TEXT].forEach((ch, i) => {
        const x = x0 + i * 26;
        if (x < -30 || x > W + 30) {
          return;
        }
        g.fillStyle = `hsl(${(x + t * 100) % 360 | 0} 90% 65%)`;
        g.fillText(ch, x, OY + LOGO_H * LOGO_SCALE * 0.58 + Math.sin(x * 0.02 + t * 3) * 45);
      });
    });
  } };
}

function gameOfLife({ lowMask, perPixel }: LogoFxKit): LogoEffect {
  const G = LIFE_GRID;
  const lifeMask = Uint8Array.from({ length: G * G }, (_, i) => lowMask[(i / G | 0) * 2 * LW + (i % G) * 2]);
  const DEAD = gray(35);
  let life: Uint8Array = new Uint8Array(G * G); // cell age, 0 = dead
  const alive = (j: number): number => (life[j] ? 1 : 0);
  const step = (): Uint8Array => {
    const next = new Uint8Array(G * G);
    for (let y = 1; y < G - 1; y++) {
      for (let x = 1; x < G - 1; x++) {
        const i = y * G + x;
        if (!lifeMask[i]) {
          continue;
        }
        const n = alive(i - G - 1) + alive(i - G) + alive(i - G + 1) + alive(i - 1) + alive(i + 1) + alive(i + G - 1) + alive(i + G) + alive(i + G + 1);
        next[i] = n === 3 || (n === 2 && life[i]) ? Math.min(255, life[i] + 1) : 0;
      }
    }
    return next;
  };
  return { name: 'game of life', fps: 15, init() { life = lifeMask.map((m) => (m && Math.random() < 0.35 ? 1 : 0)); }, draw(t) {
    life = step();
    perPixel((x, y) => {
      const age = life[(y >> 1) * G + (x >> 1)];
      return age ? PAL[(age * 12 + t * 30) & 255] : DEAD;
    });
  } };
}
