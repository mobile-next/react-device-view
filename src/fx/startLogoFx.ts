import { W, H, context2d, createLogoFxKit, LogoShape } from './logoFxKit';
import { createLogoEffects } from './logoFxEffects';

// Each effect runs, cross-fades back to the plain logo, holds it, then the next starts.
const EFFECT_MS = 3800, PAUSE_MS = 1500, FADE_MS = 300;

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
  let index = 0, start = performance.now(), lastDraw = 0, raf = 0;
  effects[0].init?.();

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const elapsed = now - start;
    if (elapsed > EFFECT_MS + PAUSE_MS) {
      index = (index + 1) % effects.length;
      start = now;
      effects[index].init?.();
      return;
    }
    const effect = effects[index];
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
