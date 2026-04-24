import { useEffect, useRef, useState } from 'react';
import type { BuildPlan } from '../core/frameBuilder';

interface Props {
  image: HTMLImageElement;
  plan: BuildPlan;
  initialFps?: number;
  initialScale?: number;
}

/**
 * 실제 애니메이션 재생기. 선택된 frame 들을 순서대로 재생.
 * Play/Pause, FPS, Scale, Loop 제어.
 */
export function AnimationPlayer({ image, plan, initialFps = 10, initialScale = 3 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(initialFps);
  const [scale, setScale] = useState(initialScale);
  // 우측 패널 폭(~400) 에 맞춰 자동 scale 계산
  const maxPreview = 380;
  const [loop, setLoop] = useState(true);
  const [frameIdx, setFrameIdx] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const accumRef = useRef<number>(0);

  const total = plan.ordered.length;

  // frame 직접 그리기
  const drawFrame = (idx: number) => {
    const canvas = canvasRef.current;
    if (!canvas || total === 0) return;
    canvas.width = plan.cellW;
    canvas.height = plan.cellH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, plan.cellW, plan.cellH);
    const r = plan.ordered[idx];
    if (!r) return;
    const dx = Math.floor((plan.cellW - r.w) / 2);
    const dy = plan.cellH - r.h;
    ctx.drawImage(image, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h);
  };

  // 재생 루프
  useEffect(() => {
    if (!playing || total === 0) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return;
    }
    const msPerFrame = 1000 / Math.max(1, fps);
    lastTsRef.current = 0;
    accumRef.current = 0;
    const tick = (ts: number) => {
      if (lastTsRef.current === 0) {
        lastTsRef.current = ts;
      } else {
        accumRef.current += ts - lastTsRef.current;
        lastTsRef.current = ts;
        while (accumRef.current >= msPerFrame) {
          accumRef.current -= msPerFrame;
          setFrameIdx((i) => {
            const next = i + 1;
            if (next >= total) {
              if (loop) return 0;
              setPlaying(false);
              return total - 1;
            }
            return next;
          });
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, fps, total, loop]);

  // frameIdx / plan 변경 시 그리기
  useEffect(() => {
    if (frameIdx >= total) setFrameIdx(total > 0 ? total - 1 : 0);
    drawFrame(frameIdx);
  }, [frameIdx, plan, image]); // eslint-disable-line react-hooks/exhaustive-deps

  // plan 변경 시 재생 리셋
  useEffect(() => {
    setFrameIdx(0);
  }, [plan]);

  if (total === 0) {
    return <div className="empty" style={{ padding: 12 }}>사용된 프레임 없음</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ background: '#000', padding: 12, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: Math.min(plan.cellH * scale + 24, maxPreview + 24) }}>
        <canvas
          ref={canvasRef}
          style={{
            width: plan.cellW * scale,
            height: plan.cellH * scale,
            maxWidth: maxPreview,
            maxHeight: maxPreview,
            imageRendering: 'pixelated',
          }}
        />
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => setPlaying((p) => !p)}>
          {playing ? '⏸' : '▶'}
        </button>
        <button className="btn" onClick={() => setFrameIdx((i) => (i - 1 + total) % total)}>◀▏</button>
        <button className="btn" onClick={() => setFrameIdx((i) => (i + 1) % total)}>▏▶</button>
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>
          {frameIdx + 1} / {total}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <label style={{ fontSize: 11, color: 'var(--muted)', minWidth: 40 }}>FPS</label>
        <input type="range" min="1" max="60" value={fps} onChange={(e) => setFps(Number(e.target.value))} style={{ flex: 1 }} />
        <span style={{ fontSize: 11, minWidth: 30, textAlign: 'right' }}>{fps}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <label style={{ fontSize: 11, color: 'var(--muted)', minWidth: 40 }}>Scale</label>
        <input type="range" min="1" max="8" step="0.5" value={scale} onChange={(e) => setScale(Number(e.target.value))} style={{ flex: 1 }} />
        <span style={{ fontSize: 11, minWidth: 30, textAlign: 'right' }}>{scale.toFixed(1)}x</span>
      </div>
      <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
        <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> loop
      </label>
    </div>
  );
}
