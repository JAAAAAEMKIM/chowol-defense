/**
 * Sprite Cutter - Frame 조립 & 저장 로직.
 *
 * 자른 cell rect 들 중 사용자가 선택한 frames 을
 * 사용자 지정 순서로 가로 배치해서 normalized sprite sheet 을 만든다.
 *
 * 모든 frame 은 동일 크기 (max w × max h) 로 padded.
 */

import type { CellRect } from './sliceMath';

export interface FrameSelection {
  /** sliceMath.computeCells() 출력의 index. */
  cellIndex: number;
  used: boolean;
  /** 최종 sheet 에서의 order (0부터). used=false 이면 무시. */
  order: number;
}

export interface BuildPlan {
  /** 각 frame 이 차지하는 canvas cell 크기 (모든 cell 통일). */
  cellW: number;
  cellH: number;
  /** 순서대로 정렬된 최종 frame rect 리스트 (원본 이미지 좌표). */
  ordered: CellRect[];
}

/**
 * 선택/순서 상태로부터 sheet 빌드 plan 계산.
 * used=true 만 포함, order 로 정렬.
 */
export function buildPlan(
  cells: readonly CellRect[],
  selections: readonly FrameSelection[],
): BuildPlan {
  const byIndex = new Map(selections.map((s) => [s.cellIndex, s]));
  const used = cells
    .map((c, i) => ({ cell: c, sel: byIndex.get(i) }))
    .filter((e) => e.sel && e.sel.used)
    .sort((a, b) => (a.sel!.order - b.sel!.order));

  if (used.length === 0) return { cellW: 0, cellH: 0, ordered: [] };

  const cellW = Math.max(...used.map((e) => e.cell.w));
  const cellH = Math.max(...used.map((e) => e.cell.h));
  return { cellW, cellH, ordered: used.map((e) => e.cell) };
}

/**
 * normalized sheet 의 전체 크기 계산.
 */
export function computeSheetSize(plan: BuildPlan): { width: number; height: number } {
  if (plan.ordered.length === 0) return { width: 0, height: 0 };
  return { width: plan.cellW * plan.ordered.length, height: plan.cellH };
}

/**
 * plan 에 따라 canvas 에 sprite sheet 을 그린다.
 * 각 frame 은 canvas cell 내 가로-중앙, 세로-하단 정렬.
 *
 * @param source - 원본 이미지 (HTMLImageElement or ImageBitmap or Canvas)
 * @param plan - buildPlan 결과
 * @returns OffscreenCanvas or HTMLCanvasElement (환경에 따라). toBlob 으로 PNG 변환 가능.
 */
export function drawSheet(
  source: CanvasImageSource,
  plan: BuildPlan,
  canvas: HTMLCanvasElement,
): void {
  const { width, height } = computeSheetSize(plan);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < plan.ordered.length; i++) {
    const r = plan.ordered[i];
    const dx = i * plan.cellW + Math.floor((plan.cellW - r.w) / 2);
    const dy = plan.cellH - r.h; // bottom-align
    ctx.drawImage(source, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h);
  }
}
