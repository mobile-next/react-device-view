import { W, H, context2d, createLogoFxKit, LogoShape } from './logoFxKit';
import { createLogoEffects } from './logoFxEffects';

// Each effect runs, cross-fades back to the plain logo, holds it, then the next starts.
const EFFECT_MS = 3800, PAUSE_MS = 1500, FADE_MS = 300;

// Random order of 0..n-1 (Fisher-Yates); never starts with `notFirst`, so no effect plays twice in a row.
function shuffled(n: number, notFirst = -1): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order[0] === notFirst) {
    [order[0], order[n - 1]] = [order[n - 1], order[0]];
  }
  return order;
}

// Runs the demoscene loop on a 400x400 canvas. Returns a stop function.
export function startLogoFx(canvas: HTMLCanvasElement, shape: LogoShape): () => void {
  canvas.width = W;
  canvas.height = H;
  const ctx = context2d(canvas);
  const kit = createLogoFxKit(ctx, shape);
  const drawPlainLogo = (): void => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(kit.logo, 0, 0);
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    drawPlainLogo();
    return () => {};
  }

  const effects = createLogoEffects(kit);
  let order = shuffled(effects.length), slot = 0, start = performance.now(), lastDraw = 0, raf = 0;
  const current = () => effects[order[slot]];
  current().init?.();

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const elapsed = now - start;
    if (elapsed > EFFECT_MS + PAUSE_MS) {
      slot++;
      if (slot === order.length) {
        order = shuffled(effects.length, order[slot - 1]);
        slot = 0;
      }
      start = now;
      current().init?.();
      return;
    }
    const effect = current();
    if (now - lastDraw < 1000 / effect.fps - 2) {
      return;
    }
    lastDraw = now;
    if (elapsed >= EFFECT_MS) {
      drawPlainLogo();
      return;
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    effect.draw(elapsed / 1000, elapsed / EFFECT_MS);
    const fade = Math.min(1, Math.max(1 - elapsed / FADE_MS, (elapsed - (EFFECT_MS - FADE_MS)) / FADE_MS));
    if (fade > 0) {
      ctx.globalAlpha = fade;
      drawPlainLogo();
      ctx.globalAlpha = 1;
    }
  };

  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
