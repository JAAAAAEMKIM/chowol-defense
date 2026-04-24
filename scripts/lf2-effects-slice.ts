/**
 * LF2 Effects sheet (867×6431) 를 세로로 나눠서 개별 섹션 파일로 저장.
 * 육안 분석용.
 *
 * 사용: npx tsx scripts/lf2-effects-slice.ts [sliceHeight]
 *   sliceHeight 기본 500. 각 섹션 867×sliceHeight.
 *
 * 출력: scripts/rows/effects/slice{00..NN}.png
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const SRC = path.join(
  process.env.HOME!,
  'Downloads',
  'little fighter 2',
  'PC _ Computer - Little Fighter 2 - Miscellaneous - Effects.png',
);

async function main(): Promise<void> {
  const sliceH = Number(process.argv[2] ?? 500);
  const meta = await sharp(SRC).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  console.log(`원본 ${W}×${H}, slice height=${sliceH}`);
  const outDir = path.join(process.cwd(), 'scripts/rows/effects');
  await fs.mkdir(outDir, { recursive: true });

  let i = 0;
  for (let y = 0; y < H; y += sliceH, i++) {
    const h = Math.min(sliceH, H - y);
    const out = path.join(outDir, `slice${String(i).padStart(2, '0')}.png`);
    await sharp(SRC).extract({ left: 0, top: y, width: W, height: h }).toFile(out);
    console.log(`  slice ${i}: y=${y}..${y + h} → ${out}`);
  }
  console.log(`\n✅ ${i} slices`);
}

main().catch((e) => { console.error(e); process.exit(1); });
