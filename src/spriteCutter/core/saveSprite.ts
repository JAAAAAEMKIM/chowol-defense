/**
 * Sprite Lab 이 읽을 수 있는 형식으로 cutter 결과물 저장.
 * public/assets/sprites/cut/<name>_<slot>.png + <name>_<slot>.json
 */

import { buildPlan, drawSheet, computeSheetSize } from './frameBuilder';
import type { CellRect } from './sliceMath';
import type { FrameSelection } from './frameBuilder';

export interface SaveSpriteParams {
  name: string;                    // 예: 'firen_ball'
  slot: string;                    // 예: 'flight'
  fps: number;
  loop: boolean;
  sourceImage: HTMLImageElement;
  cells: readonly CellRect[];
  selections: readonly FrameSelection[];
  sourcePath?: string;             // asset 기반일 때 원본 경로 기록용
}

export interface SaveResult {
  ok: boolean;
  pngPath?: string;
  metaPath?: string;
  error?: string;
}

export async function saveSprite(p: SaveSpriteParams): Promise<SaveResult> {
  const plan = buildPlan(p.cells, p.selections);
  if (plan.ordered.length === 0) return { ok: false, error: 'no frames selected' };

  // 1) Canvas 에 normalized sheet 그리기
  const canvas = document.createElement('canvas');
  drawSheet(p.sourceImage, plan, canvas);
  const pngDataUrl = canvas.toDataURL('image/png');

  // 2) 메타
  const size = computeSheetSize(plan);
  const meta = {
    name: p.name,
    slot: p.slot,
    frameWidth: plan.cellW,
    frameHeight: plan.cellH,
    frameCount: plan.ordered.length,
    endFrame: plan.ordered.length - 1,
    fps: p.fps,
    loop: p.loop,
    sheet: { width: size.width, height: size.height },
    source: p.sourcePath,
    generatedAt: new Date().toISOString(),
    registryEntry: {
      kind: 'projectile',
      id: `cut_${p.name}`,
      displayName: `${p.name} (cut)`,
      group: '커터 / 사용자',
      scale: 1.0,
      origin: { x: 0.5, y: 0.5 },
      flight: {
        sheetPath: `assets/sprites/cut/${p.name}_${p.slot}.png`,
        frameWidth: plan.cellW,
        frameHeight: plan.cellH,
        endFrame: plan.ordered.length - 1,
        fps: p.fps,
        loop: p.loop,
      },
    },
  };

  // 3) 서버에 저장
  try {
    const res = await fetch('/api/save-sprite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: p.name, slot: p.slot, pngDataUrl, meta }),
    });
    if (!res.ok) return { ok: false, error: await res.text() };
    const j = await res.json();
    return { ok: true, pngPath: j.pngPath, metaPath: j.metaPath };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
