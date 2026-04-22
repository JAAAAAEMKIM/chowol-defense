import Phaser from 'phaser';
import type { ChoiceOption } from '../../domain/story/StoryNode';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const BOX_W = 360;
const BOX_H = 180;
const BOX_X = GAME_CONFIG.WIDTH - BOX_W - 40;
const BOX_Y = GAME_CONFIG.HEIGHT * 0.35;
const PAD = 32;
const CURSOR_OFFSET_X = 10;

export class ChoiceBox {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private background: Phaser.GameObjects.Graphics;
  private optionTexts: Phaser.GameObjects.Text[] = [];
  private cursorText: Phaser.GameObjects.Text;
  private cursorTween: Phaser.Tweens.Tween | null = null;
  private clickHandler: ((key: 'Y' | 'N') => void) | null = null;
  private options: readonly ChoiceOption[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.container = scene.add.container(BOX_X, BOX_Y);
    this.container.setVisible(false);
    this.container.setDepth(100);

    // 배경 — Graphics fallback (paper_regular 이미지 scale 불안정)
    this.background = scene.add.graphics();
    this.drawBackground();
    this.container.add(this.background);

    // ▶ 커서 텍스트
    this.cursorText = scene.add.text(0, 0, '▶', {
      fontFamily: 'NeoDGM, monospace',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE}px`,
      color: STORY_CONSTANTS.COLOR_NARRATION,
    });
    this.cursorText.setOrigin(0, 0.5);
    this.container.add(this.cursorText);
  }

  private drawBackground(): void {
    this.background.clear();
    // 그림자 (살짝 오프셋)
    this.background.fillStyle(0x000000, 0.15);
    this.background.fillRoundedRect(3, 3, BOX_W, BOX_H, 6);
    // 본체 배경
    this.background.fillStyle(0xf5ecd7, 1);
    this.background.fillRoundedRect(0, 0, BOX_W, BOX_H, 6);
    // 테두리
    this.background.lineStyle(2, 0x8b6f47, 1);
    this.background.strokeRoundedRect(0, 0, BOX_W, BOX_H, 6);
  }

  /** 옵션 목록으로 보이기 시작. cursorIndex 0부터 */
  show(options: readonly ChoiceOption[]): void {
    this.options = options;

    // 기존 옵션 텍스트 제거
    this.optionTexts.forEach(t => t.destroy());
    this.optionTexts = [];

    const lineHeight = STORY_CONSTANTS.FONT_SIZE + STORY_CONSTANTS.LINE_SPACING;
    const totalH = options.length * lineHeight;
    const startY = (BOX_H - totalH) / 2 + STORY_CONSTANTS.FONT_SIZE / 2;

    options.forEach((opt, i) => {
      const y = startY + i * lineHeight;
      // 옵션 텍스트 (커서 너비만큼 들여쓰기)
      const labelX = PAD + STORY_CONSTANTS.FONT_SIZE + 4;
      const txt = this.scene.add.text(labelX, y, opt.label, {
        fontFamily: 'NeoDGM, monospace',
        fontSize: `${STORY_CONSTANTS.FONT_SIZE}px`,
        color: STORY_CONSTANTS.COLOR_NARRATION,
      });
      txt.setOrigin(0, 0.5);
      txt.setInteractive({ useHandCursor: true });

      // hover → 커서 이동
      txt.on('pointerover', () => {
        this.setCursor(i);
      });

      // 클릭 → 콜백 전달
      txt.on('pointerdown', () => {
        this.setCursor(i);
        if (this.clickHandler) {
          this.clickHandler(opt.key);
        }
      });

      this.container.add(txt);
      this.optionTexts.push(txt);
    });

    // 커서 초기 위치
    this._moveCursorToIndex(0);
    this._startCursorBlink();

    this.container.setVisible(true);
  }

  /** 커서 위치 업데이트 */
  setCursor(index: number): void {
    if (index < 0 || index >= this.options.length) return;
    this._moveCursorToIndex(index);
  }

  /** 옵션 클릭 콜백 등록 */
  onOptionClick(cb: (key: 'Y' | 'N') => void): void {
    this.clickHandler = cb;
  }

  /** 숨김 */
  hide(): void {
    this._stopCursorBlink();
    this.container.setVisible(false);
  }

  /** 제거 */
  destroy(): void {
    this._stopCursorBlink();
    this.optionTexts.forEach(t => t.destroy());
    this.optionTexts = [];
    this.container.destroy();
  }

  // --- private helpers ---

  private _moveCursorToIndex(index: number): void {
    if (this.optionTexts.length === 0) return;
    const lineHeight = STORY_CONSTANTS.FONT_SIZE + STORY_CONSTANTS.LINE_SPACING;
    const totalH = this.options.length * lineHeight;
    const startY = (BOX_H - totalH) / 2 + STORY_CONSTANTS.FONT_SIZE / 2;
    const y = startY + index * lineHeight;
    this.cursorText.setPosition(PAD - CURSOR_OFFSET_X, y);
  }

  private _startCursorBlink(): void {
    this._stopCursorBlink();
    this.cursorText.setAlpha(1);
    this.cursorTween = this.scene.tweens.add({
      targets: this.cursorText,
      alpha: 0,
      duration: STORY_CONSTANTS.INDICATOR_BLINK_MS / 2,
      yoyo: true,
      repeat: -1,
    });
  }

  private _stopCursorBlink(): void {
    if (this.cursorTween) {
      this.cursorTween.stop();
      this.cursorTween = null;
    }
    this.cursorText.setAlpha(1);
  }
}
