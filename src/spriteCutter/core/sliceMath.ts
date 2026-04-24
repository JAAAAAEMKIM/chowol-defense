/**
 * Sprite Cutter - Slice 수학.
 * 순수 함수. UI/DOM 의존성 없음.
 *
 * 주어진 이미지 크기 + offset + rows/cols + gap 으로부터
 * 각 cell 의 rect (x, y, w, h) 를 생성한다.
 */

export interface SliceSpec {
  /** 원본 이미지 width. */
  imageW: number;
  /** 원본 이미지 height. */
  imageH: number;
  /** 시트 외곽 여백. 이 값만큼 안쪽 영역만 grid 로 분할. */
  offsetLeft: number;
  offsetTop: number;
  offsetRight: number;
  offsetBottom: number;
  /** grid 개수. */
  rows: number;
  cols: number;
  /** cell 간 수평/수직 간격. */
  gapX: number;
  gapY: number;
}

export interface CellRect {
  /** grid index (0-based). */
  row: number;
  col: number;
  /** absolute 좌표 (이미지 기준). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * spec 으로부터 cell rect 리스트 생성.
 * row-major 순서 (row 0 col 0, row 0 col 1, ..., row 1 col 0, ...).
 * cell 크기 = (usable - gap*(count-1)) / count, integer 내림.
 * 잔여 픽셀은 마지막 cell 에 자연스럽게 포함되지 않고 잘라낸다.
 */
export function computeCells(spec: SliceSpec): CellRect[] {
  const {
    imageW, imageH,
    offsetLeft, offsetTop, offsetRight, offsetBottom,
    rows, cols, gapX, gapY,
  } = spec;

  if (rows <= 0 || cols <= 0) return [];

  const usableW = imageW - offsetLeft - offsetRight;
  const usableH = imageH - offsetTop - offsetBottom;
  if (usableW <= 0 || usableH <= 0) return [];

  const totalGapX = gapX * Math.max(0, cols - 1);
  const totalGapY = gapY * Math.max(0, rows - 1);
  const cellW = Math.floor((usableW - totalGapX) / cols);
  const cellH = Math.floor((usableH - totalGapY) / rows);
  if (cellW <= 0 || cellH <= 0) return [];

  const out: CellRect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({
        row: r,
        col: c,
        x: offsetLeft + c * (cellW + gapX),
        y: offsetTop + r * (cellH + gapY),
        w: cellW,
        h: cellH,
      });
    }
  }
  return out;
}
