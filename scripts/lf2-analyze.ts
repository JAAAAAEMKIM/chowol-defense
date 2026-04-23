/**
 * Bandit _sheet + 잘린 파일들을 픽셀 매칭해서, LF2 reference sheet 상의
 * idle/walk/attack/attacked/death 프레임 (col, row) 좌표를 역산한다.
 *
 * 사용법: npx tsx scripts/lf2-analyze.ts
 * 출력: scripts/lf2-bandit-map.json
 *
 * 매칭 방식:
 *   - 잘린 파일의 각 프레임(80×80)에서 alpha>0 픽셀만 추출
 *   - 원본 시트의 모든 80×80 cell 과 픽셀 diff 비교
 *   - 가장 diff 가 작은 cell 이 그 프레임의 원본 위치
 *
 * 배경 처리:
 *   - 원본(Downloads): RGB 검정 배경
 *   - 잘린 파일: RGBA 투명 배경
 *   - 잘린 파일의 alpha=0 픽셀은 비교에서 제외 → 캐릭터 픽셀만 매칭
 *
 * "왼쪽 절반만 사용" 규칙:
 *   - 원본 Bandit.png 는 1600×1120 (좌 팔레트 + 우 팔레트 나란히)
 *   - 이 스크립트는 좌측 800×1120 영역만 스캔한다.
 */

import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
/**
 * 기준 시트: 이미 배경 투명 처리된 _sheet.png (800×1120 RGBA).
 * 원본 Downloads 의 1600×1120 RGB 는 검정 배경과 cut 픽셀이 혼동되어 매칭이 어려움.
 * _sheet.png 매핑이 확립되면, 같은 (col, row) 를 원본 Bandit 의 좌측 800 영역에도
 * 적용할 수 있는지 별도 확인한다.
 */
const ORIGINAL_BANDIT = path.join(
  process.env.HOME!,
  'Downloads',
  'little fighter 2',
  'PC _ Computer - Little Fighter 2 - Enemies - Bandit.png',
);
const SHEET_BANDIT = path.join(process.cwd(), 'public/assets/sprites/lf2/bandit/_sheet.png');
const CUT_DIR = path.join(ROOT, 'public/assets/sprites/lf2/bandit');
const CUT_FILES: Record<string, string> = {
  idle: path.join(CUT_DIR, 'idle.png'),
  walk: path.join(CUT_DIR, 'walk.png'),
  attack: path.join(CUT_DIR, 'attack.png'),
  attacked: path.join(CUT_DIR, 'attacked.png'),
  death: path.join(CUT_DIR, 'death.png'),
};
const OUTPUT_MAP = path.join(ROOT, 'scripts/lf2-bandit-map.json');

const CELL = 80;
const SHEET_USE_WIDTH = 800;   // 왼쪽 절반만 사용
const SHEET_HEIGHT = 1120;
const COLS = SHEET_USE_WIDTH / CELL;   // 10
const ROWS = SHEET_HEIGHT / CELL;      // 14

interface FrameLoc { col: number; row: number; score: number; }
interface StateMap { frames: FrameLoc[]; }

async function loadRgba(filePath: string): Promise<{ w: number; h: number; data: Buffer }> {
  const { data, info } = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data };
}

/** 특정 80×80 영역을 잘라 RGBA 버퍼로 반환. */
function extractCell(
  src: { w: number; data: Buffer },
  x: number,
  y: number,
): Buffer {
  const out = Buffer.alloc(CELL * CELL * 4);
  const stride = src.w * 4;
  for (let row = 0; row < CELL; row++) {
    const srcOff = (y + row) * stride + x * 4;
    const dstOff = row * CELL * 4;
    src.data.copy(out, dstOff, srcOff, srcOff + CELL * 4);
  }
  return out;
}

/**
 * 두 80×80 RGBA 버퍼 비교 — 동일 포맷(RGBA 투명 배경) 가정.
 * - cut 과 sheet 양쪽의 alpha 도 비교에 포함 (shape mismatch 포착).
 * - cut 의 non-transparent 픽셀 수가 너무 적으면 penalty.
 */
function scoreMatch(cut: Buffer, sheet: Buffer): number {
  let diff = 0;
  let cutMatched = 0;
  for (let i = 0; i < cut.length; i += 4) {
    const ca = cut[i + 3];
    const sa = sheet[i + 3];
    if (ca > 0) cutMatched++;
    // alpha 비교 포함 (실루엣 불일치 포착)
    diff += Math.abs(ca - sa);
    // 둘 다 투명이면 RGB 비교 skip (둘 다 0일 수도 있지만 노이즈 방지)
    if (ca > 0 || sa > 0) {
      diff += Math.abs(cut[i] - sheet[i]);
      diff += Math.abs(cut[i + 1] - sheet[i + 1]);
      diff += Math.abs(cut[i + 2] - sheet[i + 2]);
    }
  }
  if (cutMatched < 50) return Infinity;
  return diff / (CELL * CELL);
}

async function main(): Promise<void> {
  const sheet = await loadRgba(SHEET_BANDIT);
  console.log(`Sheet: ${sheet.w}×${sheet.h} (using _sheet.png)`);
  console.log(`(reference original: ${ORIGINAL_BANDIT})`);
  if (sheet.w < SHEET_USE_WIDTH || sheet.h < SHEET_HEIGHT) {
    throw new Error(`unexpected sheet size`);
  }

  const result: Record<string, StateMap> = {};

  for (const [state, filePath] of Object.entries(CUT_FILES)) {
    const cut = await loadRgba(filePath);
    const frameCount = cut.w / CELL;
    const locs: FrameLoc[] = [];

    for (let f = 0; f < frameCount; f++) {
      const cutBuf = extractCell(cut, f * CELL, 0);
      let best: FrameLoc = { col: -1, row: -1, score: Infinity };
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const sheetCell = extractCell(sheet, c * CELL, r * CELL);
          const s = scoreMatch(cutBuf, sheetCell);
          if (s < best.score) best = { col: c, row: r, score: s };
          if (s === 0) break;
        }
        if (best.score === 0) break;
      }
      locs.push(best);
      console.log(`  ${state}[${f}] → (col=${best.col}, row=${best.row}) score=${best.score.toFixed(1)}`);
    }
    result[state] = { frames: locs };
  }

  await fs.writeFile(OUTPUT_MAP, JSON.stringify(result, null, 2));
  console.log(`\n✅ map 저장: ${OUTPUT_MAP}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
