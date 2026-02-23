// BaseGameScene - GameScene과 PracticeScene의 공통 로직
// 시스템 통합, 영웅/적 관리, 전투 로직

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
  protected hero!: Phaser.GameObjects.Sprite;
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

  // 증강 상태
  protected gateAuraLastTick: number = 0;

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

    // 영웅 타입에 따라 다른 스프라이트 사용
    const idleTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';

    if (this.textures.exists(idleTexture)) {
      this.hero = this.add.sprite(heroX, heroY, idleTexture);
      this.hero.setScale(0.4);
      if (this.anims.exists(idleTexture)) {
        this.hero.play(idleTexture);
      }
    } else {
      this.hero = this.add.sprite(heroX, heroY, 'hero');
      this.hero.setScale(1.5);
    }

    this.hero.setDepth(10);

    // 보조 무기 시스템에 영웅 참조 전달
    this.secondaryWeaponSystem.setHeroRef(this.hero);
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
   * 적 공격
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

    // 영웅 공격 애니메이션
    const heroType = gameState.getSelectedHeroType();
    const attackAnim = heroType === 'archer' ? 'archer_shoot' : 'hero_attack';
    const idleAnim = heroType === 'archer' ? 'archer_idle' : 'hero_idle';

    if (this.anims.exists(attackAnim)) {
      this.hero.play(attackAnim);
      this.hero.once('animationcomplete', () => {
        if (this.anims.exists(idleAnim)) {
          this.hero.play(idleAnim);
        }
      });
    }

    // 투사체 발사
    const hasProjectileAugment = this.projectileSystem.fireWithAugment(
      this.hero.x,
      this.hero.y,
      enemy,
      enemy.lane,
      damage,
      isCrit
    );

    if (!hasProjectileAugment) {
      // 기본 투사체
      this.projectileSystem.fireBasic(this.hero.x, this.hero.y, enemy, damage, isCrit);
    }

    // 마법 효과
    this.magicEffectSystem.applyMagicEffectsOnAttack(enemy, damage, isCrit, attackResult.attackCount);

    // 번개 낙인 트리거
    if (attackResult.triggerLightningBrand) {
      this.effectSystem.showLightning(enemy.x, enemy.y);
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
