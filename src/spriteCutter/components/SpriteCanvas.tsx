import { useEffect, useRef, type ReactNode } from 'react';
import type { CellRect } from '../core/sliceMath';

interface Props {
  image: HTMLImageElement;
  cells: readonly CellRect[];
  scale: number;
  onScaleChange?: (s: number) => void;
  showIndexes?: boolean;
  /** crop overlay 등 추가 레이어를 image 위에 덮어쓸 때 사용. */
  overlay?: ReactNode;
}

export function SpriteCanvas({ image, cells, scale, onScaleChange, showIndexes = true, overlay }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0);
  }, [image]);

  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    const next = Math.max(0.25, Math.min(8, scale * delta));
    onScaleChange?.(next);
  };

  return (
    <div className="canvas-wrap" onWheel={onWheel}>
      <div className="canvas-inner" style={{ width: w, height: h }}>
        <canvas
          ref={canvasRef}
          className="source"
          style={{ width: w, height: h }}
        />
        <svg
          className="guide-layer"
          width={w}
          height={h}
          viewBox={`0 0 ${image.naturalWidth} ${image.naturalHeight}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          {cells.map((c, i) => (
            <g key={i}>
              <rect
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                fill="none"
                stroke="#ff3b30"
                strokeWidth={Math.max(1 / scale, 0.5)}
              />
              {showIndexes && c.w > 20 && (
                <text
                  x={c.x + 2}
                  y={c.y + 10}
                  fill="#ff3b30"
                  fontSize={Math.max(9, 10 / scale)}
                  fontFamily="monospace"
                  stroke="#000"
                  strokeWidth={0.3 / scale}
                  paintOrder="stroke"
                >
                  {i}
                </text>
              )}
            </g>
          ))}
        </svg>
        {overlay}
      </div>
    </div>
  );
}
