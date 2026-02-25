// LocationService - 위치/좌표 관련 서비스
// 레인 좌표, 화면 경계, 위치 계산 등

import type { Lane } from '../types/GameTypes';
import { LANES, GAME_CONFIG } from '../config/Constants';

/**
 * 레인 정보
 */
export interface LaneInfo {
  y: number;
  name: Lane;
}

/**
 * LocationService - 위치/좌표 관련 담당
 */
export class LocationService {
  private readonly screenWidth: number;
  private readonly screenHeight: number;

  constructor(screenWidth?: number, screenHeight?: number) {
    this.screenWidth = screenWidth ?? GAME_CONFIG.WIDTH;
    this.screenHeight = screenHeight ?? GAME_CONFIG.HEIGHT;
  }

  /**
   * 레인의 Y 좌표 반환
   */
  getLaneY(lane: Lane): number {
    return LANES[lane].y;
  }

  /**
   * 모든 레인 정보 반환
   */
  getAllLanes(): LaneInfo[] {
    return [
      { y: LANES.top.y, name: 'top' },
      { y: LANES.mid.y, name: 'mid' },
      { y: LANES.bottom.y, name: 'bottom' },
    ];
  }

  /**
   * Y 좌표에서 가장 가까운 레인 찾기
   */
  getNearestLane(y: number): Lane {
    let nearest: Lane = 'mid';
    let minDist = Infinity;

    for (const lane of ['top', 'mid', 'bottom'] as Lane[]) {
      const dist = Math.abs(LANES[lane].y - y);
      if (dist < minDist) {
        minDist = dist;
        nearest = lane;
      }
    }

    return nearest;
  }

  /**
   * 화면 너비
   */
  getScreenWidth(): number {
    return this.screenWidth;
  }

  /**
   * 화면 높이
   */
  getScreenHeight(): number {
    return this.screenHeight;
  }

  /**
   * 화면 중앙 좌표
   */
  getScreenCenter(): { x: number; y: number } {
    return {
      x: this.screenWidth / 2,
      y: this.screenHeight / 2,
    };
  }

  /**
   * 화면 경계 체크
   */
  isOutOfBounds(x: number, y: number, margin: number = 0): boolean {
    return (
      x < -margin ||
      x > this.screenWidth + margin ||
      y < -margin ||
      y > this.screenHeight + margin
    );
  }

  /**
   * X 좌표가 화면 오른쪽 밖인지 체크
   */
  isOffScreenRight(x: number, margin: number = 0): boolean {
    return x > this.screenWidth + margin;
  }

  /**
   * 두 점 사이의 거리
   */
  distance(x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * 두 점 사이의 각도 (라디안)
   */
  angle(x1: number, y1: number, x2: number, y2: number): number {
    return Math.atan2(y2 - y1, x2 - x1);
  }

  /**
   * 선형 보간
   */
  lerp(start: number, end: number, t: number): number {
    return start + (end - start) * t;
  }

  /**
   * 두 점 사이의 위치 보간
   */
  lerpPosition(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    t: number
  ): { x: number; y: number } {
    return {
      x: this.lerp(x1, x2, t),
      y: this.lerp(y1, y2, t),
    };
  }

  /**
   * 곡선 경로 계산 (포물선)
   */
  getArcPosition(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    t: number,
    arcHeight: number = 15
  ): { x: number; y: number } {
    return {
      x: this.lerp(startX, endX, t),
      y: this.lerp(startY, endY, t) - Math.sin(t * Math.PI) * arcHeight,
    };
  }

  /**
   * 사인파 경로 계산
   */
  getSinePosition(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    t: number,
    amplitude: number = 30,
    frequency: number = 2
  ): { x: number; y: number } {
    return {
      x: this.lerp(startX, endX, t),
      y: this.lerp(startY, endY, t) + Math.sin(t * Math.PI * frequency) * amplitude * (1 - t),
    };
  }

  /**
   * 원형 경로 위치 계산
   */
  getCircularPosition(
    centerX: number,
    centerY: number,
    radius: number,
    angle: number
  ): { x: number; y: number } {
    return {
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
    };
  }
}

export default LocationService;
