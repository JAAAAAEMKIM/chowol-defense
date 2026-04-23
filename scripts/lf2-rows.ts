/**
 * LF2 원본 sheet 의 좌측 800×1120 영역을 14개 row 이미지로 분할.
 * 각 row = 800×80 (10 cells × 1 row).
 *
 * 사용: npx tsx scripts/lf2-rows.ts <character>
 *   character: bandit | hunter | jack | jan | justin | knight | mark
 *
 * 출력: scripts/rows/<character>/row{00..13}.png
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const DOWNLOAD_DIR = path.join(process.env.HOME!, 'Downloads', 'little fighter 2');
const NAME_MAP: Record<string, string> = {
  bandit: 'PC _ Computer - Little Fighter 2 - Enemies - Bandit.png',
  hunter: 'PC _ Computer - Little Fighter 2 - Enemies - Hunter.png',
  jack: 'PC _ Computer - Little Fighter 2 - Enemies - Jack.png',
  jan: 'PC _ Computer - Little Fighter 2 - Enemies - Jan.png',
  justin: 'PC _ Computer - Little Fighter 2 - Enemies - Justin.png',
  knight: 'PC _ Computer - Little Fighter 2 - Enemies - Knight.png',
  mark: 'PC _ Computer - Little Fighter 2 - Enemies - Mark.png',
};

const CELL = 80;
const USE_WIDTH = 800;
const USE_HEIGHT = 1120;
const ROWS = USE_HEIGHT / CELL; // 14

async function main(): Promise<void> {
  const name = process.argv[2];
  if (!name || !NAME_MAP[name]) {
    console.error(`사용: npx tsx scripts/lf2-rows.ts <${Object.keys(NAME_MAP).join('|')}>`);
    process.exit(1);
  }
  const src = path.join(DOWNLOAD_DIR, NAME_MAP[name]);
  const outDir = path.join(process.cwd(), 'scripts/rows', name);
  await fs.mkdir(outDir, { recursive: true });

  const meta = await sharp(src).metadata();
  console.log(`원본: ${meta.width}×${meta.height}`);
  if ((meta.width ?? 0) < USE_WIDTH || (meta.height ?? 0) < USE_HEIGHT) {
    throw new Error('sheet 크기 기대치 미달');
  }

  for (let r = 0; r < ROWS; r++) {
    const out = path.join(outDir, `row${String(r).padStart(2, '0')}.png`);
    await sharp(src)
      .extract({ left: 0, top: r * CELL, width: USE_WIDTH, height: CELL })
      .toFile(out);
    console.log(`row ${r} → ${out}`);
  }
  console.log(`\n✅ ${ROWS}개 row 저장`);
}

main().catch((e) => { console.error(e); process.exit(1); });
