/**
 * LF2 Items sheet 에서 아이템별 sprite sheet 추출.
 * effects-extract 와 같은 구조, 다른 source/map 사용.
 *
 * 사용: npx tsx scripts/lf2-items-extract.ts [name1,name2,...]
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const ROOT = process.cwd();
const SRC = path.join(
  process.env.HOME!,
  'Downloads',
  'little fighter 2',
  'PC _ Computer - Little Fighter 2 - Miscellaneous - Items.png',
);
const MAP_PATH = path.join(ROOT, 'scripts/lf2-items-map.json');
const OUT_DIR = path.join(ROOT, 'public/assets/sprites/lf2/items');

interface ItemDef {
  x: number; y: number;
  cols: number; rows: number;
  w: number; h: number;
}

async function blackToTransparent(buffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const THRESHOLD = 18;
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i + 1], b = out[i + 2];
    if (r < THRESHOLD && g < THRESHOLD && b < THRESHOLD) out[i + 3] = 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}

async function extractItem(name: string, def: ItemDef): Promise<void> {
  const framesCount = def.cols * def.rows;
  const sheetW = framesCount * def.w;
  const sheetH = def.h;
  const composites: sharp.OverlayOptions[] = [];

  let idx = 0;
  for (let r = 0; r < def.rows; r++) {
    for (let c = 0; c < def.cols; c++) {
      const left = def.x + c * def.w;
      const top = def.y + r * def.h;
      const cellRaw = await sharp(SRC).extract({ left, top, width: def.w, height: def.h }).toBuffer();
      const cellTransparent = await blackToTransparent(cellRaw);
      composites.push({ input: cellTransparent, left: idx * def.w, top: 0 });
      idx++;
    }
  }

  const canvas = sharp({
    create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  });
  const outPath = path.join(OUT_DIR, `${name}.png`);
  await canvas.composite(composites).png().toFile(outPath);
  console.log(`  ${name}.png (${framesCount} frames, ${sheetW}×${sheetH})`);
}

async function main(): Promise<void> {
  const map = JSON.parse(await fs.readFile(MAP_PATH, 'utf8'));
  const items: Record<string, ItemDef> = map.items;
  await fs.mkdir(OUT_DIR, { recursive: true });

  const filter = process.argv[2]?.split(',');
  const names = filter ? filter.filter((n) => n in items) : Object.keys(items);
  for (const name of names) {
    await extractItem(name, items[name]);
  }
  console.log(`\n✅ ${names.length} items 추출`);
}

main().catch((e) => { console.error(e); process.exit(1); });
