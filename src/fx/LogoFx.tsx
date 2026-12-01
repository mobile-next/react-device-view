import React, { useEffect, useRef } from 'react';
import { startLogoFx } from './startLogoFx';
import { LogoShape } from './logoFxKit';

interface LogoFxProps {
  shape: LogoShape;
  style?: React.CSSProperties;
}

// A logo with a rotating set of demoscene effects playing on it.
export const LogoFx: React.FC<LogoFxProps> = ({ shape, style }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) {
      return;
    }
    return startLogoFx(canvasRef.current, shape);
  }, [shape]);

  return <canvas ref={canvasRef} data-boot-fx style={{ aspectRatio: '1', imageRendering: 'pixelated', ...style }} />;
};
