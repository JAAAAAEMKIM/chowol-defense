// Service Interfaces - 관심사별 분리된 서비스 인터페이스
// Scene 직접 참조 금지 - 필요한 기능을 interface로 주입
//
// task-005 정리: ITarget/IGraphicService/IEffectService/IDamageService/IProjectileService/ITargetService
// 은 전부 레거시 entities 계층 전용이었고 entities 빈 스텁화로 고아가 됨. 해당 선언 및 Effect/Projectile
// import 를 모두 제거한다. Phaser 추상화 인터페이스(ITimer/ITween/IGameObjectFactory 등) 는 presentation
// 계층이 잠재적으로 재사용 가능하므로 유지. ICollisionService 는 src/services/CollisionService.ts 와
// 쌍을 이루므로 유지. 완전한 파일 제거는 task-007 에서 재검토.

import type { Lane } from '../types/GameTypes';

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
// 도메인 인터페이스 (잔여)
// =====================================================
//
// 주의: 과거 이 섹션에 있던 아래 인터페이스들은 전부 entities 전용이었고 task-005 에서 제거됨:
//   - ITarget / IEffectService / IDamageService / IProjectileService / ITargetService / IGraphicService
// 현재 남은 ICollisionService 는 presentation/CollisionService 와 쌍을 이루며 사용된다.
// ILocationService 는 task-003 에서 이미 제거됨 (LaneManager.laneY() 로 일원화).

/**
 * 간이 타겟 뷰 (충돌 서비스 전용). 과거 ITarget 을 대체하는 좁은 인터페이스.
 * domain EnemyModel 의 일부 필드만 노출한다.
 */
export interface ICollisionTarget {
  x: number;
  y: number;
  lane: Lane;
  active: boolean;
}

/**
 * 충돌 서비스 - 충돌 감지 담당 (presentation/CollisionService 와 쌍)
 */
export interface ICollisionService {
  distance(x: number, y: number, target: ICollisionTarget): number;
  checkCircleCollision(x: number, y: number, radius: number, target: ICollisionTarget): boolean;
  findInRadius(x: number, y: number, radius: number, targets: ICollisionTarget[]): ICollisionTarget[];
  findNearest(x: number, y: number, targets: ICollisionTarget[]): ICollisionTarget | null;
  filterByLane(targets: ICollisionTarget[], lane: Lane): ICollisionTarget[];
  findInMeleeRange(heroX: number, heroY: number, range: number, targets: ICollisionTarget[]): ICollisionTarget[];
}
