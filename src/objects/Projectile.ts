// Projectile - 투사체 객체
// 속성만 가지고, 이동/충돌은 ProjectileService가 처리

import type { Lane } from '../types/GameTypes';

export type ProjectileType =
  | 'basic'      // 기본 화살
  | 'multi'      // 부채꼴 다중 사격
  | 'pierce'     // 관통
  | 'explosive'  // 폭발
  | 'split';     // 분열

export type CurveType = 'linear' | 'arc' | 'sine' | 'homing';

export interface ProjectileConfig {
  type: ProjectileType;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  damage: number;
  isCrit?: boolean;
  lane?: Lane;
  speed?: number;
  curve?: CurveType;
  tint?: number;
  scale?: number;
  // 특수 속성
  pierceCount?: number;
  damageDecay?: number;
  splashRadius?: number;
  splashRatio?: number;
  splitCount?: number;
  splitRatio?: number;
}

/**
 * Projectile 객체 - 투사체의 데이터 표현
 * 이동/충돌 로직 없음, 속성만 가짐
 */
export class Projectile {
  readonly type: ProjectileType;
  readonly startX: number;
  readonly startY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly damage: number;
  readonly isCrit: boolean;
  readonly lane?: Lane;
  readonly speed: number;
  readonly curve: CurveType;
  readonly tint: number;
  readonly scale: number;

  // 특수 속성
  readonly pierceCount: number;
  readonly damageDecay: number;
  readonly splashRadius: number;
  readonly splashRatio: number;
  readonly splitCount: number;
  readonly splitRatio: number;

  constructor(config: ProjectileConfig) {
    this.type = config.type;
    this.startX = config.x;
    this.startY = config.y;
    this.targetX = config.targetX;
    this.targetY = config.targetY;
    this.damage = config.damage;
    this.isCrit = config.isCrit ?? false;
    this.lane = config.lane;
    this.speed = config.speed ?? 600;
    this.curve = config.curve ?? 'linear';
    this.tint = config.tint ?? (config.isCrit ? 0xffff00 : 0x88ccff);
    this.scale = config.scale ?? 0.8;

    this.pierceCount = config.pierceCount ?? 0;
    this.damageDecay = config.damageDecay ?? 0;
    this.splashRadius = config.splashRadius ?? 0;
    this.splashRatio = config.splashRatio ?? 0;
    this.splitCount = config.splitCount ?? 0;
    this.splitRatio = config.splitRatio ?? 0;
  }

  /**
   * 거리 계산
   */
  get distance(): number {
    const dx = this.targetX - this.startX;
    const dy = this.targetY - this.startY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * 비행 시간 (ms)
   */
  get flightTime(): number {
    return (this.distance / this.speed) * 1000;
  }

  /**
   * 각도 (라디안)
   */
  get angle(): number {
    return Math.atan2(this.targetY - this.startY, this.targetX - this.startX);
  }
}

// 프리셋 투사체 팩토리
export const Projectiles = {
  basic: (
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    damage: number,
    isCrit = false
  ): Projectile =>
    new Projectile({
      type: 'basic',
      x,
      y,
      targetX,
      targetY,
      damage,
      isCrit,
      curve: 'arc',
    }),

  pierce: (
    x: number,
    y: number,
    lane: Lane,
    damage: number,
    pierceCount = 5,
    damageDecay = 0.1
  ): Projectile =>
    new Projectile({
      type: 'pierce',
      x,
      y,
      targetX: x + 1000, // 화면 끝까지
      targetY: y,
      damage,
      lane,
      pierceCount,
      damageDecay,
      tint: 0x00ffff,
      speed: 900,
    }),

  explosive: (
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    damage: number,
    radius = 80,
    splashRatio = 0.5
  ): Projectile =>
    new Projectile({
      type: 'explosive',
      x,
      y,
      targetX,
      targetY,
      damage,
      splashRadius: radius,
      splashRatio,
      tint: 0xff6600,
      scale: 1.1,
    }),

  split: (
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    damage: number,
    splitCount = 4,
    splitRatio = 0.5
  ): Projectile =>
    new Projectile({
      type: 'split',
      x,
      y,
      targetX,
      targetY,
      damage,
      splitCount,
      splitRatio,
      tint: 0xcc66ff,
    }),
};

export default Projectile;
