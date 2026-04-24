/**
 * LF2 Effects sheet 에서 개별 이펙트를 독립 sprite sheet 로 추출.
 * rows>1 인 2D grid 는 가로로 펼쳐서(row-major) 1D sprite sheet 로 저장.
 *
 * 입력: scripts/lf2-effects-map.json
 * 출력: public/assets/sprites/lf2/effects/<name>.png
 *
 * 사용: npx tsx scripts/lf2-effects-extract.ts [name1,name2,...]
 *   특정 이펙트만 추출하려면 이름 지정. 없으면 전체.
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const ROOT = process.cwd();
const SRC = path.join(
  process.env.HOME!,
  'Downloads',
  'little fighter 2',
  'PC _ Computer - Little Fighter 2 - Miscellaneous - Effects.png',
);
const MAP_PATH = path.join(ROOT, 'scripts/lf2-effects-map.json');
const OUT_DIR = path.join(ROOT, 'public/assets/sprites/lf2/effects');

interface EffectDef {
  x: number; y: number;
  cols: number; rows: number;
  w: number; h: number;
}

/** 검정 배경을 투명으로 변환 (threshold). */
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

async function extractEffect(name: string, def: EffectDef): Promise<void> {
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
  const effects: Record<string, EffectDef> = map.effects;
  await fs.mkdir(OUT_DIR, { recursive: true });

  const filter = process.argv[2]?.split(',');
  const names = filter ? filter.filter((n) => n in effects) : Object.keys(effects);

  for (const name of names) {
    await extractEffect(name, effects[name]);
  }
  console.log(`\n✅ ${names.length} effects 추출`);
}

main().catch((e) => { console.error(e); process.exit(1); });
