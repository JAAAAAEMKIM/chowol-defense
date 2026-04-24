/**
 * LF2 Items sheet 내 특정 영역 probe.
 * 사용: npx tsx scripts/lf2-items-probe.ts <x> <y> <w> <h> [name]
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
  const [x, y, w, h] = process.argv.slice(2, 6).map(Number);
  const name = process.argv[6] ?? `probe_${x}_${y}_${w}_${h}`;
  const outDir = path.join(process.cwd(), 'scripts/rows/items-probes');
  await fs.mkdir(outDir, { recursive: true });
  const out = path.join(outDir, `${name}.png`);
  await sharp(SRC).extract({ left: x, top: y, width: w, height: h }).toFile(out);
  console.log(`✅ ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
