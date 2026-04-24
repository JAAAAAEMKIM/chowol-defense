/**
 * LF2 Effects sheet 내 특정 영역을 잘라 확인 이미지로 저장.
 * 수동 측정 루프용 도구.
 *
 * 사용: npx tsx scripts/lf2-effect-probe.ts <x> <y> <w> <h> [name]
 *   예:  npx tsx scripts/lf2-effect-probe.ts 0 190 340 250 davis_ball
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
  const [x, y, w, h] = process.argv.slice(2, 6).map(Number);
  const name = process.argv[6] ?? `probe_${x}_${y}_${w}_${h}`;
  if ([x, y, w, h].some((n) => isNaN(n))) {
    console.error('사용: npx tsx scripts/lf2-effect-probe.ts <x> <y> <w> <h> [name]');
    process.exit(1);
  }
  const outDir = path.join(process.cwd(), 'scripts/rows/effects-probes');
  await fs.mkdir(outDir, { recursive: true });
  const out = path.join(outDir, `${name}.png`);
  await sharp(SRC).extract({ left: x, top: y, width: w, height: h }).toFile(out);
  console.log(`✅ ${out} (${w}×${h} @ ${x},${y})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
