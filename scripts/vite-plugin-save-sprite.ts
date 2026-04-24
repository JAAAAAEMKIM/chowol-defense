/**
 * Vite dev middleware: sprite cutter 에서 생성한 PNG 파일을
 * public/assets/sprites/cut/ 아래에 저장.
 *
 * POST /api/save-sprite
 *   body: { name: string, slot: string, pngDataUrl: string, meta: {...} }
 * → public/assets/sprites/cut/<name>_<slot>.png + .json 생성
 */

import type { Plugin } from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';

export default function saveSpritePlugin(): Plugin {
  return {
    name: 'lf2-save-sprite',
    configureServer(server) {
      server.middlewares.use('/api/save-sprite', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('method not allowed');
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const c of req as unknown as AsyncIterable<Buffer>) chunks.push(c);
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          const { name, slot, pngDataUrl, meta } = body;
          if (!name || !slot || !pngDataUrl) {
            res.statusCode = 400;
            res.end('missing fields');
            return;
          }
          const outDir = path.join(process.cwd(), 'public/assets/sprites/cut');
          await fs.mkdir(outDir, { recursive: true });
          const pngBuf = Buffer.from(String(pngDataUrl).split(',')[1] ?? '', 'base64');
          const pngPath = path.join(outDir, `${name}_${slot}.png`);
          const metaPath = path.join(outDir, `${name}_${slot}.json`);
          await fs.writeFile(pngPath, pngBuf);
          await fs.writeFile(metaPath, JSON.stringify(meta, null, 2));
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, pngPath, metaPath }));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        }
      });

      // cut/ 폴더의 메타 JSON 모두 반환 — Sprite Lab 이 dynamic 로드에 사용
      server.middlewares.use('/api/list-cut', async (_req, res) => {
        const cutDir = path.join(process.cwd(), 'public/assets/sprites/cut');
        try {
          const items = await fs.readdir(cutDir).catch(() => [] as string[]);
          const metas = [] as unknown[];
          for (const name of items) {
            if (!name.endsWith('.json')) continue;
            try {
              const txt = await fs.readFile(path.join(cutDir, name), 'utf8');
              metas.push(JSON.parse(txt));
            } catch { /* skip malformed */ }
          }
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(metas));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        }
      });

      // 사용자가 로컬 PNG 업로드 시 참고용: public/assets 트리 반환
      server.middlewares.use('/api/list-assets', async (_req, res) => {
        const root = path.join(process.cwd(), 'public/assets');
        const walk = async (dir: string, prefix = ''): Promise<string[]> => {
          const items = await fs.readdir(dir, { withFileTypes: true });
          const out: string[] = [];
          for (const it of items) {
            const rel = prefix ? `${prefix}/${it.name}` : it.name;
            if (it.isDirectory()) out.push(...await walk(path.join(dir, it.name), rel));
            else if (it.name.endsWith('.png')) out.push(`assets/${rel}`);
          }
          return out;
        };
        try {
          const list = await walk(root);
          // Gigapack 개별 frame 제외 + 의미 있는 sheet 만
          const filtered = list.filter((p) => !/\/frame\d+\.png$/i.test(p))
            .filter((p) => /\/(sprites|units|projectiles|buildings|ui\/|effects)\//i.test(p) || /\/cut\//i.test(p))
            .sort();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(filtered));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        }
      });
    },
  };
}
