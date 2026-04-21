import type { Position } from '../interfaces/types';
import { EnemyModel } from './EnemyModel';

export interface TurretConfig {
  id: string;
  position: Position;
  damage: number;          // ATK multiplier
  attackInterval: number;  // ms between attacks
  range: number;           // attack range in px
  knockback?: boolean;
  followTarget?: Position; // if set, turret follows this position (drone)
}

export class TurretModel {
  readonly id: string;
  private position: Position;
  private readonly damageMult: number;
  private readonly attackInterval: number;
  private readonly range: number;
  private readonly knockback: boolean;
  private lastAttackTimeMs: number;

  constructor(config: TurretConfig) {
    this.id = config.id;
    this.position = { ...config.position };
    this.damageMult = config.damage;
    this.attackInterval = config.attackInterval;
    this.range = config.range;
    this.knockback = config.knockback ?? false;
    this.lastAttackTimeMs = 0;
  }

  getPosition(): Position {
    return { ...this.position };
  }

  getRange(): number {
    return this.range;
  }

  getAttackInterval(): number {
    return this.attackInterval;
  }

  hasKnockback(): boolean {
    return this.knockback;
  }

  canAttack(currentTimeMs: number): boolean {
    return currentTimeMs - this.lastAttackTimeMs >= this.attackInterval;
  }

  getAttackDamage(heroAtk: number): number {
    return heroAtk * this.damageMult;
  }

  onAttack(currentTimeMs: number): void {
    this.lastAttackTimeMs = currentTimeMs;
  }

  updatePosition(targetPos: Position): void {
    this.position = { ...targetPos };
  }

  findTarget(enemies: EnemyModel[]): EnemyModel | null {
    let nearest: EnemyModel | null = null;
    let minDist = Infinity;

    for (const enemy of enemies) {
      const ePos = enemy.getPosition();
      const dx = ePos.x - this.position.x;
      const dy = ePos.y - this.position.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= this.range && dist < minDist) {
        minDist = dist;
        nearest = enemy;
      }
    }

    return nearest;
  }
}
