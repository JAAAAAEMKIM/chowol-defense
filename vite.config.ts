import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    // task-008 P5-a: Phaser 를 vendor chunk 로 분리해 초기 번들 크기 감소.
    //   초기 chunk 목표는 ~1.0MB 이하 (gzip ~300KB). Phaser 자체가 ~1MB 대역이라 분리가 지배적 효과.
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-phaser': ['phaser'],
        },
      },
    },
    // 너무 공격적인 splitting 경고 완화 (500kB 기본 threshold → 1MB).
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 3000,
    open: true,
  },
});
