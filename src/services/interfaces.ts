// Service Interfaces - 관심사별 분리된 서비스 인터페이스
// Scene 직접 참조 금지 - 필요한 기능을 interface로 주입

import type { Lane } from '../types/GameTypes';
import type { Effect } from '../objects/Effect';
import type { Projectile } from '../objects/Projectile';

// =====================================================
// Phaser 기능 추상화 인터페이스
// Scene 직접 참조 대신 이 인터페이스들을 주입받음
// =====================================================

/**
 * 타이머 인터페이스 (scene.time 추상화)
 */
export interface ITimer {
  delayedCall(delay: number, callback: () => void): void;
  addEvent(config: {
    delay: number;
    callback: () => void;
    loop?: boolean;
    repeat?: number;
  }): { destroy: () => void };
  now: number;
}

/**
 * 트윈 인터페이스 (scene.tweens 추상화)
 */
export interface ITween {
  add(config: {
    targets: unknown;
    [key: string]: unknown;
  }): void;
}

/**
 * 게임 오브젝트 팩토리 인터페이스 (scene.add 추상화)
 */
export interface IGameObjectFactory {
  sprite(x: number, y: number, texture: string): ISprite;
  graphics(): IGraphics;
  text(x: number, y: number, text: string, style?: object): IText;
  rectangle(x: number, y: number, width: number, height: number, color: number, alpha?: number): IRectangle;
}

/**
 * 스프라이트 인터페이스
 */
export interface ISprite {
  x: number;
  y: number;
  setDepth(depth: number): this;
  setScale(scale: number): this;
  setTint(tint: number): this;
  setAlpha(alpha: number): this;
  setRotation(rotation: number): this;
  setPosition(x: number, y: number): this;
  setTexture(key: string): this;
  setOrigin(x: number, y?: number): this;
  play(key: string): this;
  once(event: string, callback: () => void): this;
  destroy(): void;
  active: boolean;
}

/**
 * 그래픽스 인터페이스
 */
export interface IGraphics {
  setDepth(depth: number): this;
  setAlpha(alpha: number): this;
  setPosition(x: number, y: number): this;
  setScale(scale: number): this;
  clear(): this;
  fillStyle(color: number, alpha?: number): this;
  fillRect(x: number, y: number, width: number, height: number): this;
  fillCircle(x: number, y: number, radius: number): this;
  fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): this;
  lineStyle(width: number, color: number, alpha?: number): this;
  lineBetween(x1: number, y1: number, x2: number, y2: number): this;
  strokeCircle(x: number, y: number, radius: number): this;
  beginPath(): this;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, anticlockwise?: boolean): this;
  strokePath(): this;
  destroy(): void;
  x: number;
  y: number;
  alpha: number;
}

/**
 * 텍스트 인터페이스
 */
export interface IText {
  setOrigin(x: number, y?: number): this;
  setDepth(depth: number): this;
  destroy(): void;
}

/**
 * 사각형 인터페이스
 */
export interface IRectangle {
  setDepth(depth: number): this;
  destroy(): void;
}

/**
 * 카메라 인터페이스 (scene.cameras.main 추상화)
 */
export interface ICamera {
  shake(duration: number, intensity: number): void;
  width: number;
  height: number;
}

/**
 * 텍스처 인터페이스 (scene.textures 추상화)
 */
export interface ITextures {
  exists(key: string): boolean;
}

/**
 * 애니메이션 인터페이스 (scene.anims 추상화)
 */
export interface IAnims {
  exists(key: string): boolean;
}

// =====================================================
// 도메인 인터페이스
// =====================================================

/**
 * 적 타겟 인터페이스
 */
export interface ITarget {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  lane: Lane;
  active: boolean;
}

// =====================================================
// 도메인 서비스 인터페이스
// =====================================================

/**
 * 이펙트 서비스 - 시각 효과 담당
 */
export interface IEffectService {
  showSlash(from: { x: number; y: number }, to: { x: number; y: number }): void;
  showLightning(x: number, y: number): void;
  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void;
  showImpact(x: number, y: number, config?: { scale?: number; tint?: number }): void;
  showExplosion(x: number, y: number, radius?: number): void;
  darkenBackground(duration: number): void;

  // 스킬 이펙트
  showKnightQEffect(x: number, y: number, lane: string): void;
  showKnightWEffect(x: number, y: number): void;
  showKnightEEffect(laneY: number): void;
  showKnightREffect(): void;
  showArcherQEffect(x: number, y: number, targetX?: number, targetY?: number): void;
  showArcherWEffect(x: number, y: number): void;
  showArcherEEffect(): void;
  showArcherREffect(): void;
}

/**
 * 피해 서비스 - 피해 적용 담당
 */
export interface IDamageService {
  applyDamage(target: ITarget, damage: number, isCrit: boolean): void;
  applyMagicEffects(target: ITarget, damage: number, isCrit: boolean, attackCount: number): void;
}

/**
 * 투사체 서비스 - 투사체 발사 담당
 */
export interface IProjectileService {
  // Projectile 객체 기반 (새 API)
  fire?(projectile: Projectile): void;

  // 기존 API (호환성)
  fireBasic(fromX: number, fromY: number, target: ITarget, damage: number, isCrit: boolean): void;
  fireWithAugment(fromX: number, fromY: number, target: ITarget, lane: Lane, damage: number, isCrit: boolean): boolean;
  createPiercingProjectile(lane: Lane, damage: number, onHit: (target: ITarget) => void): void;
}

/**
 * 타겟 서비스 - 적 탐색 담당
 */
export interface ITargetService {
  findNearestEnemy(): ITarget | null;
  findEnemiesInMeleeRange(range: number): ITarget[];
  findEnemiesInLane(lane: Lane): ITarget[];
  getAllEnemies(): ITarget[];
}

/**
 * 그래픽 서비스 - Effect 객체 렌더링
 */
export interface IGraphicService {
  render(effect: Effect): void;
  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void;
  shakeCamera(duration: number, intensity: number): void;
  flashScreen(color: number, alpha: number, duration: number): void;
  darkenBackground(duration: number): void;
}

/**
 * 충돌 서비스 - 충돌 감지 담당
 */
export interface ICollisionService {
  distance(x: number, y: number, target: ITarget): number;
  checkCircleCollision(x: number, y: number, radius: number, target: ITarget): boolean;
  findInRadius(x: number, y: number, radius: number, targets: ITarget[]): ITarget[];
  findNearest(x: number, y: number, targets: ITarget[]): ITarget | null;
  filterByLane(targets: ITarget[], lane: Lane): ITarget[];
  findInMeleeRange(heroX: number, heroY: number, range: number, targets: ITarget[]): ITarget[];
}

/**
 * 위치 서비스 - 좌표/레인 관련
 */
export interface ILocationService {
  getLaneY(lane: Lane): number;
  getScreenWidth(): number;
  getScreenHeight(): number;
  isOutOfBounds(x: number, y: number, margin?: number): boolean;
  distance(x1: number, y1: number, x2: number, y2: number): number;
  angle(x1: number, y1: number, x2: number, y2: number): number;
  lerp(start: number, end: number, t: number): number;
  getArcPosition(startX: number, startY: number, endX: number, endY: number, t: number, arcHeight?: number): { x: number; y: number };
}
