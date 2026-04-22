import Phaser from 'phaser';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const WIPE_COLOR = 0x000000;
const DEPTH = 1000;

/**
 * 들쭉날쭉한(zigzag) 경계의 검은 wipe 전환.
 *
 * - coverFromRight: 오른쪽에서부터 검정이 화면을 덮어 → 왼쪽 끝까지 도달하면 onComplete.
 * - revealFromLeft: 화면이 검정으로 덮여있다가, 왼쪽부터 걷히며 오른쪽 끝까지 사라짐.
 *
 * zigzag 경계: 삼각파 패턴으로 위/아래 진동.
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
   * 오른쪽 → 왼쪽. 검정이 화면을 덮어간다. onComplete 시 완전 검정 상태.
   * 이후 scene.start 등을 호출하는 용도.
   */
  coverFromRight(durationMs: number, onComplete: () => void): void {
    this.stopActive();
    const { WIDTH } = GAME_CONFIG;
    this.graphics.setVisible(true);

    const state = { edgeX: WIDTH + STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE };

    this.activeTween = this.scene.tweens.add({
      targets: state,
      edgeX: -STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE,
      duration: durationMs,
      ease: 'Cubic.InOut',
      onUpdate: () => this.redrawCover(state.edgeX),
      onComplete: () => {
        this.redrawCover(state.edgeX);
        onComplete();
      },
    });
  }

  /**
   * 씬 시작 시 검정으로 전부 덮인 상태에서 왼쪽부터 걷어낸다.
   * 완료 시 투명 상태.
   */
  revealFromLeft(durationMs: number): void {
    this.stopActive();
    const { WIDTH } = GAME_CONFIG;
    this.graphics.setVisible(true);

    const state = { edgeX: WIDTH + STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE };

    // 초기: 화면 전체 검정 (edgeX = right)
    this.redrawReveal(state.edgeX);

    this.activeTween = this.scene.tweens.add({
      targets: state,
      edgeX: -STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE,
      duration: durationMs,
      ease: 'Cubic.InOut',
      onUpdate: () => this.redrawReveal(state.edgeX),
      onComplete: () => {
        this.graphics.clear();
        this.graphics.setVisible(false);
      },
    });
  }

  private redrawCover(edgeX: number): void {
    // 오른쪽이 검정, 왼쪽이 투명 — edgeX 왼쪽으로 이동하며 점점 덮임
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const zigzag = this.buildZigzagPath(edgeX);
    this.graphics.clear();
    this.graphics.fillStyle(WIPE_COLOR, 1);
    this.graphics.beginPath();
    // 경로: 상단의 zigzag → 우상단 → 우하단 → 다시 왼쪽으로
    this.graphics.moveTo(zigzag[0].x, zigzag[0].y);
    for (let i = 1; i < zigzag.length; i++) {
      this.graphics.lineTo(zigzag[i].x, zigzag[i].y);
    }
    this.graphics.lineTo(WIDTH + 32, zigzag[zigzag.length - 1].y);
    this.graphics.lineTo(WIDTH + 32, -32);
    this.graphics.lineTo(zigzag[0].x, -32);
    this.graphics.closePath();
    this.graphics.fillPath();
    // safety: ensure whole right covered
    this.graphics.fillRect(Math.ceil(edgeX), 0, WIDTH - Math.ceil(edgeX) + 32, HEIGHT);
  }

  private redrawReveal(edgeX: number): void {
    // revealFromLeft: 처음엔 전체 검정 (edgeX = WIDTH+) → edgeX 왼쪽으로 가며 왼쪽부터 걷힘
    // 실제로 걷히는 영역은 edgeX 왼쪽 → 그래서 "edgeX 우측만 검정" 렌더
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    this.graphics.clear();
    if (edgeX <= -STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE) return;
    const zigzag = this.buildZigzagPath(edgeX);
    this.graphics.fillStyle(WIPE_COLOR, 1);
    this.graphics.beginPath();
    this.graphics.moveTo(zigzag[0].x, zigzag[0].y);
    for (let i = 1; i < zigzag.length; i++) {
      this.graphics.lineTo(zigzag[i].x, zigzag[i].y);
    }
    this.graphics.lineTo(WIDTH + 32, zigzag[zigzag.length - 1].y);
    this.graphics.lineTo(WIDTH + 32, -32);
    this.graphics.lineTo(zigzag[0].x, -32);
    this.graphics.closePath();
    this.graphics.fillPath();
    this.graphics.fillRect(Math.ceil(edgeX), 0, WIDTH - Math.ceil(edgeX) + 32, HEIGHT);
  }

  /**
   * 주어진 x 기준선을 기반으로 zigzag 경계 점들을 반환.
   * 상단(y=-A)부터 하단(y=H+A)까지 세로 주기마다 x 가 ±amplitude 로 진동.
   */
  private buildZigzagPath(centerX: number): Array<{ x: number; y: number }> {
    const { HEIGHT } = GAME_CONFIG;
    const A = STORY_CONSTANTS.WIPE_ZIGZAG_AMPLITUDE;
    const period = STORY_CONSTANTS.WIPE_ZIGZAG_PERIOD;
    const pts: Array<{ x: number; y: number }> = [];
    const startY = -A;
    const endY = HEIGHT + A;
    for (let y = startY; y <= endY; y += period / 2) {
      // 교대로 +A, -A: 삼각파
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
