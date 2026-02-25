// BaseGameScene - GameScene과 PracticeScene의 공통 로직
// 시스템 통합, 영웅/적 관리, 전투 로직
// Hero 인스턴스를 통해 영웅 타입별 공격/스킬 로직 실행

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { eventManager } from '../managers/EventManager';
import {
  EffectSystem,
  CombatSystem,
  ProjectileSystem,
  SecondaryWeaponSystem,
  MagicEffectSystem,
} from '../systems';
import type { Lane } from '../types/GameTypes';
import { Hero, HeroServices, AttackContext } from '../entities/Hero';
import { KnightHero } from '../entities/heroes/KnightHero';
import { ArcherHero } from '../entities/heroes/ArcherHero';
import type { ITarget } from '../services/interfaces';
import { GameModule, CombatController } from '../modules';

// 적 스프라이트 확장 인터페이스
export interface EnemySprite extends Phaser.GameObjects.Sprite {
  enemyType: 'basic' | 'rush' | 'tank' | 'split';
  lane: Lane;
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number;
  atk: number;
  attackRange: number;
  isElite: boolean;
  isAttacking: boolean;
  lastAttackTime: number;
  healthBar: Phaser.GameObjects.Graphics;
  isFrozen: boolean;
  freezeEndTime: number;
  isSlowed: boolean;
  slowEndTime: number;
  burnEffect?: { endTime: number; dps: number; spreadable: boolean };
  hitByProjectiles?: Set<string>;
}

/**
 * BaseGameScene - 공통 게임 로직
 */
export abstract class BaseGameScene extends Phaser.Scene {
  // Core game objects
  protected heroEntity!: Hero;
  protected wallX!: number;
  protected enemies!: Phaser.Physics.Arcade.Group;

  // Hero state
  protected currentLane: Lane = 'mid';
  protected isMovingLane: boolean = false;

  // Combat
  protected lastAttackTime: number = 0;

  // 시스템
  protected effectSystem!: EffectSystem;
  protected combatSystem!: CombatSystem;
  protected projectileSystem!: ProjectileSystem;
  protected secondaryWeaponSystem!: SecondaryWeaponSystem;
  protected magicEffectSystem!: MagicEffectSystem;

  // 모듈
  protected gameModule!: GameModule;
  protected combatController!: CombatController;

  // 증강 상태
  protected gateAuraLastTick: number = 0;

  // Legacy: hero sprite 접근자 (하위 호환)
  protected get hero(): Phaser.GameObjects.Sprite {
    return this.heroEntity?.getSprite();
  }

  constructor(key: string) {
    super({ key });
  }

  /**
   * 시스템 초기화
   */
  protected initializeSystems(): void {
    // EffectSystem
    this.effectSystem = new EffectSystem(this);

    // CombatSystem
    this.combatSystem = new CombatSystem();

    // CombatController
    this.combatController = new CombatController();

    // ProjectileSystem
    this.projectileSystem = new ProjectileSystem(
      this,
      this.effectSystem,
      this.combatSystem,
      {
        onHit: (target, damage, isCrit) => this.onProjectileHit(target as EnemySprite, damage, isCrit),
        findTargetsInRadius: (x, y, radius) => this.findEnemiesInRadius(x, y, radius),
        findTargetsInLane: (lane) => this.findEnemiesInLane(lane),
      }
    );

    // SecondaryWeaponSystem
    this.secondaryWeaponSystem = new SecondaryWeaponSystem(
      this,
      this.effectSystem,
      {
        onHit: (target, damage, isCrit) => this.onProjectileHit(target as EnemySprite, damage, isCrit),
        findNearestEnemy: () => this.findNearestEnemy(),
        findNearestEnemyInLane: () => this.findNearestEnemyInLane(),
        findEnemiesInRange: (x, y, range) => this.findEnemiesInRadius(x, y, range),
      }
    );

    // MagicEffectSystem
    this.magicEffectSystem = new MagicEffectSystem(
      this,
      this.effectSystem,
      {
        onHit: (target, damage, isCrit) => this.onProjectileHit(target as EnemySprite, damage, isCrit),
        onKill: (target) => this.killEnemy(target as EnemySprite),
        findNearestUnchained: (source, chained, maxDist) =>
          this.findNearestUnchainedEnemy(source as EnemySprite, chained, maxDist),
        findEnemiesInRange: (x, y, range) => this.findEnemiesInRadius(x, y, range),
        getAllEnemies: () => this.getAllActiveEnemies(),
        applyTint: (target, color) => (target as EnemySprite).setTint(color),
        clearTint: (target) => (target as EnemySprite).clearTint(),
        applySlow: (target, slowRatio, duration) =>
          this.applySlowToEnemy(target as EnemySprite, slowRatio, duration),
        applyFreeze: (target, duration) =>
          this.applyFreezeToEnemy(target as EnemySprite, duration),
        getHeroPosition: () => ({ x: this.hero.x, y: this.hero.y }),
      }
    );
  }

  /**
   * 배경 생성
   */
  protected createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI Area (top 30%)
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    bg.fillStyle(0x16213e, 0.8);
    bg.fillRect(0, LAYOUT.UI_AREA_PX - 40, GAME_CONFIG.WIDTH, 40);

    // Game Area (bottom 70%)
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Grass texture
    bg.lineStyle(1, 0x2d5a2d, 0.3);
    for (let i = 0; i < GAME_CONFIG.WIDTH; i += 40) {
      for (let j = gameStartY + 20; j < GAME_CONFIG.HEIGHT - 20; j += 30) {
        const offset = (j % 60 === 0) ? 20 : 0;
        bg.lineBetween(i + offset, j, i + offset + 15, j - 8);
        bg.lineBetween(i + offset, j, i + offset + 10, j - 12);
      }
    }

    // Divider line
    bg.lineStyle(3, 0x444466, 0.8);
    bg.lineBetween(0, gameStartY, GAME_CONFIG.WIDTH, gameStartY);
  }

  /**
   * 레인 시각화 생성
   */
  protected createLaneVisuals(): void {
    const graphics = this.add.graphics();
    graphics.setDepth(1);

    graphics.lineStyle(2, 0x555555, 0.5);
    graphics.lineBetween(0, LANES.top.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.top.y + LAYOUT.GAME_AREA_PX / 6);
    graphics.lineBetween(0, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6);
  }

  /**
   * 벽 생성
   */
  protected createWall(): void {
    this.wallX = 50;

    const wall = this.add.graphics();
    wall.setDepth(5);

    // Main wall
    wall.fillStyle(0x8b4513, 1);
    wall.fillRect(0, LAYOUT.GAME_AREA_START_Y, this.wallX, LAYOUT.GAME_AREA_PX);

    // Border
    wall.lineStyle(3, 0x654321, 1);
    wall.strokeRect(0, LAYOUT.GAME_AREA_START_Y, this.wallX, LAYOUT.GAME_AREA_PX);

    // Decorative lines
    wall.lineStyle(2, 0x654321, 0.5);
    for (let y = LAYOUT.GAME_AREA_START_Y + 40; y < GAME_CONFIG.HEIGHT; y += 40) {
      wall.lineBetween(5, y, this.wallX - 5, y);
    }

    // 시스템에 벽 위치 전달
    this.secondaryWeaponSystem.setWallX(this.wallX);
    this.magicEffectSystem.setWallX(this.wallX);
  }

  /**
   * 영웅 생성
   */
  protected createHero(): void {
    const heroX = this.wallX + 60;
    const heroY = LANES[this.currentLane].y;

    // 선택된 영웅 타입 가져오기
    const heroType = gameState.getSelectedHeroType();

    // Hero 인스턴스 생성
    const heroConfig = {
      scene: this,
      x: heroX,
      y: heroY,
      texture: heroType === 'archer' ? 'archer_idle' : 'hero_idle',
      heroType,
    };

    if (heroType === 'archer') {
      this.heroEntity = new ArcherHero(heroConfig);
    } else {
      this.heroEntity = new KnightHero(heroConfig);
    }

    // Scene 서비스 연결
    this.heroEntity.setServices(this.createHeroServices());
    this.heroEntity.setLane(this.currentLane);

    // Register hero entity with GameStateManager for backward compatibility
    gameState.registerHero(this.heroEntity);

    // Idle 애니메이션 재생
    this.heroEntity.playIdle();

    // 보조 무기 시스템에 영웅 참조 전달
    this.secondaryWeaponSystem.setHeroRef(this.hero);

    // GameModule 생성
    this.gameModule = new GameModule({
      state: gameState.getState(),
      hero: this.heroEntity,
      enemies: this.enemies,
      combat: this.combatController,
      effects: this.createHeroServices().effect,
      timer: {
        delayedCall: (delay, cb) => this.time.delayedCall(delay, cb),
        addEvent: (config) => this.time.addEvent(config),
        now: this.time.now,
      },
    });
  }

  /**
   * Hero에게 제공할 서비스 생성 (개별 주입)
   */
  protected createHeroServices(): HeroServices {
    return {
      // 이펙트 서비스
      effect: {
        showSlash: (from: { x: number; y: number }, to: { x: number; y: number }) =>
          this.effectSystem.showSlash(from, to),
        showLightning: (x: number, y: number) =>
          this.effectSystem.showLightning(x, y),
        showDamageNumber: (x: number, y: number, damage: number, isCrit: boolean) =>
          this.effectSystem.showDamageNumber(x, y, damage, isCrit),
        showImpact: (x: number, y: number, config?: { scale?: number; tint?: number }) =>
          this.effectSystem.showImpact(x, y, config),
        showExplosion: (x: number, y: number, radius?: number) =>
          this.effectSystem.showExplosion(x, y, radius),
        darkenBackground: (duration: number) =>
          this.effectSystem.darkenBackground(duration),
        showKnightQEffect: (x: number, y: number, lane: string) =>
          this.effectSystem.showKnightQEffect(x, y, lane),
        showKnightWEffect: (x: number, y: number) =>
          this.effectSystem.showKnightWEffect(x, y),
        showKnightEEffect: (laneY: number) =>
          this.effectSystem.showKnightEEffect(laneY),
        showKnightREffect: () =>
          this.effectSystem.showKnightREffect(),
        showArcherQEffect: (x: number, y: number, targetX?: number, targetY?: number) =>
          this.effectSystem.showArcherQEffect(x, y, targetX, targetY),
        showArcherWEffect: (x: number, y: number) =>
          this.effectSystem.showArcherWEffect(x, y),
        showArcherEEffect: () =>
          this.effectSystem.showArcherEEffect(),
        showArcherREffect: () =>
          this.effectSystem.showArcherREffect(),
      },

      // 피해 서비스
      damage: {
        applyDamage: (target: ITarget, damage: number, isCrit: boolean) =>
          this.applyDirectDamage(target as EnemySprite, damage, isCrit),
        applyMagicEffects: (target: ITarget, damage: number, isCrit: boolean, attackCount: number) =>
          this.magicEffectSystem.applyMagicEffectsOnAttack(target as EnemySprite, damage, isCrit, attackCount),
      },

      // 투사체 서비스
      projectile: {
        fireBasic: (fromX: number, fromY: number, target: ITarget, damage: number, isCrit: boolean) =>
          this.projectileSystem.fireBasic(fromX, fromY, target as EnemySprite, damage, isCrit),
        fireWithAugment: (fromX: number, fromY: number, target: ITarget, lane: Lane, damage: number, isCrit: boolean) =>
          this.projectileSystem.fireWithAugment(fromX, fromY, target as EnemySprite, lane, damage, isCrit),
        createPiercingProjectile: (lane: Lane, damage: number, onHit: (target: ITarget) => void) =>
          this.createPiercingProjectile(lane, damage, onHit),
      },

      // 타겟 서비스
      target: {
        findNearestEnemy: () => this.findNearestEnemy() as ITarget | null,
        findEnemiesInMeleeRange: (range: number) => this.findEnemiesInMeleeRange(range) as ITarget[],
        findEnemiesInLane: (lane: Lane) => this.findEnemiesInLane(lane) as ITarget[],
        getAllEnemies: () => this.getAllActiveEnemies() as ITarget[],
      },

      // 타이머 서비스
      timer: {
        delayedCall: (delay: number, callback: () => void) => this.time.delayedCall(delay, callback),
        addEvent: (config: { delay: number; callback: () => void; loop?: boolean; repeat?: number }) =>
          this.time.addEvent(config),
        now: this.time.now,
      },

      // 성벽 X 좌표 getter
      getWallX: () => this.wallX,
    };
  }

  /**
   * 적 풀 생성
   */
  protected createEnemyPool(): void {
    this.enemies = this.physics.add.group({
      classType: Phaser.GameObjects.Sprite,
      maxSize: 50,
      runChildUpdate: false,
    });
  }

  /**
   * 입력 설정
   */
  protected setupInput(): void {
    // 레인 이동 키보드 (Arrow keys only - WASD conflicts with skills)
    this.input.keyboard?.on('keydown-UP', () => this.moveHeroUp());
    this.input.keyboard?.on('keydown-DOWN', () => this.moveHeroDown());

    // 스킬 키보드 (Q/W/E/R)
    this.input.keyboard?.on('keydown-Q', () => this.useSkillByKey('Q'));
    this.input.keyboard?.on('keydown-W', () => this.useSkillByKey('W'));
    this.input.keyboard?.on('keydown-E', () => this.useSkillByKey('E'));
    this.input.keyboard?.on('keydown-R', () => this.useSkillByKey('R'));

    // 터치/클릭
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < this.hero.y - 30) {
        this.moveHeroUp();
      } else if (pointer.y > this.hero.y + 30) {
        this.moveHeroDown();
      }
    });
  }

  /**
   * 스킬 사용 (키보드 입력)
   */
  protected useSkillByKey(key: 'Q' | 'W' | 'E' | 'R'): void {
    // Check if skill is on cooldown
    const cooldown = gameState.getSkillCooldown(key);
    if (cooldown > 0) {
      console.log(`[Skill] ${key} is on cooldown: ${Math.ceil(cooldown / 1000)}s remaining`);
      return;
    }

    // Emit skill event (UIScene will handle cooldown)
    eventManager.emit('hero:skill_key_pressed', { skillKey: key });
  }

  /**
   * 영웅 위로 이동
   */
  protected moveHeroUp(): void {
    if (this.isMovingLane) return;

    const currentIndex = LANE_ORDER.indexOf(this.currentLane);
    if (currentIndex > 0) {
      this.currentLane = LANE_ORDER[currentIndex - 1];
      this.animateHeroMove();
    }
  }

  /**
   * 영웅 아래로 이동
   */
  protected moveHeroDown(): void {
    if (this.isMovingLane) return;

    const currentIndex = LANE_ORDER.indexOf(this.currentLane);
    if (currentIndex < LANE_ORDER.length - 1) {
      this.currentLane = LANE_ORDER[currentIndex + 1];
      this.animateHeroMove();
    }
  }

  /**
   * 영웅 이동 애니메이션
   */
  protected animateHeroMove(): void {
    this.isMovingLane = true;

    this.tweens.add({
      targets: this.hero,
      y: LANES[this.currentLane].y,
      duration: 150,
      ease: 'Power2',
      onComplete: () => {
        this.isMovingLane = false;
        gameState.setHeroLane(this.currentLane);
      },
    });
  }

  /**
   * 전투 업데이트
   */
  protected updateCombat(time: number): void {
    const attackInterval = this.combatSystem.getAttackInterval();

    if (time - this.lastAttackTime >= attackInterval) {
      const target = this.findNearestEnemyInLane();
      if (target) {
        this.lastAttackTime = time;
        this.attackEnemy(target, time);
      }
    }
  }

  /**
   * 적 공격 - Hero 인스턴스를 통해 영웅 타입별 공격 실행
   */
  protected attackEnemy(enemy: EnemySprite, _time: number): void {
    const result = this.combatSystem.calculateDamage(enemy.hp / enemy.maxHp);
    let damage = result.damage;
    const isCrit = result.isCrit;

    // 처형자 효과
    if (result.isExecute) {
      damage = this.combatSystem.applyExecutioner(damage);
    }

    // 공격 카운터
    const attackResult = this.combatSystem.onAttack();

    // Hero 인스턴스를 통해 공격 실행
    const context: AttackContext = {
      damage,
      isCrit,
      attackCount: attackResult.attackCount,
      triggerLightningBrand: attackResult.triggerLightningBrand,
    };

    this.heroEntity.attack(enemy, context);
  }

  /**
   * 스킬 실행 - Hero 인스턴스를 통해 영웅 타입별 스킬 실행
   */
  protected executeHeroSkill(skillKey: 'Q' | 'W' | 'E' | 'R'): void {
    const heroStats = gameState.getHero();
    this.heroEntity.useSkill(skillKey, heroStats.atk);
  }

  /**
   * 스킬 이펙트 표시 (서브클래스에서 오버라이드 가능)
   */
  protected showSkillEffect(skillKey: string, x: number, y: number, lane?: Lane): void {
    switch (skillKey) {
      case 'knight_q':
        this.effectSystem.showKnightQEffect(x, y, lane || this.currentLane);
        break;
      case 'knight_w':
        this.effectSystem.showKnightWEffect(x, y);
        break;
      case 'knight_e':
        this.effectSystem.showKnightEEffect(y);
        break;
      case 'knight_r':
        this.effectSystem.showKnightREffect();
        break;
      case 'archer_q':
        this.effectSystem.showArcherQEffect(x, y);
        break;
      case 'archer_w':
        this.effectSystem.showArcherWEffect(x, y);
        break;
      case 'archer_e':
        this.effectSystem.showArcherEEffect();
        break;
      case 'archer_r':
        this.effectSystem.showArcherREffect();
        break;
    }
  }

  /**
   * 관통 투사체 생성 (Archer E 스킬용)
   */
  protected createPiercingProjectile(lane: Lane, _damage: number, onHit: (target: ITarget) => void): void {
    const laneY = LANES[lane].y;

    // Create piercing projectile visual
    const projectile = this.add.graphics();
    projectile.fillStyle(0xff6600, 1);
    projectile.fillRect(-20, -3, 40, 6);
    projectile.x = this.hero.x;
    projectile.y = laneY;

    const hitEnemies = new Set<EnemySprite>();

    // Animate projectile across screen
    this.tweens.add({
      targets: projectile,
      x: GAME_CONFIG.WIDTH + 50,
      duration: 800,
      onUpdate: () => {
        // Damage enemies in path
        this.enemies.children.each((child) => {
          const enemy = child as EnemySprite;
          if (enemy.active && enemy.lane === lane &&
              Math.abs(enemy.x - projectile.x) < 30 &&
              !hitEnemies.has(enemy)) {
            hitEnemies.add(enemy);
            onHit(enemy);
          }
          return true;
        });
      },
      onComplete: () => {
        projectile.destroy();
      },
    });
  }

  /**
   * 근접 범위 내 적 찾기 (현재 레인 기준)
   */
  protected findEnemiesInMeleeRange(range: number): EnemySprite[] {
    const allEnemies = this.getAllActiveEnemies();
    return allEnemies.filter((enemy) => {
      if (enemy.lane !== this.currentLane) return false;
      const dist = Math.abs(enemy.x - this.hero.x);
      return dist <= range;
    });
  }

  /**
   * 직접 피해 적용 (투사체 없이)
   */
  protected applyDirectDamage(target: EnemySprite, damage: number, isCrit: boolean): void {
    target.hp -= damage;
    this.effectSystem.showDamageNumber(target.x, target.y - 30, damage, isCrit);
    this.applyHitFeedback(target, isCrit);

    if (target.hp <= 0) {
      this.killEnemy(target);
    }
  }

  /**
   * 보조 무기 업데이트
   */
  protected updateSecondaryWeapons(time: number, delta: number): void {
    // 보조 무기 초기화 (증강 획득 시)
    this.secondaryWeaponSystem.setupAll();

    // 모든 적 가져오기
    const allEnemies = this.getAllActiveEnemies();

    // 보조 무기 업데이트
    this.secondaryWeaponSystem.updateAll(
      time,
      delta,
      allEnemies,
      (fromX, fromY, target, damage, isCrit) => {
        this.projectileSystem.fireBasic(fromX, fromY, target, damage, isCrit);
      },
      (target) => this.applyKnockback(target as EnemySprite)
    );
  }

  /**
   * 마법 효과 업데이트
   */
  protected updateMagicEffects(time: number, delta: number): void {
    this.magicEffectSystem.updateBurnEffects(delta);
    this.magicEffectSystem.updateMeteorShower(time);
    this.gateAuraLastTick = this.magicEffectSystem.updateGateAuraEffects(time, this.gateAuraLastTick);
    this.magicEffectSystem.updateHeroAuraEffects();
  }

  /**
   * 투사체 히트 처리
   */
  protected onProjectileHit(enemy: EnemySprite, damage: number, isCrit: boolean): void {
    if (!enemy.active) return;

    enemy.hp -= damage;
    this.effectSystem.showDamageNumber(enemy.x, enemy.y - 30, damage, isCrit);
    this.applyHitFeedback(enemy, isCrit);

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  /**
   * 피격 피드백
   */
  protected applyHitFeedback(enemy: EnemySprite, isCrit: boolean): void {
    enemy.setTint(0xffffff);

    const knockbackDist = isCrit ? 25 : 12;

    this.tweens.add({
      targets: enemy,
      x: enemy.x + knockbackDist,
      duration: 80,
      ease: 'Power2',
      yoyo: true,
      onComplete: () => {
        if (enemy.active) {
          this.restoreEnemyTint(enemy);
        }
      },
    });

    if (isCrit) {
      this.tweens.add({
        targets: enemy,
        y: enemy.y - 5,
        duration: 50,
        yoyo: true,
        repeat: 2,
      });
    }
  }

  /**
   * 적 틴트 복원
   */
  protected restoreEnemyTint(enemy: EnemySprite): void {
    if (enemy.isFrozen) {
      enemy.setTint(0x00ffff);
    } else if (enemy.isSlowed) {
      enemy.setTint(0x888888);
    } else if (enemy.burnEffect) {
      enemy.setTint(0xff6600);
    } else if (enemy.isElite) {
      enemy.setTint(COLORS.ELITE_TINT);
    } else {
      enemy.clearTint();
    }
  }

  /**
   * 넉백 적용
   */
  protected applyKnockback(enemy: EnemySprite): void {
    this.tweens.add({
      targets: enemy,
      x: enemy.x + 30,
      duration: 100,
      ease: 'Power2',
    });
  }

  /**
   * 슬로우 효과 적용
   */
  protected applySlowToEnemy(enemy: EnemySprite, slowRatio: number, duration: number): void {
    if (enemy.isFrozen) return; // 프리즈 상태면 슬로우 무시

    const currentTime = Date.now();

    if (!enemy.isSlowed) {
      // 새로 슬로우 적용
      enemy.isSlowed = true;
      enemy.speed = enemy.baseSpeed * (1 - slowRatio);
      enemy.setTint(0x888888); // 슬로우 틴트
    }

    // 지속시간 갱신
    enemy.slowEndTime = currentTime + duration;
  }

  /**
   * 동결 효과 적용
   */
  protected applyFreezeToEnemy(enemy: EnemySprite, duration: number): void {
    if (enemy.isFrozen) return; // 이미 동결 상태

    const currentTime = Date.now();

    enemy.isFrozen = true;
    enemy.freezeEndTime = currentTime + duration;
    enemy.speed = 0;
    enemy.setTint(0x00ffff); // 동결 틴트 (시안)
  }

  /**
   * 적 처치 (서브클래스에서 구현)
   */
  protected abstract killEnemy(enemy: EnemySprite): void;

  /**
   * 적 해제
   */
  protected releaseEnemy(enemy: EnemySprite): void {
    enemy.setActive(false);
    enemy.setVisible(false);
    enemy.isFrozen = false;
    enemy.isSlowed = false;
    enemy.freezeEndTime = 0;
    enemy.slowEndTime = 0;
    enemy.isAttacking = false;
    enemy.burnEffect = undefined;
    enemy.clearTint();

    if (enemy.healthBar) {
      enemy.healthBar.clear();
    }

    const body = enemy.body as Phaser.Physics.Arcade.Body;
    if (body) body.enable = false;
  }

  /**
   * 레인에서 가장 가까운 적 찾기
   */
  protected findNearestEnemyInLane(): EnemySprite | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy.lane !== this.currentLane) return true;

      const dist = enemy.x - this.hero.x;
      if (dist > 0 && dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  /**
   * 가장 가까운 적 찾기 (전체)
   */
  protected findNearestEnemy(): EnemySprite | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dist = Phaser.Math.Distance.Between(this.hero.x, this.hero.y, enemy.x, enemy.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  /**
   * 범위 내 적 찾기
   */
  protected findEnemiesInRadius(x: number, y: number, radius: number): EnemySprite[] {
    const result: EnemySprite[] = [];

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dist = Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y);
      if (dist <= radius) {
        result.push(enemy);
      }
      return true;
    });

    return result;
  }

  /**
   * 레인 내 적 찾기
   */
  protected findEnemiesInLane(lane: Lane): EnemySprite[] {
    const result: EnemySprite[] = [];

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy.lane !== lane) return true;
      result.push(enemy);
      return true;
    });

    return result;
  }

  /**
   * 체인되지 않은 가장 가까운 적 찾기
   */
  protected findNearestUnchainedEnemy(
    source: EnemySprite,
    chained: Set<string>,
    maxDist: number
  ): EnemySprite | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = maxDist;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const key = enemy.name || `${enemy.x}_${enemy.y}`;
      if (chained.has(key)) return true;

      const dist = Phaser.Math.Distance.Between(source.x, source.y, enemy.x, enemy.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  /**
   * 모든 활성 적 가져오기
   */
  protected getAllActiveEnemies(): EnemySprite[] {
    const result: EnemySprite[] = [];

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (enemy.active) {
        result.push(enemy);
      }
      return true;
    });

    return result;
  }

  /**
   * 적 스폰 (서브클래스에서 구현)
   */
  protected abstract spawnEnemy(lane: Lane, type: string, isElite: boolean): void;

  /**
   * 적 체력바 업데이트
   */
  protected updateEnemyHealthBar(enemy: EnemySprite): void {
    if (!enemy.healthBar) return;

    enemy.healthBar.clear();

    const barWidth = 40;
    const barHeight = 5;
    const x = enemy.x - barWidth / 2;
    const y = enemy.y - 35;

    // Background
    enemy.healthBar.fillStyle(0x333333, 0.8);
    enemy.healthBar.fillRect(x, y, barWidth, barHeight);

    // Health
    const healthPercent = Math.max(0, enemy.hp / enemy.maxHp);
    const healthColor = enemy.isElite ? COLORS.ELITE_TINT : 0x00ff00;
    enemy.healthBar.fillStyle(healthColor, 1);
    enemy.healthBar.fillRect(x, y, barWidth * healthPercent, barHeight);
  }

  /**
   * 슬로우/프리즈 상태 업데이트
   */
  protected updateEnemyStatusEffects(enemy: EnemySprite, time: number): void {
    // 프리즈 해제
    if (enemy.isFrozen && time > enemy.freezeEndTime) {
      enemy.isFrozen = false;
      enemy.speed = enemy.baseSpeed;
      this.restoreEnemyTint(enemy);
    }

    // 슬로우 해제
    if (enemy.isSlowed && time > enemy.slowEndTime) {
      enemy.isSlowed = false;
      enemy.speed = enemy.baseSpeed;
      this.restoreEnemyTint(enemy);
    }
  }

  /**
   * 시스템 정리
   */
  protected cleanupSystems(): void {
    this.secondaryWeaponSystem.reset();
    this.magicEffectSystem.reset();
    this.combatSystem.reset();
    this.projectileSystem.reset();
  }
}
