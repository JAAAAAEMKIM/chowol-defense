/**
 * LF2 enemy 시트에서 idle/walk/attack/attacked/death 를 추출.
 *
 * 입력 가정:
 *   - ~/Downloads/little fighter 2/PC _ Computer - Little Fighter 2 - Enemies - <Name>.png
 *   - 1600×1120 RGB, 검정 배경
 *   - 좌측 800×1120 만 사용 (좌우는 같은 캐릭터 팔레트 변종)
 *
 * 변환:
 *   - 검정(0,0,0) 배경 → 투명으로 변환 (threshold 포함)
 *
 * 매핑:
 *   - scripts/lf2-map.json (공통)
 *
 * 출력:
 *   - public/assets/sprites/lf2/<name>/idle.png
 *   - ... walk, attack, attacked, death
 *
 * 사용: npx tsx scripts/lf2-extract.ts <name>[,<name>...]
 *   예: npx tsx scripts/lf2-extract.ts bandit,hunter,jack
 */

import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';

const ROOT = process.cwd();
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

const MAP = JSON.parse(await fs.readFile(path.join(ROOT, 'scripts/lf2-map.json'), 'utf8'));
const CELL: number = MAP.frameSize;
const STATES: Record<string, { row: number; cols: number[] }> = MAP.states;

/** 검정 배경을 alpha=0 으로 변환 (부드러운 threshold). */
async function blackToTransparent(rawPath: string): Promise<Buffer> {
  const img = sharp(rawPath).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const THRESHOLD = 18; // 이보다 어두우면 배경으로 간주
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i + 1], b = out[i + 2];
    if (r < THRESHOLD && g < THRESHOLD && b < THRESHOLD) {
      out[i + 3] = 0;
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}

async function extractState(
  source: Buffer,
  row: number,
  cols: number[],
  outPath: string,
): Promise<void> {
  const width = cols.length * CELL;
  const height = CELL;
  const canvas = sharp({
    create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  });
  const composites = [] as sharp.OverlayOptions[];
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    const cell = await sharp(source)
      .extract({ left: col * CELL, top: row * CELL, width: CELL, height: CELL })
      .toBuffer();
    composites.push({ input: cell, left: i * CELL, top: 0 });
  }
  await canvas.composite(composites).png().toFile(outPath);
}

async function processCharacter(name: string, stateFilter: Set<string> | null): Promise<void> {
  const file = NAME_MAP[name];
  if (!file) throw new Error(`unknown character: ${name}`);
  const src = path.join(DOWNLOAD_DIR, file);
  const outDir = path.join(ROOT, 'public/assets/sprites/lf2', name);
  await fs.mkdir(outDir, { recursive: true });

  const meta = await sharp(src).metadata();
  const srcW = meta.width ?? 0;
  const srcH = meta.height ?? 0;
  const useW = Math.min(800, srcW);
  const useH = srcH;
  console.log(`  원본 ${srcW}×${srcH}, 좌측 ${useW}×${useH} 사용`);

  const transparent = await blackToTransparent(src);
  const leftSheet = await sharp(transparent)
    .extract({ left: 0, top: 0, width: useW, height: useH })
    .png()
    .toBuffer();

  await fs.writeFile(path.join(outDir, '_left_sheet.png'), leftSheet);

  const maxRows = Math.floor(useH / CELL);
  for (const [state, { row, cols }] of Object.entries(STATES)) {
    if (stateFilter && !stateFilter.has(state)) continue;
    if (row >= maxRows) {
      console.log(`  ${name}/${state}.png SKIP (row=${row} >= maxRows=${maxRows})`);
      continue;
    }
    const out = path.join(outDir, `${state}.png`);
    await extractState(leftSheet, row, cols, out);
    console.log(`  ${name}/${state}.png (${cols.length} frames, row=${row})`);
  }
}

async function main(): Promise<void> {
  const arg = process.argv[2];
  if (!arg) {
    console.error(`사용: npx tsx scripts/lf2-extract.ts <name>[,<name>...] [--states=idle,walk,...]`);
    console.error(`지원: ${Object.keys(NAME_MAP).join(', ')}`);
    console.error(`상태: idle,walk,attack,attacked,death (기본값: 전체)`);
    process.exit(1);
  }
  const statesArg = process.argv.find((a) => a.startsWith('--states='));
  const stateFilter = statesArg ? new Set(statesArg.slice('--states='.length).split(',')) : null;
  const names = arg.split(',');
  for (const n of names) {
    console.log(`\n▶ ${n}${stateFilter ? ` [states=${[...stateFilter].join(',')}]` : ''}`);
    await processCharacter(n.trim(), stateFilter);
  }
  console.log(`\n✅ done`);
}

main().catch((e) => { console.error(e); process.exit(1); });
