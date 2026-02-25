// Effect - 이펙트 객체
// 속성만 가지고, 실제 렌더링은 GraphicService가 처리

export type EffectType =
  | 'impact'
  | 'explosion'
  | 'slash'
  | 'lightning'
  | 'fire'
  | 'ice'
  | 'spark'
  | 'shockwave'
  | 'beam'
  | 'aura';

export interface EffectConfig {
  type: EffectType;
  x: number;
  y: number;
  scale?: number;
  tint?: number;
  duration?: number;
  depth?: number;
  rotation?: number;
  alpha?: number;
}

/**
 * Effect 객체 - 시각 효과의 데이터 표현
 * 렌더링 로직 없음, 속성만 가짐
 */
export class Effect {
  readonly type: EffectType;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly tint?: number;
  readonly duration: number;
  readonly depth: number;
  readonly rotation: number;
  readonly alpha: number;

  constructor(config: EffectConfig) {
    this.type = config.type;
    this.x = config.x;
    this.y = config.y;
    this.scale = config.scale ?? 1.0;
    this.tint = config.tint;
    this.duration = config.duration ?? 300;
    this.depth = config.depth ?? 20;
    this.rotation = config.rotation ?? 0;
    this.alpha = config.alpha ?? 1.0;
  }

  /**
   * 새로운 위치로 복사
   */
  withPosition(x: number, y: number): Effect {
    return new Effect({
      type: this.type,
      x,
      y,
      scale: this.scale,
      tint: this.tint,
      duration: this.duration,
      depth: this.depth,
      rotation: this.rotation,
      alpha: this.alpha,
    });
  }

  /**
   * 스케일 변경하여 복사
   */
  withScale(scale: number): Effect {
    return new Effect({
      type: this.type,
      x: this.x,
      y: this.y,
      scale,
      tint: this.tint,
      duration: this.duration,
      depth: this.depth,
      rotation: this.rotation,
      alpha: this.alpha,
    });
  }
}

// 프리셋 이펙트 팩토리
export const Effects = {
  impact: (x: number, y: number, isCrit = false): Effect =>
    new Effect({
      type: 'impact',
      x,
      y,
      scale: isCrit ? 1.8 : 1.2,
      tint: isCrit ? 0xffff00 : undefined,
    }),

  explosion: (x: number, y: number, radius = 80): Effect =>
    new Effect({
      type: 'explosion',
      x,
      y,
      scale: radius / 80,
      duration: 400,
    }),

  slash: (x: number, y: number, rotation = 0): Effect =>
    new Effect({
      type: 'slash',
      x,
      y,
      rotation,
      scale: 3.0,
      tint: 0xffaa00,
    }),

  lightning: (x: number, y: number): Effect =>
    new Effect({
      type: 'lightning',
      x,
      y,
      scale: 2.5,
      depth: 100,
    }),

  spark: (x: number, y: number, tint = 0xffff00): Effect =>
    new Effect({
      type: 'spark',
      x,
      y,
      scale: 0.5,
      tint,
    }),
};

export default Effect;
