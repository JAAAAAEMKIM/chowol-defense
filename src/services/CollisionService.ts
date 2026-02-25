// CollisionService - 충돌 감지 서비스
// 투사체-적 충돌, 범위 충돌 등 처리

import type { Lane } from '../types/GameTypes';

/**
 * 충돌 가능한 타겟 인터페이스
 */
export interface Collidable {
  x: number;
  y: number;
  active: boolean;
  lane?: Lane;
}

/**
 * 충돌 결과
 */
export interface CollisionResult<T extends Collidable> {
  target: T;
  distance: number;
}

/**
 * CollisionService - 충돌 감지 담당
 */
export class CollisionService {
  /**
   * 점과 타겟 간 거리 계산
   */
  distance(x: number, y: number, target: Collidable): number {
    const dx = target.x - x;
    const dy = target.y - y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * 원형 충돌 감지 (점 vs 타겟)
   */
  checkCircleCollision(
    x: number,
    y: number,
    radius: number,
    target: Collidable
  ): boolean {
    if (!target.active) return false;
    return this.distance(x, y, target) <= radius;
  }

  /**
   * 반경 내 타겟 찾기
   */
  findInRadius<T extends Collidable>(
    x: number,
    y: number,
    radius: number,
    targets: T[]
  ): CollisionResult<T>[] {
    return targets
      .filter(t => t.active && this.checkCircleCollision(x, y, radius, t))
      .map(t => ({ target: t, distance: this.distance(x, y, t) }))
      .sort((a, b) => a.distance - b.distance);
  }

  /**
   * 가장 가까운 타겟 찾기
   */
  findNearest<T extends Collidable>(
    x: number,
    y: number,
    targets: T[]
  ): T | null {
    let nearest: T | null = null;
    let minDist = Infinity;

    for (const target of targets) {
      if (!target.active) continue;
      const dist = this.distance(x, y, target);
      if (dist < minDist) {
        minDist = dist;
        nearest = target;
      }
    }

    return nearest;
  }

  /**
   * 특정 레인의 타겟 필터
   */
  filterByLane<T extends Collidable>(
    targets: T[],
    lane: Lane
  ): T[] {
    return targets.filter(t => t.active && t.lane === lane);
  }

  /**
   * 레인 범위 내 타겟 찾기 (X축 기준, 영웅보다 오른쪽)
   */
  findInLaneRange<T extends Collidable>(
    x: number,
    targets: T[]
  ): T[] {
    return targets.filter(t => {
      if (!t.active) return false;
      return t.x > x; // 영웅보다 오른쪽에 있는 적만
    });
  }

  /**
   * 근접 범위 내 타겟 찾기 (영웅 기준)
   */
  findInMeleeRange<T extends Collidable>(
    heroX: number,
    heroY: number,
    range: number,
    targets: T[]
  ): T[] {
    return targets.filter(t => {
      if (!t.active) return false;
      const dist = this.distance(heroX, heroY, t);
      return dist <= range;
    });
  }

  /**
   * 투사체 경로 상의 충돌 체크 (레이캐스트)
   */
  raycast<T extends Collidable>(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    radius: number,
    targets: T[]
  ): CollisionResult<T>[] {
    const results: CollisionResult<T>[] = [];
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.sqrt(dx * dx + dy * dy);

    for (const target of targets) {
      if (!target.active) continue;

      // 점에서 선분까지의 거리 계산
      const t = Math.max(
        0,
        Math.min(
          1,
          ((target.x - startX) * dx + (target.y - startY) * dy) / (length * length)
        )
      );

      const closestX = startX + t * dx;
      const closestY = startY + t * dy;
      const dist = this.distance(closestX, closestY, target);

      if (dist <= radius) {
        results.push({
          target,
          distance: Math.sqrt(
            (closestX - startX) ** 2 + (closestY - startY) ** 2
          ),
        });
      }
    }

    return results.sort((a, b) => a.distance - b.distance);
  }
}

export default CollisionService;
