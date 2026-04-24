import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import saveSpritePlugin from './scripts/vite-plugin-save-sprite';

/**
 * Sprite Lab 전용 Vite 설정.
 * 메인 게임(`vite.config.ts`)과 완전히 분리된 서버/빌드.
 *
 * 실행: `npm run dev:lab`   → http://localhost:3100/sprite-lab.html
 * 빌드: `npm run build:lab` → dist-sprite-lab/
 *
 * public/ 디렉토리는 메인 프로젝트 공유 (asset 재사용 목적).
 */
export default defineConfig({
  base: './',
  plugins: [saveSpritePlugin()],
  publicDir: 'public',
  build: {
    outDir: 'dist-sprite-lab',
    assetsDir: 'assets',
    sourcemap: true,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        spriteLab: resolve(__dirname, 'sprite-lab.html'),
      },
    },
  },
  server: {
    port: 3100,
    open: '/sprite-lab.html',
    strictPort: true,
  },
});
