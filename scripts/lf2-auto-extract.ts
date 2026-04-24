/**
 * LF2 Spriters Resource sheet 에서 이펙트를 **정밀 자동 추출**.
 *
 * 폐하 지시:
 *   - 기계적 ÷cols 금지
 *   - 이펙트 범위(region) + row 구간은 manual 지정 (auto-map.json)
 *   - row 내에서 col 분할 + 각 cell 의 tight sprite bbox 는 pixel 기반 auto detect
 *   - border/gap/margin 은 bbox 로 자연스럽게 제거
 *
 * 사용:
 *   npx tsx scripts/lf2-auto-extract.ts <sheet> <name> [slot]
 *     sheet: effects | items
 *     name: auto-map.json 키
 *     slot: 특정 row 의 slot 이름(flight/impact/dissipate 등). 미지정 시 전체.
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const ROOT = process.cwd();

const SHEETS: Record<string, string> = {
  effects: path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Effects.png'),
  items:   path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Items.png'),
};

interface RowSpec {
  slot: string;          // 'flight' | 'impact' | 'dissipate' | ...
  y: number;             // sheet 좌표 (absolute)
  h: number;             // row content 높이
  /** cell 너비. 지정 시 region.w / cellW 개의 균일 cell 분할 사용 (권장). */
  cellW?: number;
  /** 몇 개 cell 만 쓸지. 미지정 시 floor(region.w / cellW). */
  cellCount?: number;
  /** cellW 없을 때의 auto 검증 개수. */
  expectCols?: number;
  /** 완전 수동: region 내 상대 x 경계 배열. */
  colSplits?: number[];
  /** 시작 cell 오프셋(x). cellW 기반 분할 시 좌측 여백. */
  cellX0?: number;
}

interface EffectRegion {
  x: number; y: number; w: number; h: number;
  /** row 별 수동 지정. 각 row 는 어떤 slot 인지 명시. */
  rows: RowSpec[];
  bgTealRgb?: [number, number, number];
  /** cell boundary 색들 (RGB). isBackground 로 취급되어 sprite bbox 에서 제외됨. */
  borderColors?: Array<[number, number, number]>;
}

interface AutoMap {
  effects: Record<string, EffectRegion>;
}

const DEFAULT_TEAL: [number, number, number] = [0x69, 0xa4, 0xa6];

function isBackground(
  r: number, g: number, b: number,
  teal: [number, number, number],
  borders: Array<[number, number, number]> = [],
): boolean {
  const dr = r - teal[0], dg = g - teal[1], db = b - teal[2];
  if (dr * dr + dg * dg + db * db < 900) return true;
  if (r < 16 && g < 16 && b < 16) return true;
  // 추가 border colors (예: cell grid line)
  for (const bc of borders) {
    const x = r - bc[0], y = g - bc[1], z = b - bc[2];
    if (x * x + y * y + z * z < 400) return true; // 20^2 = 400 tight match
  }
  return false;
}

/**
 * 1D 에서 연속 >0 segment 찾기.
 * - minLen: 이 길이 미만 segment 는 노이즈로 버림.
 * - minGap: segment 사이 0 구간이 이 값 미만이면 같은 segment 로 병합
 *           (sprite 내부 작은 끊김 대응).
 */
function findSegments(arr: Int32Array, minLen: number, minGap: number = 1): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  let start = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > 0 && start === -1) start = i;
    else if (arr[i] === 0 && start !== -1) {
      raw.push([start, i - 1]);
      start = -1;
    }
  }
  if (start !== -1) raw.push([start, arr.length - 1]);
  // 인접 segment 병합 (gap < minGap)
  const merged: Array<[number, number]> = [];
  for (const seg of raw) {
    if (merged.length === 0) { merged.push([seg[0], seg[1]]); continue; }
    const last = merged[merged.length - 1];
    if (seg[0] - last[1] - 1 < minGap) last[1] = seg[1];
    else merged.push([seg[0], seg[1]]);
  }
  return merged.filter(([s, e]) => e - s + 1 >= minLen);
}

interface CellSprite {
  spriteW: number;
  spriteH: number;
  pngBuf: Buffer;
  /** sprite 의 cell 내 상대 위치 (cell 좌상단 기준). */
  localX: number;
  localY: number;
  /** 이 cell 이 차지하는 영역 크기 (row.h, 또는 cellW). 원본 cell 크기 유지. */
  cellW: number;
  cellH: number;
  bboxLog: string;
}

/**
 * 한 row 에서 cells 의 sprite 만 독립 PNG buffer 로 반환.
 * 최종 sheet composite 은 별도 함수가 맡는다 (여러 row merge 지원).
 */
async function collectCellsFromRow(
  srcPath: string,
  region: EffectRegion,
  row: RowSpec,
  name: string,
): Promise<CellSprite[]> {
  const teal = region.bgTealRgb ?? DEFAULT_TEAL;
  const { data, info } = await sharp(srcPath)
    .extract({ left: region.x, top: row.y, width: region.w, height: row.h })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const ch = info.channels;

  const hasContent = new Uint8Array(W * H);
  const colSum = new Int32Array(W);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * ch;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      if (!isBackground(r, g, b, teal, region.borderColors)) {
        hasContent[y * W + x] = 1;
        colSum[x]++;
      }
    }
  }

  let colSegs: Array<[number, number]>;
  if (row.cellW) {
    const x0 = row.cellX0 ?? 0;
    const count = row.cellCount ?? Math.floor((W - x0) / row.cellW);
    colSegs = [];
    for (let i = 0; i < count; i++) {
      const s = x0 + i * row.cellW;
      const e = s + row.cellW - 1;
      if (e >= W) break;
      colSegs.push([s, e]);
    }
  } else if (row.colSplits && row.colSplits.length > 0) {
    const splits = [0, ...row.colSplits, W];
    colSegs = [];
    for (let i = 0; i < splits.length - 1; i++) colSegs.push([splits[i], splits[i + 1] - 1]);
  } else {
    colSegs = findSegments(colSum, 3, 8);
  }

  if (row.expectCols !== undefined && colSegs.length !== row.expectCols) {
    console.warn(`  ⚠️  ${name}:${row.slot} expectCols=${row.expectCols} 인데 auto=${colSegs.length} 감지`);
  }

  if (colSegs.length === 0) {
    console.warn(`  ⚠️  ${name}:${row.slot} → cell 감지 실패`);
    return [];
  }

  const bboxes = colSegs.map(([cStart, cEnd]) => {
    let minY = H, maxY = -1, minX = cEnd, maxX = cStart;
    for (let y = 0; y < H; y++) {
      for (let x = cStart; x <= cEnd; x++) {
        if (hasContent[y * W + x]) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    if (maxY < minY || maxX < minX) return null;
    return { minX, maxX, minY, maxY };
  }).filter((b): b is { minX: number; maxX: number; minY: number; maxY: number } => b !== null);

  const cells: CellSprite[] = [];
  for (let ci = 0; ci < bboxes.length; ci++) {
    const b = bboxes[ci];
    const [cStart, cEnd] = colSegs[ci];
    const cellSpan = cEnd - cStart + 1;
    const spriteW = b.maxX - b.minX + 1;
    const spriteH = b.maxY - b.minY + 1;

    const buf = Buffer.alloc(spriteW * spriteH * 4);
    for (let y = 0; y < spriteH; y++) {
      for (let x = 0; x < spriteW; x++) {
        const srcP = ((b.minY + y) * W + (b.minX + x)) * ch;
        const dstP = (y * spriteW + x) * 4;
        const r = data[srcP], g = data[srcP + 1], bb = data[srcP + 2];
        if (isBackground(r, g, bb, teal, region.borderColors)) {
          buf[dstP] = 0; buf[dstP + 1] = 0; buf[dstP + 2] = 0; buf[dstP + 3] = 0;
        } else {
          buf[dstP] = r; buf[dstP + 1] = g; buf[dstP + 2] = bb; buf[dstP + 3] = 255;
        }
      }
    }
    const pngBuf = await sharp(buf, { raw: { width: spriteW, height: spriteH, channels: 4 } })
      .png()
      .toBuffer();
    cells.push({
      spriteW, spriteH, pngBuf,
      localX: b.minX - cStart,   // cell 내 상대 좌표 (cell 좌상단 기준)
      localY: b.minY,            // row 시작부터 top (row 내 상대)
      cellW: cellSpan,
      cellH: H,
      bboxLog: `x${b.minX}-${b.maxX},y${b.minY}-${b.maxY}`,
    });
  }
  return cells;
}

async function writeSlotSheet(
  outDir: string, name: string, slot: string, cells: CellSprite[],
): Promise<void> {
  if (cells.length === 0) return;
  // canvas 크기 = 모든 cell 의 최대 cellW/cellH 로 통일
  // sprite 는 각 cell 내 original 위치 (localX, localY) 에 배치
  const canvasW = Math.max(...cells.map((c) => c.cellW));
  const canvasH = Math.max(...cells.map((c) => c.cellH));
  const sheetW = canvasW * cells.length;

  const composites: sharp.OverlayOptions[] = cells.map((c, i) => ({
    input: c.pngBuf,
    left: i * canvasW + c.localX + Math.floor((canvasW - c.cellW) / 2),
    top: c.localY + Math.floor((canvasH - c.cellH) / 2),
  }));

  const canvas = sharp({
    create: { width: sheetW, height: canvasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  });
  const outPath = path.join(outDir, `${name}_${slot}.png`);
  await canvas.composite(composites).png().toFile(outPath);
  console.log(`  ✅ ${slot}: ${cells.length} frames, sheet ${sheetW}×${canvasH}, cell ${canvasW}×${canvasH}`);
  console.log(`     cells: ${cells.map((c) => `[${c.bboxLog}]`).join(' ')}`);
}

async function main(): Promise<void> {
  const sheet = process.argv[2];
  const name = process.argv[3];
  const slotFilter = process.argv[4];
  if (!sheet || !name || !(sheet in SHEETS)) {
    console.error('사용: npx tsx scripts/lf2-auto-extract.ts <effects|items> <name> [slot]');
    process.exit(1);
  }
  const map: AutoMap = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/lf2-auto-map.json'), 'utf8'));
  const region = map.effects[name];
  if (!region) {
    console.error(`unknown: ${name}`);
    process.exit(1);
  }
  const outDir = path.join(ROOT, 'public/assets/sprites/lf2', sheet === 'effects' ? 'effects' : 'items');
  await fs.mkdir(outDir, { recursive: true });

  console.log(`[${name}] region (${region.x},${region.y}) ${region.w}×${region.h}`);

  // slot 별 group → 같은 slot 의 row 들 cells 이어붙여 하나의 sheet
  const bySlot = new Map<string, RowSpec[]>();
  for (const row of region.rows) {
    if (slotFilter && row.slot !== slotFilter) continue;
    const arr = bySlot.get(row.slot) ?? [];
    arr.push(row);
    bySlot.set(row.slot, arr);
  }

  for (const [slot, rows] of bySlot) {
    const all: CellSprite[] = [];
    for (const row of rows) {
      const cells = await collectCellsFromRow(SHEETS[sheet], region, row, name);
      all.push(...cells);
    }
    await writeSlotSheet(outDir, name, slot, all);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
