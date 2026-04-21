import type { Position, Lane } from '../interfaces/types';

export interface ProjectileConfig {
  id: string;
  position: Position;
  targetPosition: Position;
  speed: number;          // px/s
  damage: number;
  isCrit: boolean;
  lane: Lane;
  // Augment modifiers
  pierceCount?: number;   // 0 = no pierce (default)
  damageDecay?: number;   // damage reduction per pierce (0-1)
  explosive?: { radius: number; splashRatio: number };
  split?: { count: number; ratio: number };
  bounceCount?: number;   // 0 = no bounce (default)
}

export interface HitResult {
  damage: number;
  isCrit: boolean;
  explosion?: { x: number; y: number; radius: number; damage: number };
  splitProjectiles?: ProjectileConfig[];
  bounceTarget: boolean;
  projectileDied: boolean;
}

export class ProjectileModel {
  readonly id: string;
  readonly isCrit: boolean;
  readonly lane: Lane;

  private position: Position;
  private readonly speed: number;
  private damage: number;
  private pierceCount: number;
  private readonly damageDecay: number;
  private readonly explosive: { radius: number; splashRatio: number } | null;
  private readonly split: { count: number; ratio: number } | null;
  private bounceCount: number;
  private alive: boolean;

  constructor(config: ProjectileConfig) {
    this.id = config.id;
    this.isCrit = config.isCrit;
    this.lane = config.lane;
    this.position = { ...config.position };
    this.speed = config.speed;
    this.damage = config.damage;
    this.pierceCount = config.pierceCount ?? 0;
    this.damageDecay = config.damageDecay ?? 0;
    this.explosive = config.explosive ?? null;
    this.split = config.split ?? null;
    this.bounceCount = config.bounceCount ?? 0;
    this.alive = true;
  }

  getPosition(): Position {
    return { ...this.position };
  }

  getDamage(): number {
    return this.damage;
  }

  getBounceCount(): number {
    return this.bounceCount;
  }

  move(deltaMs: number): void {
    this.position.x += this.speed * deltaMs / 1000;
  }

  isOffScreen(): boolean {
    return this.position.x > 1400 || this.position.x < 0;
  }

  isAlive(): boolean {
    return this.alive;
  }

  onHit(): HitResult {
    const currentDamage = this.damage;

    // Handle bounce
    let bounceTarget = false;
    if (this.bounceCount > 0) {
      bounceTarget = true;
      this.bounceCount--;
    }

    // Handle pierce
    let projectileDied = false;
    if (this.pierceCount > 0) {
      this.pierceCount--;
      // Apply damage decay for next hit
      this.damage = this.damage * (1 - this.damageDecay);
    } else {
      // No pierce remaining — die
      projectileDied = true;
      this.alive = false;
    }

    // Build explosion data
    let explosion: HitResult['explosion'];
    if (this.explosive) {
      explosion = {
        x: this.position.x,
        y: this.position.y,
        radius: this.explosive.radius,
        damage: currentDamage * this.explosive.splashRatio,
      };
    }

    // Build split projectiles
    let splitProjectiles: ProjectileConfig[] | undefined;
    if (this.split) {
      const angleStep = (Math.PI * 2) / this.split.count;
      splitProjectiles = Array.from({ length: this.split.count }, (_, i) => {
        const angle = angleStep * i;
        return {
          id: `${this.id}_split_${i}`,
          position: { ...this.position },
          targetPosition: {
            x: this.position.x + Math.cos(angle) * 300,
            y: this.position.y + Math.sin(angle) * 300,
          },
          speed: this.speed,
          damage: currentDamage * this.split!.ratio,
          isCrit: this.isCrit,
          lane: this.lane,
        };
      });
    }

    return {
      damage: currentDamage,
      isCrit: this.isCrit,
      explosion,
      splitProjectiles,
      bounceTarget,
      projectileDied,
    };
  }
}
