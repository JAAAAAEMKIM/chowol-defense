import type { ProjectileEntry } from './types';

/**
 * 투사체 스프라이트 등록 테이블.
 *
 * - flight: 비행 중 재생 (일반적으로 loop=true)
 * - impact: 피격 시 재생 (일반적으로 loop=false, one-shot)
 *
 * 정적 이미지(1프레임)도 endFrame=0 으로 등록 가능.
 */
export const PROJECTILES: readonly ProjectileEntry[] = [
  {
    kind: 'projectile',
    id: 'arrow_blue',
    displayName: 'Arrow (Blue)',
    group: '화살',
    scale: 1.5,
    origin: { x: 0.5, y: 0.5 },
    note: '64×64 단일 이미지. 정적 프레임.',
    flight: {
      sheetPath: 'assets/projectiles/arrow_blue.png',
      frameWidth: 64, frameHeight: 64,
      endFrame: 0, fps: 1, loop: true,
    },
  },

  {
    kind: 'projectile',
    id: 'arrow_red',
    displayName: 'Arrow (Red)',
    group: '화살',
    scale: 1.5,
    origin: { x: 0.5, y: 0.5 },
    note: '적 궁수용.',
    flight: {
      sheetPath: 'assets/projectiles/arrow_red.png',
      frameWidth: 64, frameHeight: 64,
      endFrame: 0, fps: 1, loop: true,
    },
  },

  {
    kind: 'projectile',
    id: 'arrow_purple',
    displayName: 'Arrow (Purple)',
    group: '화살',
    scale: 1.5,
    origin: { x: 0.5, y: 0.5 },
    note: 'Split / 보라 계열.',
    flight: {
      sheetPath: 'assets/projectiles/arrow_purple.png',
      frameWidth: 64, frameHeight: 64,
      endFrame: 0, fps: 1, loop: true,
    },
  },

  {
    kind: 'projectile',
    id: 'freeze_ball',
    displayName: 'Freeze Ball (LF2)',
    group: '마법',
    scale: 1.0,
    origin: { x: 0.5, y: 0.5 },
    note: '브라이드 원거리 투사체. flight 83×39 6프레임 @14fps, impact 74×84 4프레임 @15fps.',
    flight: {
      sheetPath: 'assets/sprites/effects/lf2/freeze_ball.png',
      frameWidth: 83, frameHeight: 39,
      endFrame: 5, fps: 14, loop: true,
    },
    impact: {
      sheetPath: 'assets/sprites/effects/lf2/freeze_impact.png',
      frameWidth: 74, frameHeight: 84,
      endFrame: 3, fps: 15, loop: false,
    },
  },
];
