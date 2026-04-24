/**
 * LF2 Items sheet (710×2275) 를 세로 slice 로 나눠서 저장.
 * 육안 분석용.
 *
 * 사용: npx tsx scripts/lf2-items-slice.ts [sliceHeight]
 * 출력: scripts/rows/items/slice{NN}.png
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const SRC = path.join(
  process.env.HOME!,
  'Downloads',
  'little fighter 2',
  'PC _ Computer - Little Fighter 2 - Miscellaneous - Items.png',
);

async function main(): Promise<void> {
  const sliceH = Number(process.argv[2] ?? 400);
  const meta = await sharp(SRC).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  const outDir = path.join(process.cwd(), 'scripts/rows/items');
  await fs.mkdir(outDir, { recursive: true });

  let i = 0;
  for (let y = 0; y < H; y += sliceH, i++) {
    const h = Math.min(sliceH, H - y);
    const out = path.join(outDir, `slice${String(i).padStart(2, '0')}.png`);
    await sharp(SRC).extract({ left: 0, top: y, width: W, height: h }).toFile(out);
    console.log(`  slice ${i}: y=${y}..${y + h}`);
  }
  console.log(`\n✅ ${i} slices (items ${W}×${H})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
