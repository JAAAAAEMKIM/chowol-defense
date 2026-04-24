import { useEffect, useRef } from 'react';
import type { CellRect } from '../core/sliceMath';

interface Props {
  image: HTMLImageElement;
  cells: readonly CellRect[];
  scale?: number;
  maxThumbWidth?: number;
}

/**
 * 잘린 frame 들을 thumbnail grid 로 나열.
 * Slice phase 에서 각 cell 이 어떻게 잘리는지 한눈에 확인하는 용도.
 */
export function FrameThumbnails({ image, cells, scale = 2, maxThumbWidth = 160 }: Props) {
  const refs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    for (let i = 0; i < cells.length; i++) {
      const canvas = refs.current[i];
      if (!canvas) continue;
      const c = cells[i];
      canvas.width = c.w;
      canvas.height = c.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, c.w, c.h);
      ctx.drawImage(image, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
    }
  }, [image, cells]);

  if (cells.length === 0) {
    return <div className="empty">cell 없음 — Grid/Offset 설정 필요</div>;
  }

  return (
    <div className="thumb-grid" style={{ display: 'grid', gap: 6, gridTemplateColumns: `repeat(auto-fill, minmax(${Math.min(maxThumbWidth, (cells[0]?.w ?? 40) * scale + 16)}px, 1fr))` }}>
      {cells.map((c, i) => (
        <div key={i} className="thumb-cell" style={{ background: '#000', border: '1px solid var(--border)', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4, minHeight: 48 }}>
            <canvas
              ref={(el) => { refs.current[i] = el; }}
              style={{
                width: Math.min(c.w * scale, maxThumbWidth),
                height: Math.min(c.h * scale, c.h * (maxThumbWidth / c.w)),
                imageRendering: 'pixelated',
              }}
            />
          </div>
          <div style={{ fontSize: 10, color: 'var(--muted)', padding: '2px 6px', background: 'var(--panel-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>#{i}</span>
            <span>{c.w}×{c.h}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
