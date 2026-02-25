// Hero Entity - Abstract base class for player characters
// 모든 영웅 관련 로직(공격, 스킬, 애니메이션)이 여기에 응집됨
// 서비스는 개별 주입됨 (번들 사용 금지)
// 영웅 스탯은 Hero 엔티티가 직접 소유 (GameStateManager에서 분리됨)

import Phaser from 'phaser';
import { Entity, EntityConfig } from './Entity';
import { dataManager } from '../managers/DataManager';
import { COLORS } from '../config/Constants';
import type { Lane, HeroStats } from '../types/GameTypes';
import type {
  IEffectService,
  IDamageService,
  IProjectileService,
  ITargetService,
  ITimer,
  ITarget,
} from '../services/interfaces';
import type { Skill, SkillContext, SkillServices } from './skills/Skill';

export interface HeroConfig extends Omit<EntityConfig, 'hp' | 'maxHp'> {
  heroType: 'knight' | 'archer';
}

export type AttackType = 'melee_aoe' | 'ranged_single';

/**
 * Hero가 주입받는 서비스들 (개별 주입)
 */
export interface HeroServices {
  effect: IEffectService;
  damage: IDamageService;
  projectile: IProjectileService;
  target: ITargetService;
  timer: ITimer;
  getWallX: () => number; // 성벽 X 좌표 getter
}

/**
 * 공격 컨텍스트 - 공격에 필요한 정보
 */
export interface AttackContext {
  damage: number;
  isCrit: boolean;
  attackCount: number;
  triggerLightningBrand: boolean;
}

export abstract class Hero extends Entity {
  private healthBarGraphics: Phaser.GameObjects.Graphics;
  protected attackRange: number;
  protected currentLane: Lane = 'mid';

  // Hero stats - owned by Hero entity (separated from GameStateManager)
  private _atk: number;
  private _atkSpeed: number;
  private _critChance: number;
  private _critDamage: number;
  private _def: number;

  // Skill cooldowns - owned by Hero entity
  private _skillCooldowns: Record<'Q' | 'W' | 'E' | 'R', number> = {
    Q: 0,
    W: 0,
    E: 0,
    R: 0,
  };

  // 개별 서비스들
  private _effect?: IEffectService;
  private _damage?: IDamageService;
  private _projectile?: IProjectileService;
  private _target?: ITargetService;
  private _timer?: ITimer;
  private _getWallX?: () => number;

  // 스킬 맵
  protected skills: Map<'Q' | 'W' | 'E' | 'R', Skill> = new Map();

  // 영웅 타입별 애니메이션 키
  abstract readonly heroType: 'knight' | 'archer';
  abstract readonly idleAnimKey: string;
  abstract readonly attackAnimKey: string;

  constructor(config: HeroConfig) {
    // Get hero stats from DataManager
    const heroStats = dataManager.getHeroStats(config.heroType);
    super({
      ...config,
      hp: heroStats.hp,
      maxHp: heroStats.hp,
    });

    // Initialize hero stats
    this._atk = heroStats.atk;
    this._atkSpeed = heroStats.atkSpeed;
    this._critChance = heroStats.critChance;
    this._critDamage = heroStats.critDamage;
    this._def = heroStats.def;
    this.attackRange = heroStats.range;

    this.sprite.setDepth(5);

    // Create health bar
    this.healthBarGraphics = this.scene.add.graphics();
    this.healthBarGraphics.setDepth(10);
    this.updateHealthBar();
  }

  /**
   * 서비스 getter들
   */
  get effect(): IEffectService {
    if (!this._effect) throw new Error('Effect service not initialized');
    return this._effect;
  }

  get damage(): IDamageService {
    if (!this._damage) throw new Error('Damage service not initialized');
    return this._damage;
  }

  get projectile(): IProjectileService {
    if (!this._projectile) throw new Error('Projectile service not initialized');
    return this._projectile;
  }

  get target(): ITargetService {
    if (!this._target) throw new Error('Target service not initialized');
    return this._target;
  }

  get timer(): ITimer {
    if (!this._timer) throw new Error('Timer service not initialized');
    return this._timer;
  }

  /**
   * 서비스들을 SkillServices 형태로 반환
   */
  protected get skillServices(): SkillServices {
    return {
      effect: this.effect,
      damage: this.damage,
      projectile: this.projectile,
      target: this.target,
      timer: this.timer,
    };
  }

  /**
   * Scene 서비스 연결 (개별 주입)
   */
  setServices(services: HeroServices): void {
    this._effect = services.effect;
    this._damage = services.damage;
    this._projectile = services.projectile;
    this._target = services.target;
    this._timer = services.timer;
    this._getWallX = services.getWallX;
    this.initializeSkills();
  }

  /**
   * 스킬 초기화 - 서브클래스에서 구현
   */
  protected abstract initializeSkills(): void;

  get range(): number {
    return this.attackRange;
  }

  // Hero stats getters/setters
  get atk(): number {
    return this._atk;
  }

  set atk(value: number) {
    this._atk = value;
  }

  get atkSpeed(): number {
    return this._atkSpeed;
  }

  set atkSpeed(value: number) {
    this._atkSpeed = value;
  }

  get critChance(): number {
    return this._critChance;
  }

  set critChance(value: number) {
    this._critChance = value;
  }

  get critDamage(): number {
    return this._critDamage;
  }

  set critDamage(value: number) {
    this._critDamage = value;
  }

  get def(): number {
    return this._def;
  }

  set def(value: number) {
    this._def = value;
  }

  set range(value: number) {
    this.attackRange = value;
  }

  /**
   * Get all hero stats as HeroStats object
   */
  getStats(): HeroStats {
    return {
      hp: this._hp,
      maxHp: this._maxHp,
      atk: this._atk,
      atkSpeed: this._atkSpeed,
      critChance: this._critChance,
      critDamage: this._critDamage,
      def: this._def,
      range: this.attackRange,
    };
  }

  /**
   * Update a specific stat
   */
  updateStat<K extends keyof HeroStats>(stat: K, value: HeroStats[K]): void {
    switch (stat) {
      case 'hp':
        this._hp = value as number;
        break;
      case 'maxHp':
        this._maxHp = value as number;
        break;
      case 'atk':
        this._atk = value as number;
        break;
      case 'atkSpeed':
        this._atkSpeed = value as number;
        break;
      case 'critChance':
        this._critChance = value as number;
        break;
      case 'critDamage':
        this._critDamage = value as number;
        break;
      case 'def':
        this._def = value as number;
        break;
      case 'range':
        this.attackRange = value as number;
        break;
    }
  }

  // Skill cooldown management
  getSkillCooldown(key: 'Q' | 'W' | 'E' | 'R'): number {
    return this._skillCooldowns[key];
  }

  setSkillCooldown(key: 'Q' | 'W' | 'E' | 'R', cooldown: number): void {
    this._skillCooldowns[key] = Math.max(0, cooldown);
  }

  getAllSkillCooldowns(): Record<'Q' | 'W' | 'E' | 'R', number> {
    return { ...this._skillCooldowns };
  }

  setLane(lane: Lane): void {
    this.currentLane = lane;
  }

  getLane(): Lane {
    return this.currentLane;
  }

  update(_delta: number): void {
    this.updateHealthBar();
  }

  private updateHealthBar(): void {
    const barWidth = 60;
    const barHeight = 8;
    const x = this.x - barWidth / 2;
    const y = this.y - 45;

    this.healthBarGraphics.clear();

    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_BG, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);

    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_HERO, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);
  }

  takeDamage(_amount: number): number {
    return 0;
  }

  destroy(): void {
    this.healthBarGraphics.destroy();
    super.destroy();
  }

  /**
   * 애니메이션 재생
   */
  protected playAnimation(animKey: string, onComplete?: () => void): void {
    if (this.scene.anims.exists(animKey)) {
      this.sprite.play(animKey);
      if (onComplete) {
        this.sprite.once('animationcomplete', onComplete);
      }
    }
  }

  /**
   * Idle 애니메이션 재생
   */
  playIdle(): void {
    this.playAnimation(this.idleAnimKey);
  }

  // Abstract methods - 서브클래스에서 구현
  abstract getAttackType(): AttackType;

  /**
   * 기본 공격 실행 - 영웅 타입별로 다르게 구현
   */
  abstract attack(target: ITarget, context: AttackContext): void;

  /**
   * 스킬 실행 - 스킬 객체를 통해 실행
   */
  useSkill(skillKey: 'Q' | 'W' | 'E' | 'R', baseAtk: number): void {
    const skill = this.skills.get(skillKey);
    if (!skill) {
      console.warn(`Skill ${skillKey} not found for ${this.heroType}`);
      return;
    }

    const context: SkillContext = {
      baseAtk,
      heroX: this.x,
      heroY: this.y,
      currentLane: this.currentLane,
      wallX: this._getWallX?.(),
    };

    skill.execute(this.skillServices, context);
  }
}

export default Hero;
