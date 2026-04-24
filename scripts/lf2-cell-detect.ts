/**
 * 지정된 region 내에서 **cell 경계 자동 감지**.
 *
 * 방식:
 *   1. 주어진 region 의 모든 pixel 을 "background(teal)" / "foreground(cell interior 검정 또는 sprite)" 로 분류
 *   2. 세로 projection: 각 x 에서 foreground pixel 개수. 연속 0 인 x 구간 = col gap.
 *   3. 가로 projection: 각 y 에서 foreground pixel 개수. 연속 0 인 y 구간 = row gap.
 *   4. minGap 이상 연속 0 구간으로 나누면 cell column/row 경계.
 *   5. 각 (col, row) intersection = cell bbox.
 *
 * 사용:
 *   npx tsx scripts/lf2-cell-detect.ts <effects|items> <x> <y> <w> <h> [minGap=3]
 *
 * 출력: 감지된 cell boundaries 리스트 (col ranges, row ranges)
 */

import sharp from 'sharp';
import path from 'node:path';

const SHEETS: Record<string, string> = {
  effects: path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Effects.png'),
  items:   path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Items.png'),
};

const TEAL: [number, number, number] = [107, 175, 171];

function isTeal(r: number, g: number, b: number): boolean {
  const dr = r - TEAL[0], dg = g - TEAL[1], db = b - TEAL[2];
  return dr * dr + dg * dg + db * db < 900;
}

function isBlack(r: number, g: number, b: number): boolean {
  return r < 16 && g < 16 && b < 16;
}

/** 실제 sprite content 만 foreground 로 인정 (teal 과 검정 cell 배경 제외). */
function isSpriteContent(r: number, g: number, b: number): boolean {
  return !isTeal(r, g, b) && !isBlack(r, g, b);
}

function findSegments(arr: Int32Array, minLen: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let start = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > 0 && start === -1) start = i;
    else if (arr[i] === 0 && start !== -1) {
      if (i - start >= minLen) out.push([start, i - 1]);
      start = -1;
    }
  }
  if (start !== -1 && arr.length - start >= minLen) out.push([start, arr.length - 1]);
  return out;
}

async function main(): Promise<void> {
  const sheet = process.argv[2];
  const [x, y, w, h] = process.argv.slice(3, 7).map(Number);
  const minGap = Number(process.argv[7] ?? 3);
  if (!sheet || isNaN(x) || isNaN(y) || isNaN(w) || isNaN(h)) {
    console.error('사용: npx tsx scripts/lf2-cell-detect.ts <effects|items> <x> <y> <w> <h> [minGap]');
    process.exit(1);
  }

  const { data, info } = await sharp(SHEETS[sheet])
    .extract({ left: x, top: y, width: w, height: h })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const ch = info.channels;

  // foreground mask (non-teal)
  const fg = new Uint8Array(W * H);
  const colSum = new Int32Array(W);
  const rowSum = new Int32Array(H);
  for (let yy = 0; yy < H; yy++) {
    for (let xx = 0; xx < W; xx++) {
      const p = (yy * W + xx) * ch;
      if (isSpriteContent(data[p], data[p + 1], data[p + 2])) {
        fg[yy * W + xx] = 1;
        colSum[xx]++;
        rowSum[yy]++;
      }
    }
  }

  // col segments (cell columns = 연속 foreground 존재 x)
  const colSegs = findSegments(colSum, 2);
  const rowSegs = findSegments(rowSum, 2);

  console.log(`region (${x},${y}) ${W}×${H}, minGap=${minGap}`);
  console.log(`\n[col segments (cell columns)] ${colSegs.length}개`);
  for (let i = 0; i < colSegs.length; i++) {
    const [s, e] = colSegs[i];
    const nextGap = i < colSegs.length - 1 ? colSegs[i + 1][0] - e - 1 : 0;
    console.log(`  col ${i}: x=${s}..${e} (width=${e - s + 1})  gap→next=${nextGap}px`);
  }

  console.log(`\n[row segments (cell rows)] ${rowSegs.length}개`);
  for (let i = 0; i < rowSegs.length; i++) {
    const [s, e] = rowSegs[i];
    const nextGap = i < rowSegs.length - 1 ? rowSegs[i + 1][0] - e - 1 : 0;
    console.log(`  row ${i}: y=${s}..${e} abs-y=${s + y}..${e + y} (height=${e - s + 1})  gap→next=${nextGap}px`);
  }

  // minGap 으로 재그룹
  const mergeBySmallGap = (segs: Array<[number, number]>): Array<[number, number]> => {
    if (segs.length === 0) return [];
    const out: Array<[number, number]> = [segs[0].slice() as [number, number]];
    for (let i = 1; i < segs.length; i++) {
      const last = out[out.length - 1];
      if (segs[i][0] - last[1] - 1 < minGap) last[1] = segs[i][1];
      else out.push(segs[i].slice() as [number, number]);
    }
    return out;
  };

  const colMerged = mergeBySmallGap(colSegs);
  const rowMerged = mergeBySmallGap(rowSegs);
  console.log(`\n[after minGap=${minGap} merge]`);
  console.log(`  cols: ${colMerged.length}`);
  colMerged.forEach(([s, e], i) => console.log(`    col ${i}: x=${s}..${e} (w=${e - s + 1})`));
  console.log(`  rows: ${rowMerged.length}`);
  rowMerged.forEach(([s, e], i) => console.log(`    row ${i}: y=${s}..${e} abs-y=${s + y}..${e + y} (h=${e - s + 1})`));
}

main().catch((e) => { console.error(e); process.exit(1); });
