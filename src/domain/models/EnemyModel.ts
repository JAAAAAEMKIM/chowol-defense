import type { EnemyType, Lane, Position, EnemyBaseStats, StatusEffect, EnemyAnimState } from '../interfaces/types';
import { ENEMY_STATE } from '../constants/BalanceConstants';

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

  // GDD §4.7: Animation/behavior state machine
  private animState: EnemyAnimState = 'walking';
  private stateStartMs: number = 0;
  private stateDurationMs: number = 0;

  // Knockback interpolation (active during 'attacked' state, first KNOCKBACK_DURATION_MS)
  private knockbackStartX: number = 0;
  private knockbackEndX: number = 0;
  private knockbackDurationMs: number = 0;

  // Pending attack resolved at windup end (melee: gate damage; ranged: projectile spawn)
  private pendingAttack:
    | { kind: 'melee_gate'; damage: number }
    | { kind: 'ranged_projectile'; damage: number; projectileSpeed: number }
    | null = null;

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
    // Blocked during attacking/attacked/dying (knockback handled separately via tickKnockback).
    if (this.animState !== 'walking') return;
    this.position.x -= this.speed * deltaMs / 1000;
  }

  hasReachedGate(gateX: number): boolean {
    return this.position.x <= gateX + this.atkRange;
  }

  attackGate(): number {
    return this.atk;
  }

  // === GDD §4.7: State machine ===

  getAnimState(): EnemyAnimState {
    return this.animState;
  }

  /** True while state is 'dying'. Hitbox disabled, cannot be targeted. */
  isDying(): boolean {
    return this.animState === 'dying';
  }

  /** Can hero / skills / projectiles target this enemy? */
  isTargetable(): boolean {
    return this.hp > 0 && this.animState !== 'dying';
  }

  /** Can this enemy attack the gate / start a new attack? */
  canAttack(): boolean {
    return this.animState === 'walking';
  }

  /** Enter attacked state (knockback + stagger). Cancels any in-flight melee windup. */
  enterAttacked(nowMs: number): void {
    // Don't override dying state
    if (this.animState === 'dying') return;
    this.animState = 'attacked';
    this.stateStartMs = nowMs;
    this.stateDurationMs = ENEMY_STATE.staggerDurationMs;
    // Knockback: push away from gate (gate is to the left, so +X is away).
    this.knockbackStartX = this.position.x;
    this.knockbackEndX = this.position.x + ENEMY_STATE.knockbackDistance;
    this.knockbackDurationMs = ENEMY_STATE.knockbackDurationMs;
    // §4.7: in-flight melee windup is cancelled on hit.
    this.pendingAttack = null;
  }

  /** Enter attacking state with a pending melee attack resolved on windup end. */
  beginMeleeAttack(nowMs: number, damage: number): void {
    if (this.animState !== 'walking') return;
    this.animState = 'attacking';
    this.stateStartMs = nowMs;
    this.stateDurationMs = ENEMY_STATE.attackWindupMs;
    this.pendingAttack = { kind: 'melee_gate', damage };
  }

  /** Enter attacking state with a pending ranged projectile resolved on windup end. */
  beginRangedAttack(nowMs: number, damage: number, projectileSpeed: number): void {
    if (this.animState !== 'walking') return;
    this.animState = 'attacking';
    this.stateStartMs = nowMs;
    this.stateDurationMs = ENEMY_STATE.attackWindupMs;
    this.pendingAttack = { kind: 'ranged_projectile', damage, projectileSpeed };
  }

  /** Consume the pending attack — called by GameController when windup ends. */
  consumePendingAttack():
    | { kind: 'melee_gate'; damage: number }
    | { kind: 'ranged_projectile'; damage: number; projectileSpeed: number }
    | null {
    const p = this.pendingAttack;
    this.pendingAttack = null;
    return p;
  }

  /** True if the current non-walking, non-dying state has run its full duration. */
  hasStateExpired(nowMs: number): boolean {
    if (this.animState === 'walking' || this.animState === 'dying') return false;
    return (nowMs - this.stateStartMs) >= this.stateDurationMs;
  }

  /** Force transition back to walking (clears pending attack, resets state timer). */
  transitionToWalking(): void {
    this.animState = 'walking';
    this.stateDurationMs = 0;
    this.pendingAttack = null;
  }

  /** Enter dying state — fixed 2000ms despawn delay (§4.7). */
  enterDying(nowMs: number): void {
    this.animState = 'dying';
    this.stateStartMs = nowMs;
    this.stateDurationMs = ENEMY_STATE.dyingTotalDurationMs;
  }

  /** Advance knockback interpolation during 'attacked' state first 100ms. */
  tickKnockback(nowMs: number): void {
    if (this.animState !== 'attacked') return;
    const elapsed = nowMs - this.stateStartMs;
    if (elapsed >= this.knockbackDurationMs) {
      this.position.x = this.knockbackEndX;
      return;
    }
    const t = elapsed / this.knockbackDurationMs;
    this.position.x = this.knockbackStartX + (this.knockbackEndX - this.knockbackStartX) * t;
  }

  /** Transition non-dying states back to 'walking' when their timer expires. */
  maybeExpireState(nowMs: number): void {
    if (this.animState === 'walking' || this.animState === 'dying') return;
    if (nowMs - this.stateStartMs >= this.stateDurationMs) {
      this.animState = 'walking';
      this.stateDurationMs = 0;
    }
  }

  /** True if dying state has run its full 2000ms and enemy should be removed. */
  shouldDespawn(nowMs: number): boolean {
    return this.animState === 'dying' && (nowMs - this.stateStartMs) >= this.stateDurationMs;
  }

  /** Elapsed ms since current state began (for renderer animation progress). */
  getStateElapsedMs(nowMs: number): number {
    return Math.max(0, nowMs - this.stateStartMs);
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
