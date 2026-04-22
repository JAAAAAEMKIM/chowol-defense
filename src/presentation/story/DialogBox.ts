import Phaser from 'phaser';
import type { StoryLine } from '../../domain/story/StoryNode';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const PADDING = STORY_CONSTANTS.DIALOG_PADDING;
const BOX_HEIGHT = Math.floor(GAME_CONFIG.HEIGHT * STORY_CONSTANTS.DIALOG_HEIGHT_RATIO);
const BOX_Y = GAME_CONFIG.HEIGHT - BOX_HEIGHT;
const BOX_COLOR = 0xf5ecd7;
const BOX_BORDER_COLOR = 0x8b6f47;
const BORDER_RADIUS = 8;

export class DialogBox {
  private scene: Phaser.Scene;
  private background: Phaser.GameObjects.Graphics;
  private textObject: Phaser.GameObjects.Text;
  private indicator: Phaser.GameObjects.Text;
  private indicatorTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // 배경: Graphics fallback (종이 느낌 베이지 + 테두리)
    this.background = scene.add.graphics();
    this.background.fillStyle(BOX_COLOR, 1);
    this.background.fillRoundedRect(0, BOX_Y, GAME_CONFIG.WIDTH, BOX_HEIGHT, BORDER_RADIUS);
    this.background.lineStyle(2, BOX_BORDER_COLOR, 1);
    this.background.strokeRoundedRect(0, BOX_Y, GAME_CONFIG.WIDTH, BOX_HEIGHT, BORDER_RADIUS);

    // 텍스트 오브젝트 (재사용 — 한 번만 생성)
    this.textObject = scene.add.text(
      PADDING,
      BOX_Y + PADDING,
      '',
      {
        fontFamily: 'NeoDGM',
        fontSize: STORY_CONSTANTS.FONT_SIZE,
        color: STORY_CONSTANTS.COLOR_NARRATION,
        fontStyle: 'normal',
        wordWrap: { width: GAME_CONFIG.WIDTH - PADDING * 2 },
        lineSpacing: STORY_CONSTANTS.LINE_SPACING,
      }
    );

    // ▼ 인디케이터 (우하단)
    this.indicator = scene.add.text(
      GAME_CONFIG.WIDTH - PADDING,
      GAME_CONFIG.HEIGHT - PADDING,
      '▼',
      {
        fontFamily: 'NeoDGM',
        fontSize: STORY_CONSTANTS.FONT_SIZE,
        color: STORY_CONSTANTS.COLOR_NARRATION,
      }
    );
    this.indicator.setOrigin(1, 1);
    this.indicator.setAlpha(0);
  }

  beginLine(line: StoryLine): void {
    // 인디케이터 숨기기
    this.hideContinueIndicator();

    // 텍스트 비우기
    this.textObject.setText('');

    // style 별 색상/굵기 적용
    this.textObject.setColor(this.getColorForStyle(line.style));
    this.textObject.setFontStyle(this.getFontStyleForStyle(line.style));
  }

  renderVisibleText(visibleText: string): void {
    this.textObject.setText(visibleText);
  }

  showContinueIndicator(): void {
    // 기존 tween 정리
    if (this.indicatorTween) {
      this.indicatorTween.stop();
      this.indicatorTween = undefined;
    }

    this.indicator.setAlpha(1);
    this.indicatorTween = this.scene.tweens.add({
      targets: this.indicator,
      alpha: 0,
      duration: STORY_CONSTANTS.INDICATOR_BLINK_MS,
      yoyo: true,
      repeat: -1,
    });
  }

  hideContinueIndicator(): void {
    if (this.indicatorTween) {
      this.indicatorTween.stop();
      this.indicatorTween = undefined;
    }
    this.indicator.setAlpha(0);
  }

  /** 대화상자 전체 표시 (배경/텍스트) */
  show(): void {
    this.background.setVisible(true);
    this.textObject.setVisible(true);
  }

  /** 대화상자 전체 숨김 (objective 등에서 시각적 간섭 방지). indicator 도 같이 꺼짐 */
  hide(): void {
    this.hideContinueIndicator();
    this.background.setVisible(false);
    this.textObject.setVisible(false);
  }

  destroy(): void {
    if (this.indicatorTween) {
      this.indicatorTween.stop();
      this.indicatorTween = undefined;
    }
    this.background.destroy();
    this.textObject.destroy();
    this.indicator.destroy();
  }

  private getColorForStyle(style: StoryLine['style']): string {
    switch (style) {
      case 'speech':
        return STORY_CONSTANTS.COLOR_SPEECH;
      case 'thought':
        return STORY_CONSTANTS.COLOR_THOUGHT;
      case 'narration':
        return STORY_CONSTANTS.COLOR_NARRATION;
    }
  }

  private getFontStyleForStyle(style: StoryLine['style']): string {
    switch (style) {
      case 'speech':
        return 'bold';
      case 'thought':
        return 'normal';
      case 'narration':
        return 'normal';
    }
  }
}
