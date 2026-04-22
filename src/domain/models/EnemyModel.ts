import type { EnemyType, Lane, Position, EnemyBaseStats, StatusEffect } from '../interfaces/types';

export interface EnemyConfig {
  id: string;
  type: EnemyType;
  stats: EnemyBaseStats;
  lane: Lane;
  position: Position;
  isElite: boolean;
}

export class EnemyModel {
  readonly id: string;
  readonly type: EnemyType;
  readonly isElite: boolean;
  private hp: number;
  private maxHp: number;
  private speed: number;
  private baseSpeed: number;
  private atk: number;
  private atkRange: number;
  private xpReward: number;
  private scoreReward: number;
  private lane: Lane;
  private position: Position;
  private statusEffects: StatusEffect[];

  constructor(config: EnemyConfig) {
    this.id = config.id;
    this.type = config.type;
    this.isElite = config.isElite;
    this.hp = config.stats.hp;
    this.maxHp = config.stats.hp;
    this.speed = config.stats.speed;
    this.baseSpeed = config.stats.speed;
    this.atk = config.stats.atk;
    this.atkRange = config.stats.atkRange;
    this.xpReward = config.stats.xp;
    this.scoreReward = config.stats.score;
    this.lane = config.lane;
    this.position = { ...config.position };
    this.statusEffects = [];
  }

  getHp(): number {
    return this.hp;
  }

  getMaxHp(): number {
    return this.maxHp;
  }

  getHpPercent(): number {
    return this.hp / this.maxHp;
  }

  getSpeed(): number {
    return this.speed;
  }

  getBaseSpeed(): number {
    return this.baseSpeed;
  }

  getAtk(): number {
    return this.atk;
  }

  getAtkRange(): number {
    return this.atkRange;
  }

  getXpReward(): number {
    return this.xpReward;
  }

  getScoreReward(): number {
    return this.scoreReward;
  }

  getLane(): Lane {
    return this.lane;
  }

  setLane(lane: Lane): void {
    this.lane = lane;
  }

  getPosition(): Position {
    return { ...this.position };
  }

  isAlive(): boolean {
    return this.hp > 0;
  }

  takeDamage(amount: number): number {
    const actual = Math.min(amount, this.hp);
    this.hp = Math.max(0, this.hp - amount);
    return actual;
  }

  move(deltaMs: number): void {
    if (this.isFrozen()) return;
    this.position.x -= this.speed * deltaMs / 1000;
  }

  hasReachedGate(gateX: number): boolean {
    return this.position.x <= gateX + this.atkRange;
  }

  attackGate(): number {
    return this.atk;
  }

  applyBerserk(speedMult: number, atkMult: number): void {
    this.baseSpeed = this.baseSpeed * speedMult;
    this.atk = Math.floor(this.atk * atkMult);
    this._recalculateSpeed();
  }

  applySlow(ratio: number, durationMs: number): void {
    // Remove existing slow
    this.statusEffects = this.statusEffects.filter(e => e.type !== 'slow');
    this.statusEffects.push({ type: 'slow', remainingMs: durationMs, value: ratio });
    this._recalculateSpeed();
  }

  applyFreeze(durationMs: number): void {
    this.statusEffects = this.statusEffects.filter(e => e.type !== 'freeze');
    this.statusEffects.push({ type: 'freeze', remainingMs: durationMs, value: 0 });
    this._recalculateSpeed();
  }

  applyBurn(dps: number, durationMs: number): void {
    this.statusEffects = this.statusEffects.filter(e => e.type !== 'burn');
    this.statusEffects.push({ type: 'burn', remainingMs: durationMs, value: dps });
  }

  tickStatusEffects(deltaMs: number): { burnDamage: number; expiredEffects: string[] } {
    let burnDamage = 0;
    const expiredEffects: string[] = [];
    const remaining: StatusEffect[] = [];

    for (const effect of this.statusEffects) {
      if (effect.type === 'burn') {
        burnDamage += effect.value * deltaMs / 1000;
      }
      effect.remainingMs -= deltaMs;
      if (effect.remainingMs <= 0) {
        expiredEffects.push(effect.type);
      } else {
        remaining.push(effect);
      }
    }

    this.statusEffects = remaining;
    this._recalculateSpeed();

    return { burnDamage, expiredEffects };
  }

  isFrozen(): boolean {
    return this.statusEffects.some(e => e.type === 'freeze');
  }

  isSlowed(): boolean {
    return this.statusEffects.some(e => e.type === 'slow');
  }

  hasBurn(): boolean {
    return this.statusEffects.some(e => e.type === 'burn');
  }

  private _recalculateSpeed(): void {
    if (this.isFrozen()) {
      this.speed = 0;
      return;
    }
    const slowEffect = this.statusEffects.find(e => e.type === 'slow');
    if (slowEffect) {
      this.speed = this.baseSpeed * slowEffect.value;
    } else {
      this.speed = this.baseSpeed;
    }
  }
}
