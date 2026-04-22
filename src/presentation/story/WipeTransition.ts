import Phaser from 'phaser';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const WIPE_COLOR = 0x000000;
const DEPTH = 1000;

/**
 * 들쭉날쭉(zigzag) 경계의 검은 wipe 전환.
 *
 * 내부 모델:
 * - `edgeX` = 검정 커튼의 **왼쪽 경계 x 좌표**.
 * - 커튼은 `[edgeX, WIDTH + buffer]` 영역을 덮는다.
 * - edgeX 가 작아질수록 더 많이 덮고, 커질수록 걷어진다.
 *
 * - coverFromRight: edgeX 를 WIDTH+A → -A 로 → 점점 덮인다 → onComplete 후 전체 검정.
 * - revealFromLeft: edgeX 를 -A → WIDTH+A 로 → 점점 걷힌다 → onComplete 후 투명.
 */
export class WipeTransition {
  private scene: Phaser.Scene;
  private graphics: Phaser.GameObjects.Graphics;
  private activeTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(DEPTH);
    this.graphics.setVisible(false);
  }

  /**
   * 오른쪽에서 왼쪽으로 커튼이 덮는다. 완료 후 전체 검정.
   * onComplete: 완료 시점 콜백 (보통 scene.start 호출).
   */
  coverFromRight(durationMs: number, onComplete?: () => void): void {
    this.stopActive();
    this.graphics.setVisible(true);
    const A = STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE;

    const state = { edgeX: GAME_CONFIG.WIDTH + A };
    this.redraw(state.edgeX);

    this.activeTween = this.scene.tweens.add({
      targets: state,
      edgeX: -A,
      duration: durationMs,
      ease: 'Cubic.InOut',
      onUpdate: () => this.redraw(state.edgeX),
      onComplete: () => {
        this.redraw(-A);
        onComplete?.();
      },
    });
  }

  /**
   * 씬 시작 시 전체 검정에서 왼쪽→오른쪽으로 걷어낸다. 완료 후 투명.
   * onComplete: 걷힘 완료 후 UI 렌더 등에 사용.
   */
  revealFromLeft(durationMs: number, onComplete?: () => void): void {
    this.stopActive();
    this.graphics.setVisible(true);
    const A = STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE;

    const state = { edgeX: -A };
    this.redraw(state.edgeX);

    this.activeTween = this.scene.tweens.add({
      targets: state,
      edgeX: GAME_CONFIG.WIDTH + A,
      duration: durationMs,
      ease: 'Cubic.InOut',
      onUpdate: () => this.redraw(state.edgeX),
      onComplete: () => {
        this.graphics.clear();
        this.graphics.setVisible(false);
        onComplete?.();
      },
    });
  }

  /**
   * edgeX 기준으로 오른쪽 영역(edgeX ~ WIDTH+buffer)을 검정으로 칠한다.
   * 경계는 zigzag. zigzag 꼭짓점 사이의 삼각형 영역은 약간 부족할 수 있어
   * `fillRect(edgeX, 0, ...)` 로 내부 안전망 채움.
   */
  private redraw(edgeX: number): void {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    this.graphics.clear();
    const A = STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE;
    if (edgeX >= WIDTH + A) {
      // 완전 걷힘 상태 — 아무것도 그리지 않음
      return;
    }
    const zigzag = this.buildZigzagPath(edgeX);
    this.graphics.fillStyle(WIPE_COLOR, 1);

    // 경로: 지그재그 상단 → 우상단 → 우하단 → 지그재그 하단 → 닫기
    this.graphics.beginPath();
    this.graphics.moveTo(zigzag[0].x, zigzag[0].y);
    for (let i = 1; i < zigzag.length; i++) {
      this.graphics.lineTo(zigzag[i].x, zigzag[i].y);
    }
    this.graphics.lineTo(WIDTH + 64, zigzag[zigzag.length - 1].y);
    this.graphics.lineTo(WIDTH + 64, -64);
    this.graphics.lineTo(zigzag[0].x, -64);
    this.graphics.closePath();
    this.graphics.fillPath();

    // 안전망: zigzag 경계의 오른쪽 안쪽을 확실히 채움
    const safeX = Math.ceil(edgeX) + A;
    if (safeX < WIDTH + 64) {
      this.graphics.fillRect(safeX, -32, WIDTH + 96 - safeX, HEIGHT + 64);
    }
  }

  /**
   * 세로를 따라 zigzag 점들(삼각파) 반환.
   * y = -A..HEIGHT+A 범위를 period/2 간격으로 샘플링, x 는 ±A 교대.
   */
  private buildZigzagPath(centerX: number): Array<{ x: number; y: number }> {
    const { HEIGHT } = GAME_CONFIG;
    const A = STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE;
    const period = STORY_CONSTANTS.WIPE_ZIGZAG_PERIOD;
    const pts: Array<{ x: number; y: number }> = [];
    const startY = -A - 32;
    const endY = HEIGHT + A + 32;
    for (let y = startY; y <= endY; y += period / 2) {
      const halfPeriodIndex = Math.floor((y - startY) / (period / 2));
      const offset = halfPeriodIndex % 2 === 0 ? A : -A;
      pts.push({ x: centerX + offset, y });
    }
    return pts;
  }

  private stopActive(): void {
    if (this.activeTween) {
      this.activeTween.stop();
      this.activeTween = undefined;
    }
  }

  destroy(): void {
    this.stopActive();
    this.graphics.destroy();
  }
}
