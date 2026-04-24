/**
 * LF2 sheet 특정 픽셀의 RGB 샘플링.
 * 사용: npx tsx scripts/lf2-pixel-sample.ts <effects|items> <x> <y> [count=1]
 *   count 지정 시 (x, y) 부터 x 방향 연속 count 개 샘플.
 */
import sharp from 'sharp';
import path from 'node:path';

const SHEETS: Record<string, string> = {
  effects: path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Effects.png'),
  items:   path.join(process.env.HOME!, 'Downloads', 'little fighter 2', 'PC _ Computer - Little Fighter 2 - Miscellaneous - Items.png'),
};

async function main(): Promise<void> {
  const sheet = process.argv[2];
  const x = Number(process.argv[3]);
  const y = Number(process.argv[4]);
  const count = Number(process.argv[5] ?? 1);
  const direction = (process.argv[6] ?? 'x') as 'x' | 'y';
  if (!sheet || isNaN(x) || isNaN(y)) {
    console.error('사용: npx tsx scripts/lf2-pixel-sample.ts <effects|items> <x> <y> [count] [x|y]');
    process.exit(1);
  }
  const w = direction === 'x' ? count : 1;
  const h = direction === 'y' ? count : 1;
  const { data } = await sharp(SHEETS[sheet])
    .extract({ left: x, top: y, width: w, height: h })
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < count; i++) {
    const cx = direction === 'x' ? x + i : x;
    const cy = direction === 'y' ? y + i : y;
    const p = i * 3;
    console.log(`(${cx},${cy}) RGB = ${data[p]}, ${data[p+1]}, ${data[p+2]}  hex=#${data[p].toString(16).padStart(2,'0')}${data[p+1].toString(16).padStart(2,'0')}${data[p+2].toString(16).padStart(2,'0')}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
