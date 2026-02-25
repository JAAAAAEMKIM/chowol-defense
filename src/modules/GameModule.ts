// GameModule - 게임 흐름 로직을 담당하는 모듈
// BaseGameScene에서 분리된 게임 로직

import type { GameState, Lane } from '../types/GameTypes';
import type { Hero, AttackContext } from '../entities/Hero';
import type { IEffectService, ITimer, ITarget } from '../services/interfaces';
import type { CombatController } from './CombatController';

/**
 * 적 풀 인터페이스 (Phaser Group 추상화)
 */
export interface EnemyPool {
  children: {
    each(callback: (child: unknown) => boolean): void;
  };
}

/**
 * GameModule 의존성
 */
export interface GameModuleDeps {
  state: GameState;
  hero: Hero;
  enemies: EnemyPool;
  combat: CombatController;
  effects: IEffectService;
  timer: ITimer;
}

/**
 * GameModule - 게임 흐름 로직 관리
 */
export class GameModule {
  private deps: GameModuleDeps;
  private lastAttackTime: number = 0;
  private currentLane: Lane = 'mid';

  constructor(deps: GameModuleDeps) {
    this.deps = deps;
  }

  /**
   * 현재 레인 설정
   */
  setCurrentLane(lane: Lane): void {
    this.currentLane = lane;
  }

  /**
   * 현재 레인 가져오기
   */
  getCurrentLane(): Lane {
    return this.currentLane;
  }

  /**
   * 게임 업데이트 (매 프레임 호출)
   */
  update(time: number, _delta: number): void {
    this.updateCombat(time);
  }

  /**
   * 전투 업데이트
   */
  private updateCombat(time: number): void {
    const attackInterval = this.deps.combat.getAttackInterval();

    if (time - this.lastAttackTime >= attackInterval) {
      const target = this.findNearestEnemyInLane();
      if (target) {
        this.lastAttackTime = time;
        this.attackEnemy(target);
      }
    }
  }

  /**
   * 적 공격
   */
  attackEnemy(enemy: ITarget): void {
    const result = this.deps.combat.calculateDamage(enemy.hp / enemy.maxHp);
    let damage = result.damage;
    const isCrit = result.isCrit;

    // 처형자 효과
    if (result.isExecute) {
      damage = this.deps.combat.applyExecutioner(damage);
    }

    // 공격 카운터
    const attackResult = this.deps.combat.onAttack();

    // Hero 인스턴스를 통해 공격 실행
    const context: AttackContext = {
      damage,
      isCrit,
      attackCount: attackResult.attackCount,
      triggerLightningBrand: attackResult.triggerLightningBrand,
    };

    this.deps.hero.attack(enemy, context);
  }

  /**
   * 스킬 실행
   */
  executeSkill(skillKey: 'Q' | 'W' | 'E' | 'R'): void {
    const heroStats = this.deps.hero.getStats();
    this.deps.hero.useSkill(skillKey, heroStats.atk);
  }

  /**
   * 레인에서 가장 가까운 적 찾기
   */
  private findNearestEnemyInLane(): ITarget | null {
    let nearest: ITarget | null = null;
    let nearestDist = Infinity;

    const heroX = this.deps.hero.x;

    this.deps.enemies.children.each((child) => {
      const enemy = child as ITarget;
      if (!enemy.active || enemy.lane !== this.currentLane) return true;

      const dist = enemy.x - heroX;
      if (dist > 0 && dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  /**
   * 상태 초기화
   */
  reset(): void {
    this.lastAttackTime = 0;
  }
}
