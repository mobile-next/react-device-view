import React, { useEffect, useRef } from 'react';
import { startLogoFx } from './startLogoFx';

// The Apple logo with a rotating set of demoscene effects playing on it.
export const LogoFx: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) {
      return;
    }
    return startLogoFx(canvasRef.current);
  }, []);

  return <canvas ref={canvasRef} data-boot-fx style={{ aspectRatio: '1', imageRendering: 'pixelated', ...style }} />;
};
