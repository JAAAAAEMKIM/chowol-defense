import Phaser from 'phaser';
import { PreviewScene } from './scene/PreviewScene';
import { App } from './ui/App';
import { registerDynamic } from './registry';
import type { SpriteEntry } from './registry/types';

/** Cutter 메타 JSON → SpriteEntry 형식 검증 (minimal). */
function extractEntry(meta: unknown): SpriteEntry | null {
  if (typeof meta !== 'object' || meta === null) return null;
  const r = (meta as { registryEntry?: unknown }).registryEntry;
  if (typeof r !== 'object' || r === null) return null;
  const e = r as Record<string, unknown>;
  if (typeof e.id !== 'string' || typeof e.displayName !== 'string') return null;
  if (e.kind !== 'unit' && e.kind !== 'projectile') return null;
  return r as SpriteEntry;
}

async function loadCutFolder(): Promise<void> {
  try {
    const res = await fetch('/api/list-cut');
    if (!res.ok) return;
    const metas = (await res.json()) as unknown[];
    const entries: SpriteEntry[] = [];
    for (const m of metas) {
      const e = extractEntry(m);
      if (e) entries.push(e);
    }
    if (entries.length > 0) {
      registerDynamic(entries);
      console.log(`[SpriteLab] loaded ${entries.length} cutter entries from /assets/sprites/cut/`);
    }
  } catch (e) {
    console.warn('[SpriteLab] cut/ load skipped:', e);
  }
}

/**
 * Sprite Lab — 독립 개발자 도구.
 *
 * 본 게임(`src/main.ts`)과는 완전히 분리된 엔트리.
 * 여기서 본 게임 내부 코드(`src/domain`, `src/presentation`, `src/scenes` 등)를
 * import 해서는 안 된다. 의존 방향은 단방향: main game → sprite-lab (반대 금지).
 */

const container = document.getElementById('sl-canvas')!;

const scene = new PreviewScene();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  width: container.clientWidth || 800,
  height: container.clientHeight || 500,
  backgroundColor: '#0f1115',
  pixelArt: true,
  scene: [scene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%',
  },
  // 프리뷰 전용이라 scene에 인터랙션 필요 없음.
  // windowEvents/input 을 꺼야 Phaser 가 document pointer 이벤트를 가로채지 않아
  // DOM 컨트롤(버튼/체크박스/슬라이더) 클릭 누락 문제가 사라진다.
  input: {
    mouse: false,
    touch: false,
    keyboard: false,
    gamepad: false,
    windowEvents: false,
  },
  fps: { target: 60, smoothStep: true },
});

// Phaser canvas 자체도 DOM 이벤트 패스스루 시키기.
game.events.once('ready', () => {
  const canvas = game.canvas;
  if (canvas) canvas.style.pointerEvents = 'none';
});

// scene.create() 완료 후 cut/ 자동 로드 → App 연결.
scene.onReady(() => {
  void loadCutFolder().finally(() => {
    const app = new App(scene);
    app.init();
  });
});

// HMR / 디버깅 편의: 전역에 노출.
(window as unknown as { spriteLabGame?: Phaser.Game }).spriteLabGame = game;
