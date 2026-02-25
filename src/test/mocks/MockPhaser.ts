// Mock Phaser objects for headless testing
// Allows testing game logic without browser/canvas dependencies

import type { Lane } from '../../types/GameTypes';

/**
 * Mock Sprite - 게임 객체 시뮬레이션
 */
export class MockSprite {
  x: number;
  y: number;
  active: boolean = true;
  visible: boolean = true;
  depth: number = 0;
  scale: number = 1;
  rotation: number = 0;
  alpha: number = 1;
  tint?: number;
  data: Map<string, any> = new Map();

  constructor(x: number = 0, y: number = 0) {
    this.x = x;
    this.y = y;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setScale(scale: number): this {
    this.scale = scale;
    return this;
  }

  setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }

  setRotation(rotation: number): this {
    this.rotation = rotation;
    return this;
  }

  setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }

  setTint(tint: number): this {
    this.tint = tint;
    return this;
  }

  clearTint(): this {
    this.tint = undefined;
    return this;
  }

  setActive(active: boolean): this {
    this.active = active;
    return this;
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }

  setData(key: string, value: any): this {
    this.data.set(key, value);
    return this;
  }

  getData(key: string): any {
    return this.data.get(key);
  }

  destroy(): void {
    this.active = false;
    this.visible = false;
  }
}

/**
 * Mock Enemy - 적 시뮬레이션
 */
export class MockEnemy extends MockSprite {
  enemyType: 'basic' | 'rush' | 'tank' | 'split';
  lane: Lane;
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number;
  atk: number;
  attackRange: number;
  isElite: boolean;
  isAttacking: boolean = false;
  lastAttackTime: number = 0;
  isFrozen: boolean = false;
  freezeEndTime: number = 0;
  isSlowed: boolean = false;
  slowEndTime: number = 0;
  burnEffect?: { endTime: number; dps: number; spreadable: boolean };
  hitByProjectiles: Set<string> = new Set();
  healthBar?: MockGraphics;

  constructor(
    type: 'basic' | 'rush' | 'tank' | 'split',
    lane: Lane,
    x: number,
    hp: number,
    options: {
      speed?: number;
      baseSpeed?: number;
      atk?: number;
      attackRange?: number;
      isElite?: boolean;
    } = {}
  ) {
    const LANE_Y: Record<Lane, number> = {
      top: 350,
      mid: 500,
      bottom: 650,
    };

    super(x, LANE_Y[lane]);
    this.enemyType = type;
    this.lane = lane;
    this.hp = hp;
    this.maxHp = hp;
    this.speed = options.speed ?? 80;
    this.baseSpeed = options.baseSpeed ?? 80;
    this.atk = options.atk ?? 10;
    this.attackRange = options.attackRange ?? 80;
    this.isElite = options.isElite ?? false;
  }

  takeDamage(amount: number): number {
    const actualDamage = Math.min(this.hp, amount);
    this.hp -= actualDamage;
    return actualDamage;
  }

  isDead(): boolean {
    return this.hp <= 0;
  }
}

export function createMockEnemy(
  type: 'basic' | 'rush' | 'tank' | 'split',
  lane: Lane,
  x: number,
  hp: number,
  options: {
    speed?: number;
    baseSpeed?: number;
    atk?: number;
    attackRange?: number;
    isElite?: boolean;
  } = {}
): MockEnemy {
  return new MockEnemy(type, lane, x, hp, options);
}

/**
 * Mock Graphics - 그래픽 시뮬레이션
 */
export class MockGraphics {
  clear(): this { return this; }
  fillStyle(_color: number, _alpha?: number): this { return this; }
  fillRect(_x: number, _y: number, _w: number, _h: number): this { return this; }
  fillCircle(_x: number, _y: number, _r: number): this { return this; }
  lineStyle(_w: number, _c: number, _a?: number): this { return this; }
  strokeRect(_x: number, _y: number, _w: number, _h: number): this { return this; }
  destroy(): void {}
}

/**
 * Mock Tween
 */
export interface MockTween {
  targets: any;
  props: Record<string, any>;
  duration: number;
  onComplete?: () => void;
  onUpdate?: () => void;
}

/**
 * Mock Time Event
 */
export interface MockTimeEvent {
  delay: number;
  callback: () => void;
  loop: boolean;
  destroy: () => void;
}

/**
 * Mock Scene - Phaser Scene 시뮬레이션
 */
export class MockScene {
  private sprites: MockSprite[] = [];
  private tweenList: MockTween[] = [];
  private timeEvents: MockTimeEvent[] = [];
  private currentTime: number = 0;

  // Phaser-like add interface
  add = {
    sprite: (x: number, y: number, _texture: string): MockSprite => {
      const sprite = new MockSprite(x, y);
      this.sprites.push(sprite);
      return sprite;
    },
    graphics: (): MockGraphics => new MockGraphics(),
    text: (_x: number, _y: number, _text: string, _style?: any): MockSprite => {
      return new MockSprite(_x, _y);
    },
    rectangle: (_x: number, _y: number, _w: number, _h: number, _c: number): MockSprite => {
      return new MockSprite(_x, _y);
    },
    container: (x: number, y: number): MockSprite => {
      return new MockSprite(x, y);
    },
  };

  // Phaser-like tweens interface
  tweens = {
    add: (config: any): MockTween => {
      const tween: MockTween = {
        targets: config.targets,
        props: config,
        duration: config.duration || 0,
        onComplete: config.onComplete,
        onUpdate: config.onUpdate,
      };
      this.tweenList.push(tween);
      return tween;
    },
  };

  // Phaser-like time interface
  time = {
    addEvent: (config: any): MockTimeEvent => {
      const event: MockTimeEvent = {
        delay: config.delay,
        callback: config.callback,
        loop: config.loop || false,
        destroy: () => {
          const idx = this.timeEvents.indexOf(event);
          if (idx >= 0) this.timeEvents.splice(idx, 1);
        },
      };
      this.timeEvents.push(event);
      return event;
    },
    delayedCall: (delay: number, callback: () => void): MockTimeEvent => {
      const event: MockTimeEvent = {
        delay,
        callback,
        loop: false,
        destroy: () => {
          const idx = this.timeEvents.indexOf(event);
          if (idx >= 0) this.timeEvents.splice(idx, 1);
        },
      };
      this.timeEvents.push(event);
      return event;
    },
  };

  // Phaser-like textures interface
  textures = {
    exists: (_key: string): boolean => true,
  };

  /**
   * 시간 시뮬레이션 - delta ms 만큼 진행
   */
  simulateTime(deltaMs: number): void {
    this.currentTime += deltaMs;

    // Execute time events
    const eventsToExecute = this.timeEvents.filter(e => e.delay <= deltaMs);
    eventsToExecute.forEach(event => {
      event.callback();
      if (!event.loop) {
        event.destroy();
      }
    });

    // Update remaining delays
    this.timeEvents.forEach(e => {
      e.delay -= deltaMs;
    });

    // Execute tweens (simplified - instant completion)
    this.tweenList.forEach(tween => {
      if (tween.onUpdate) tween.onUpdate();
      if (tween.onComplete && tween.duration <= deltaMs) {
        tween.onComplete();
      }
    });
  }

  /**
   * 즉시 모든 tween 완료
   */
  completeTweens(): void {
    this.tweenList.forEach(tween => {
      // Apply final values
      if (tween.targets && tween.props) {
        const target = Array.isArray(tween.targets) ? tween.targets[0] : tween.targets;
        if (target) {
          if (tween.props.x !== undefined) target.x = tween.props.x;
          if (tween.props.y !== undefined) target.y = tween.props.y;
        }
      }
      if (tween.onComplete) tween.onComplete();
    });
    this.tweenList = [];
  }

  /**
   * 모든 time events 즉시 실행
   */
  executeAllTimeEvents(): void {
    const events = [...this.timeEvents];
    events.forEach(event => {
      event.callback();
      if (!event.loop) {
        event.destroy();
      }
    });
  }

  getSprites(): MockSprite[] {
    return this.sprites;
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  reset(): void {
    this.sprites = [];
    this.tweenList = [];
    this.timeEvents = [];
    this.currentTime = 0;
  }
}

/**
 * Math utilities (Phaser.Math 대체)
 */
export const MockMath = {
  Angle: {
    Between: (x1: number, y1: number, x2: number, y2: number): number => {
      return Math.atan2(y2 - y1, x2 - x1);
    },
  },
  Distance: {
    Between: (x1: number, y1: number, x2: number, y2: number): number => {
      return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    },
  },
};
