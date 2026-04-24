import { useEffect, useRef } from 'react';
import type { SliceSpec } from '../core/sliceMath';

interface Props {
  spec: SliceSpec;
  onSpecChange: (s: SliceSpec) => void;
  scale: number;
}

type Edge = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se' | 'move';

/**
 * 이미지 crop rect overlay.
 * offsetLeft/Top/Right/Bottom 를 마우스 드래그로 조정.
 * 흔한 image crop UI 와 동일한 조작.
 */
export function CropRect({ spec, onSpecChange, scale }: Props) {
  const dragRef = useRef<{
    edge: Edge;
    startX: number; startY: number;
    start: { l: number; t: number; r: number; b: number };
  } | null>(null);

  const { imageW, imageH, offsetLeft, offsetTop, offsetRight, offsetBottom } = spec;
  const x = offsetLeft * scale;
  const y = offsetTop * scale;
  const usableW = Math.max(0, imageW - offsetLeft - offsetRight);
  const usableH = Math.max(0, imageH - offsetTop - offsetBottom);
  const w = usableW * scale;
  const h = usableH * scale;

  // 전역 pointermove/up — drag 중만 반응
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const { edge, startX, startY, start } = dragRef.current;
      const dx = (e.clientX - startX) / scale;
      const dy = (e.clientY - startY) / scale;
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      let newL = start.l, newT = start.t, newR = start.r, newB = start.b;
      const includes = (c: string) => edge.includes(c);
      if (includes('w')) newL = clamp(start.l + dx, 0, imageW - start.r - 1);
      if (includes('n')) newT = clamp(start.t + dy, 0, imageH - start.b - 1);
      if (includes('e')) newR = clamp(start.r - dx, 0, imageW - newL - 1);
      if (includes('s')) newB = clamp(start.b - dy, 0, imageH - newT - 1);
      // move: 4 offsets 를 고정 비율로
      if (edge === 'move') {
        const curUsableW = imageW - start.l - start.r;
        const curUsableH = imageH - start.t - start.b;
        newL = clamp(start.l + dx, 0, imageW - curUsableW);
        newT = clamp(start.t + dy, 0, imageH - curUsableH);
        newR = imageW - newL - curUsableW;
        newB = imageH - newT - curUsableH;
      }
      onSpecChange({
        ...spec,
        offsetLeft: Math.round(newL),
        offsetTop: Math.round(newT),
        offsetRight: Math.round(newR),
        offsetBottom: Math.round(newB),
      });
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [spec, scale, imageW, imageH]); // eslint-disable-line react-hooks/exhaustive-deps

  const beginDrag = (edge: Edge) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = {
      edge,
      startX: e.clientX,
      startY: e.clientY,
      start: { l: offsetLeft, t: offsetTop, r: offsetRight, b: offsetBottom },
    };
  };

  const H = 12; // handle size
  const handleStyle = (cursor: string): React.CSSProperties => ({
    position: 'absolute', width: H, height: H, background: '#ffd447', border: '1px solid #000',
    borderRadius: 2, cursor, zIndex: 3,
  });
  const edgeHandleStyle = (cursor: string): React.CSSProperties => ({
    position: 'absolute', background: '#ffd44755', cursor,
  });

  return (
    <div
      style={{
        position: 'absolute', left: 0, top: 0,
        width: imageW * scale, height: imageH * scale,
        pointerEvents: 'none',
      }}
    >
      {/* 외곽 dim (offset 영역 반투명) */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: y, background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 0, top: y + h, right: 0, bottom: 0, background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 0, top: y, width: x, height: h, background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: x + w, top: y, right: 0, height: h, background: 'rgba(0,0,0,0.35)', pointerEvents: 'none' }} />

      {/* crop rect border */}
      <div
        style={{
          position: 'absolute', left: x, top: y, width: w, height: h,
          border: '2px dashed #ffd447',
          boxSizing: 'border-box',
          cursor: 'move',
          pointerEvents: 'auto',
          zIndex: 2,
        }}
        onPointerDown={beginDrag('move')}
      />

      {/* edges (drag bars) */}
      <div style={{ ...edgeHandleStyle('ns-resize'), left: x + H, top: y - 3, width: Math.max(0, w - H * 2), height: 6, pointerEvents: 'auto', zIndex: 3 }} onPointerDown={beginDrag('n')} />
      <div style={{ ...edgeHandleStyle('ns-resize'), left: x + H, top: y + h - 3, width: Math.max(0, w - H * 2), height: 6, pointerEvents: 'auto', zIndex: 3 }} onPointerDown={beginDrag('s')} />
      <div style={{ ...edgeHandleStyle('ew-resize'), left: x - 3, top: y + H, width: 6, height: Math.max(0, h - H * 2), pointerEvents: 'auto', zIndex: 3 }} onPointerDown={beginDrag('w')} />
      <div style={{ ...edgeHandleStyle('ew-resize'), left: x + w - 3, top: y + H, width: 6, height: Math.max(0, h - H * 2), pointerEvents: 'auto', zIndex: 3 }} onPointerDown={beginDrag('e')} />

      {/* corners */}
      <div style={{ ...handleStyle('nwse-resize'), left: x - H / 2, top: y - H / 2, pointerEvents: 'auto' }} onPointerDown={beginDrag('nw')} />
      <div style={{ ...handleStyle('nesw-resize'), left: x + w - H / 2, top: y - H / 2, pointerEvents: 'auto' }} onPointerDown={beginDrag('ne')} />
      <div style={{ ...handleStyle('nesw-resize'), left: x - H / 2, top: y + h - H / 2, pointerEvents: 'auto' }} onPointerDown={beginDrag('sw')} />
      <div style={{ ...handleStyle('nwse-resize'), left: x + w - H / 2, top: y + h - H / 2, pointerEvents: 'auto' }} onPointerDown={beginDrag('se')} />
    </div>
  );
}
