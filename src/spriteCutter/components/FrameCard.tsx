import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useRef } from 'react';
import type { CellRect } from '../core/sliceMath';

interface Props {
  id: string;
  index: number;
  cell: CellRect;
  image: HTMLImageElement;
  used: boolean;
  onToggleUse: () => void;
}

export function FrameCard({ id, index, cell, image, used, onToggleUse }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = cell.w;
    canvas.height = cell.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cell.w, cell.h);
    ctx.drawImage(image, cell.x, cell.y, cell.w, cell.h, 0, 0, cell.w, cell.h);
  }, [image, cell]);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`frame-card ${isDragging ? 'dragging' : ''} ${!used ? 'disabled' : ''}`}
      {...attributes}
      {...listeners}
    >
      <div className="thumb">
        <canvas
          ref={canvasRef}
          style={{
            width: cell.w * 2,
            height: cell.h * 2,
            imageRendering: 'pixelated',
          }}
        />
      </div>
      <div className="meta">
        <span>#{index}</span>
        <label onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={used}
            onChange={onToggleUse}
          />
          {' '}use
        </label>
      </div>
    </div>
  );
}
