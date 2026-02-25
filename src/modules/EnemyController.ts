// EnemyController - 적 관리 로직 분리
// BaseGameScene의 적 탐색/상태 효과 로직을 독립 모듈로 추출

import type { Lane } from '../types/GameTypes';
import type { ITarget, ITimer } from '../services/interfaces';
import type { EnemySprite } from '../scenes/BaseGameScene';
import { COLORS } from '../config/Constants';

export interface EnemyPool {
  children: { each: (fn: (child: unknown) => boolean) => void };
}

export interface EnemyControllerDeps {
  pool: EnemyPool;
  timer: ITimer;
  onKill: (enemy: ITarget) => void;
}

/**
 * EnemyController - 적 관리 전담 컨트롤러
 *
 * 책임:
 * - 적 탐색 (레인/범위/근접 등)
 * - 상태 효과 적용/업데이트 (슬로우/프리즈)
 * - 체력바 업데이트
 */
export class EnemyController {
  private pool: EnemyPool;

  constructor(deps: EnemyControllerDeps) {
    this.pool = deps.pool;
  }

  // =====================================================
  // 적 탐색
  // =====================================================

  /**
   * 가장 가까운 적 찾기 (전체)
   */
  findNearestEnemy(heroX: number, heroY: number): ITarget | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dx = enemy.x - heroX;
      const dy = enemy.y - heroY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  /**
   * 레인에서 가장 가까운 적 찾기
   */
  findNearestEnemyInLane(lane: Lane, heroX: number): ITarget | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy.lane !== lane) return true;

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
   * 근접 범위 내 적 찾기 (현재 레인 기준)
   */
  findEnemiesInMeleeRange(heroX: number, _heroY: number, range: number, lane: Lane): ITarget[] {
    const result: ITarget[] = [];

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy.lane !== lane) return true;

      const dist = Math.abs(enemy.x - heroX);
      if (dist <= range) {
        result.push(enemy);
      }
      return true;
    });

    return result;
  }

  /**
   * 레인 내 적 찾기
   */
  findEnemiesInLane(lane: Lane): ITarget[] {
    const result: ITarget[] = [];

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy.lane !== lane) return true;
      result.push(enemy);
      return true;
    });

    return result;
  }

  /**
   * 범위 내 적 찾기
   */
  findEnemiesInRadius(x: number, y: number, radius: number): ITarget[] {
    const result: ITarget[] = [];

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dx = enemy.x - x;
      const dy = enemy.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius) {
        result.push(enemy);
      }
      return true;
    });

    return result;
  }

  /**
   * 모든 활성 적 가져오기
   */
  getAllActiveEnemies(): ITarget[] {
    const result: ITarget[] = [];

    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (enemy.active) {
        result.push(enemy);
      }
      return true;
    });

    return result;
  }

  // =====================================================
  // 상태 효과
  // =====================================================

  /**
   * 슬로우 효과 적용
   */
  applySlowToEnemy(enemy: ITarget, slowRatio: number, duration: number): void {
    const enemySprite = enemy as EnemySprite;
    if (enemySprite.isFrozen) return; // 프리즈 상태면 슬로우 무시

    const currentTime = Date.now();

    if (!enemySprite.isSlowed) {
      // 새로 슬로우 적용
      enemySprite.isSlowed = true;
      enemySprite.speed = enemySprite.baseSpeed * (1 - slowRatio);
      enemySprite.setTint(0x888888); // 슬로우 틴트
    }

    // 지속시간 갱신
    enemySprite.slowEndTime = currentTime + duration;
  }

  /**
   * 동결 효과 적용
   */
  applyFreezeToEnemy(enemy: ITarget, duration: number): void {
    const enemySprite = enemy as EnemySprite;
    if (enemySprite.isFrozen) return; // 이미 동결 상태

    const currentTime = Date.now();

    enemySprite.isFrozen = true;
    enemySprite.freezeEndTime = currentTime + duration;
    enemySprite.speed = 0;
    enemySprite.setTint(0x00ffff); // 동결 틴트 (시안)
  }

  // =====================================================
  // 업데이트
  // =====================================================

  /**
   * 상태 효과 업데이트 (슬로우/프리즈 해제)
   */
  updateStatusEffects(time: number): void {
    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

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

      return true;
    });
  }

  /**
   * 체력바 업데이트
   */
  updateHealthBars(): void {
    this.pool.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || !enemy.healthBar) return true;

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

      return true;
    });
  }

  // =====================================================
  // 내부 헬퍼
  // =====================================================

  /**
   * 적 틴트 복원
   */
  private restoreEnemyTint(enemy: EnemySprite): void {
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
}
