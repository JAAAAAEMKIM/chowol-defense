import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import saveSpritePlugin from './scripts/vite-plugin-save-sprite';

/**
 * Sprite Cutter 전용 Vite 설정.
 * Sprite Lab 과 별개 엔트리, 같은 public/ 공유.
 *
 * 실행: npm run dev:cutter  → http://localhost:3200/sprite-cutter.html
 */
export default defineConfig({
  base: './',
  plugins: [react(), saveSpritePlugin()],
  publicDir: 'public',
  build: {
    outDir: 'dist-sprite-cutter',
    assetsDir: 'assets',
    sourcemap: true,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        spriteCutter: resolve(__dirname, 'sprite-cutter.html'),
      },
    },
  },
  server: {
    port: 3200,
    open: '/sprite-cutter.html',
    strictPort: true,
  },
});
