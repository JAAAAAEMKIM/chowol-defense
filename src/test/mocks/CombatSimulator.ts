// CombatSimulator - Headless 환경에서 전투 로직 시뮬레이션
// 실제 게임 로직을 테스트 가능한 형태로 제공

import { MockScene, MockEnemy, createMockEnemy, MockMath } from './MockPhaser';
import { MockEffectSystem } from './MockEffectSystem';
import { CombatSystem } from '../../systems/CombatSystem';
import { gameState } from '../../managers/GameStateManager';
import { ENEMY_STATS } from '../../config/Constants';
import { getSkill, type HeroType, type SkillKey } from '../../domain/data/SkillData';
import type { Lane, Augment, AugmentEffect } from '../../types/GameTypes';

export interface DamageRecord {
  target: MockEnemy;
  damage: number;
  isCrit: boolean;
  source: 'basic' | 'skill' | 'projectile' | 'augment';
  skillId?: number;
  augmentId?: string;
}

export interface ProjectileRecord {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  damage: number;
  isCrit: boolean;
  hits: MockEnemy[];
}

/**
 * CombatSimulator - 전투 시뮬레이션 환경
 */
export class CombatSimulator {
  private scene: MockScene;
  private effectSystem: MockEffectSystem;
  private combatSystem: CombatSystem;
  private enemies: MockEnemy[] = [];
  private damageRecords: DamageRecord[] = [];
  private projectileRecords: ProjectileRecord[] = [];
  private projectileIdCounter: number = 0;

  // Hero position (wall side)
  private heroX: number = 100;
  private heroY: number = 500; // mid lane default
  private currentLane: Lane = 'mid';

  constructor() {
    this.scene = new MockScene();
    this.effectSystem = new MockEffectSystem();
    this.combatSystem = new CombatSystem();
    gameState.reset();
  }

  // ============================================
  // Setup Methods
  // ============================================

  reset(): void {
    this.scene.reset();
    this.effectSystem.reset();
    this.combatSystem.reset();
    this.enemies = [];
    this.damageRecords = [];
    this.projectileRecords = [];
    this.projectileIdCounter = 0;
    gameState.reset();
  }

  setHeroLane(lane: Lane): void {
    this.currentLane = lane;
    const laneY: Record<Lane, number> = { top: 350, mid: 500, bottom: 650 };
    this.heroY = laneY[lane];
    gameState.setHeroLane(lane);
  }

  setHeroType(type: HeroType): void {
    gameState.setSelectedHeroType(type);
  }

  addAugment(augment: Augment): void {
    gameState.addAugment(augment);
  }

  // ============================================
  // Enemy Management
  // ============================================

  spawnEnemy(
    type: 'basic' | 'rush' | 'tank' | 'split',
    lane: Lane,
    x: number = 800
  ): MockEnemy {
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];
    const enemy = createMockEnemy(type, lane, x, stats.HP, {
      speed: stats.SPEED,
      atk: stats.ATK,
      attackRange: stats.ATTACK_RANGE,
    });
    this.enemies.push(enemy);
    return enemy;
  }

  spawnEnemyWithHP(
    type: 'basic' | 'rush' | 'tank' | 'split',
    lane: Lane,
    hp: number,
    x: number = 800
  ): MockEnemy {
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];
    const enemy = createMockEnemy(type, lane, x, hp, {
      speed: stats.SPEED,
      atk: stats.ATK,
      attackRange: stats.ATTACK_RANGE,
    });
    this.enemies.push(enemy);
    return enemy;
  }

  spawnEnemiesInAllLanes(type: 'basic' | 'rush' | 'tank' | 'split' = 'basic'): MockEnemy[] {
    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    return lanes.map(lane => this.spawnEnemy(type, lane));
  }

  getActiveEnemies(): MockEnemy[] {
    return this.enemies.filter(e => e.active && e.hp > 0);
  }

  getEnemiesInLane(lane: Lane): MockEnemy[] {
    return this.enemies.filter(e => e.active && e.hp > 0 && e.lane === lane);
  }

  getEnemiesInRadius(x: number, y: number, radius: number): MockEnemy[] {
    return this.enemies.filter(e => {
      if (!e.active || e.hp <= 0) return false;
      const dist = MockMath.Distance.Between(x, y, e.x, e.y);
      return dist <= radius;
    });
  }

  findNearestEnemyInLane(): MockEnemy | null {
    const laneEnemies = this.getEnemiesInLane(this.currentLane);
    if (laneEnemies.length === 0) return null;

    let nearest: MockEnemy | null = null;
    let nearestDist = Infinity;

    for (const enemy of laneEnemies) {
      const dist = enemy.x - this.heroX;
      if (dist > 0 && dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
    }

    return nearest;
  }

  // ============================================
  // Damage Application
  // ============================================

  private applyDamage(
    enemy: MockEnemy,
    damage: number,
    isCrit: boolean,
    source: 'basic' | 'skill' | 'projectile' | 'augment',
    options: { skillId?: number; augmentId?: string } = {}
  ): void {
    if (!enemy.active || enemy.hp <= 0) return;

    enemy.hp -= damage;
    this.effectSystem.showDamageNumber(enemy.x, enemy.y - 30, damage, isCrit);

    this.damageRecords.push({
      target: enemy,
      damage,
      isCrit,
      source,
      skillId: options.skillId,
      augmentId: options.augmentId,
    });

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  private killEnemy(enemy: MockEnemy): void {
    enemy.active = false;
    this.combatSystem.onEnemyKilled();
    // XP and score would be added here
  }

  // ============================================
  // Basic Attack
  // ============================================

  performBasicAttack(): DamageRecord | null {
    const target = this.findNearestEnemyInLane();
    if (!target) return null;

    const hero = gameState.getHero();
    let damage = hero.atk;

    // Check for crit
    const isCrit = Math.random() < hero.critChance;
    if (isCrit) {
      damage = Math.floor(damage * hero.critDamage);
    }

    // Apply momentum
    damage = this.combatSystem.applyMomentum(damage);

    // Check for executioner
    const targetHpPercent = target.hp / target.maxHp;
    if (this.combatSystem.checkExecutioner(targetHpPercent)) {
      damage = this.combatSystem.applyExecutioner(damage);
    }

    this.applyDamage(target, damage, isCrit, 'basic');

    // Return the last record
    return this.damageRecords[this.damageRecords.length - 1];
  }

  // ============================================
  // Projectile Attack
  // ============================================

  fireProjectile(target: MockEnemy, damage: number, isCrit: boolean = false): ProjectileRecord {
    this.projectileIdCounter++;
    const projectileId = `proj_${this.projectileIdCounter}`;

    const record: ProjectileRecord = {
      id: projectileId,
      fromX: this.heroX,
      fromY: this.heroY,
      toX: target.x,
      toY: target.y,
      damage,
      isCrit,
      hits: [],
    };

    // Simulate projectile reaching target
    if (target.active && target.hp > 0) {
      this.applyDamage(target, damage, isCrit, 'projectile');
      record.hits.push(target);
    }

    this.projectileRecords.push(record);
    return record;
  }

  fireMultiProjectile(
    baseTarget: MockEnemy,
    baseDamage: number,
    count: number,
    damageRatio: number,
    spreadAngle: number = 15
  ): ProjectileRecord[] {
    const adjustedDamage = Math.floor(baseDamage * damageRatio);
    const records: ProjectileRecord[] = [];

    for (let i = 0; i < count; i++) {
      this.projectileIdCounter++;
      const projectileId = `multi_${this.projectileIdCounter}`;

      // Calculate spread direction
      const angleOffset = (i - (count - 1) / 2) * spreadAngle;
      const radians = (angleOffset * Math.PI) / 180;

      const baseAngle = MockMath.Angle.Between(this.heroX, this.heroY, baseTarget.x, baseTarget.y);
      const finalAngle = baseAngle + radians;
      const distance = MockMath.Distance.Between(this.heroX, this.heroY, baseTarget.x, baseTarget.y);

      const targetX = this.heroX + Math.cos(finalAngle) * distance;
      const targetY = this.heroY + Math.sin(finalAngle) * distance;

      const record: ProjectileRecord = {
        id: projectileId,
        fromX: this.heroX,
        fromY: this.heroY,
        toX: targetX,
        toY: targetY,
        damage: adjustedDamage,
        isCrit: false,
        hits: [],
      };

      // Find enemies near this projectile's path
      const nearbyEnemies = this.getEnemiesInRadius(targetX, targetY, 50);
      for (const enemy of nearbyEnemies) {
        if (!record.hits.includes(enemy)) {
          this.applyDamage(enemy, adjustedDamage, false, 'projectile');
          record.hits.push(enemy);
        }
      }

      records.push(record);
    }

    this.projectileRecords.push(...records);
    return records;
  }

  firePiercingProjectile(
    lane: Lane,
    baseDamage: number,
    pierceCount: number,
    damageDecay: number
  ): ProjectileRecord {
    this.projectileIdCounter++;
    const projectileId = `pierce_${this.projectileIdCounter}`;

    const record: ProjectileRecord = {
      id: projectileId,
      fromX: this.heroX,
      fromY: this.heroY,
      toX: 1280, // Edge of screen
      toY: this.heroY,
      damage: baseDamage,
      isCrit: false,
      hits: [],
    };

    // Get all enemies in lane sorted by x position
    const laneEnemies = this.getEnemiesInLane(lane).sort((a, b) => a.x - b.x);
    let currentDamage = baseDamage;
    let remainingPierces = pierceCount;

    for (const enemy of laneEnemies) {
      if (remainingPierces <= 0) break;
      if (enemy.x < this.heroX) continue; // Behind hero

      this.applyDamage(enemy, currentDamage, false, 'projectile');
      record.hits.push(enemy);

      remainingPierces--;
      currentDamage = Math.floor(currentDamage * (1 - damageDecay));
    }

    this.projectileRecords.push(record);
    return record;
  }

  fireExplosiveProjectile(
    target: MockEnemy,
    baseDamage: number,
    radius: number,
    splashRatio: number
  ): ProjectileRecord {
    this.projectileIdCounter++;
    const projectileId = `explosive_${this.projectileIdCounter}`;

    const record: ProjectileRecord = {
      id: projectileId,
      fromX: this.heroX,
      fromY: this.heroY,
      toX: target.x,
      toY: target.y,
      damage: baseDamage,
      isCrit: false,
      hits: [],
    };

    // Get all enemies in explosion radius
    const affectedEnemies = this.getEnemiesInRadius(target.x, target.y, radius);

    for (const enemy of affectedEnemies) {
      const isCenterHit = enemy === target;
      const damage = isCenterHit ? baseDamage : Math.floor(baseDamage * splashRatio);
      this.applyDamage(enemy, damage, false, 'projectile');
      record.hits.push(enemy);
    }

    this.projectileRecords.push(record);
    return record;
  }

  // ============================================
  // Skill Execution
  // ============================================

  executeSkill(heroType: HeroType, skillKey: SkillKey): DamageRecord[] {
    const skill = getSkill(heroType, skillKey);
    const hero = gameState.getHero();
    const baseDamage = hero.atk;
    const skillDamage = Math.floor(baseDamage * skill.damageMult);

    const recordsBefore = this.damageRecords.length;

    switch (skill.skillType) {
      case 'single': {
        // Single target attack
        const target = this.findNearestEnemyInLane();
        if (target) {
          this.applyDamage(target, skillDamage, false, 'skill', { skillId: skill.id });
        }
        break;
      }

      case 'all_lanes_melee':
      case 'gate_area': {
        // Area attack around gate or hero (Knight Q)
        const range = skill.range || skill.gateRange || 300;
        const targets = this.getEnemiesInRadius(this.heroX, this.heroY, range);
        for (const target of targets) {
          this.applyDamage(target, skillDamage, false, 'skill', { skillId: skill.id });
        }
        break;
      }

      case 'lane_pierce':
      case 'lane_wide': {
        // All enemies in current lane (Knight E)
        const targets = this.getEnemiesInLane(this.currentLane);
        for (const target of targets) {
          this.applyDamage(target, skillDamage, false, 'skill', { skillId: skill.id });
        }
        break;
      }

      case 'all_lanes_pierce':
      case 'all_lanes_instant': {
        // All enemies in all lanes (Archer E, R)
        const targets = this.getActiveEnemies();
        for (const target of targets) {
          this.applyDamage(target, skillDamage, false, 'skill', { skillId: skill.id });
        }
        break;
      }

      case 'field_dot': {
        // All active enemies (one tick) (Knight R)
        const targets = this.getActiveEnemies();
        for (const target of targets) {
          this.applyDamage(target, skillDamage, false, 'skill', { skillId: skill.id });
        }
        break;
      }

      case 'multi_shot': {
        // Multi-projectile skill (Archer Q)
        const count = skill.projectileCount || 5;
        const target = this.findNearestEnemyInLane();
        if (target) {
          this.fireMultiProjectile(target, skillDamage, count, 1.0);
        }
        break;
      }

      case 'self_buff': {
        // Buff skills (Knight W, Archer W) - no direct damage
        break;
      }
    }

    return this.damageRecords.slice(recordsBefore);
  }

  // ============================================
  // Augment Effects
  // ============================================

  applyAugmentProjectileEffect(
    target: MockEnemy,
    baseDamage: number,
    effect: AugmentEffect
  ): ProjectileRecord[] {
    const records: ProjectileRecord[] = [];

    switch (effect.type) {
      case 'projectile_multi':
        return this.fireMultiProjectile(
          target,
          baseDamage,
          effect.count!,
          effect.damageRatio!,
          effect.spread || 15
        );

      case 'projectile_pierce':
        records.push(
          this.firePiercingProjectile(
            target.lane,
            baseDamage,
            effect.pierceCount!,
            effect.damageDecay!
          )
        );
        break;

      case 'projectile_explosive':
        records.push(
          this.fireExplosiveProjectile(
            target,
            baseDamage,
            effect.radius!,
            effect.splashRatio!
          )
        );
        break;

      case 'projectile_split':
        // Main hit + split projectiles
        this.fireProjectile(target, baseDamage);
        // Split projectiles in circle
        const splitDamage = Math.floor(baseDamage * (effect.splitRatio || 0.5));
        const nearbyEnemies = this.getEnemiesInRadius(target.x, target.y, 150);
        for (const enemy of nearbyEnemies.slice(0, effect.splitCount || 4)) {
          if (enemy !== target) {
            records.push(this.fireProjectile(enemy, splitDamage));
          }
        }
        break;
    }

    return records;
  }

  // ============================================
  // Query Methods
  // ============================================

  getDamageRecords(): DamageRecord[] {
    return [...this.damageRecords];
  }

  getProjectileRecords(): ProjectileRecord[] {
    return [...this.projectileRecords];
  }

  getTotalDamageDealt(): number {
    return this.damageRecords.reduce((sum, r) => sum + r.damage, 0);
  }

  getDamageToEnemy(enemy: MockEnemy): number {
    return this.damageRecords
      .filter(r => r.target === enemy)
      .reduce((sum, r) => sum + r.damage, 0);
  }

  getSkillDamageRecords(skillId: number): DamageRecord[] {
    return this.damageRecords.filter(r => r.skillId === skillId);
  }

  getEffectSystem(): MockEffectSystem {
    return this.effectSystem;
  }

  getCombatSystem(): CombatSystem {
    return this.combatSystem;
  }
}
