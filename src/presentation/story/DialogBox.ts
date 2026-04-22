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

type Slot = 0 | 1;

/**
 * 하단 40% 대화 상자. 포켓몬 골드 스타일.
 * 두 개의 슬롯(위/아래) 에 라인을 교대로 렌더링:
 *   lineIndex 0 → slot 0 (위)
 *   lineIndex 1 → slot 1 (아래)
 *   lineIndex 2 → slot 0 (두 슬롯 초기화 후 다시 위)
 *
 * `beginLineInSlot(0, line)` 은 두 슬롯 모두 초기화.
 * `beginLineInSlot(1, line)` 은 slot 0 유지 후 slot 1 초기화.
 */
export class DialogBox {
  private scene: Phaser.Scene;
  private background: Phaser.GameObjects.Graphics;
  private slotTexts: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  private indicator: Phaser.GameObjects.Text;
  private indicatorTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // 배경: Graphics fallback (종이 베이지 + 테두리)
    this.background = scene.add.graphics();
    this.background.fillStyle(BOX_COLOR, 1);
    this.background.fillRoundedRect(0, BOX_Y, GAME_CONFIG.WIDTH, BOX_HEIGHT, BORDER_RADIUS);
    this.background.lineStyle(2, BOX_BORDER_COLOR, 1);
    this.background.strokeRoundedRect(0, BOX_Y, GAME_CONFIG.WIDTH, BOX_HEIGHT, BORDER_RADIUS);

    const slotHeight = STORY_CONSTANTS.FONT_SIZE + STORY_CONSTANTS.SLOT_VERTICAL_GAP;
    // Slot 0: 위쪽
    const slot0 = scene.add.text(
      PADDING,
      BOX_Y + PADDING,
      '',
      this.buildTextStyle('narration'),
    );
    // Slot 1: 아래쪽
    const slot1 = scene.add.text(
      PADDING,
      BOX_Y + PADDING + slotHeight,
      '',
      this.buildTextStyle('narration'),
    );
    this.slotTexts = [slot0, slot1];

    // ▼ 인디케이터 (우하단)
    this.indicator = scene.add.text(
      GAME_CONFIG.WIDTH - PADDING,
      GAME_CONFIG.HEIGHT - PADDING,
      '▼',
      {
        fontFamily: 'NeoDGM',
        fontSize: `${STORY_CONSTANTS.FONT_SIZE}px`,
        color: STORY_CONSTANTS.COLOR_NARRATION,
      },
    );
    this.indicator.setOrigin(1, 1);
    this.indicator.setAlpha(0);

    // 초기엔 숨김 상태 (wipe 리빌 후 첫 render 에서 show 호출로 드러남)
    this.hide();
  }

  private buildTextStyle(style: StoryLine['style']): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: 'NeoDGM',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE}px`,
      color: this.getColorForStyle(style),
      fontStyle: this.getFontStyleForStyle(style),
      wordWrap: { width: GAME_CONFIG.WIDTH - PADDING * 2 },
      lineSpacing: STORY_CONSTANTS.LINE_SPACING,
    };
  }

  /**
   * 새 라인을 해당 슬롯에 세팅.
   * slot === 0 이면 **두 슬롯 모두 초기화** 후 slot 0 활성화 (pair 시작).
   * slot === 1 이면 slot 0 유지, slot 1 만 초기화.
   */
  beginLineInSlot(slot: Slot, line: StoryLine): void {
    this.hideContinueIndicator();
    if (slot === 0) {
      this.slotTexts[0].setText('');
      this.slotTexts[1].setText('');
    } else {
      this.slotTexts[1].setText('');
    }
    // 해당 슬롯 스타일 적용
    const target = this.slotTexts[slot];
    target.setColor(this.getColorForStyle(line.style));
    target.setFontStyle(this.getFontStyleForStyle(line.style));
  }

  /** 해당 슬롯의 가시 텍스트 업데이트 (타자기 효과) */
  setTextInSlot(slot: Slot, visibleText: string): void {
    this.slotTexts[slot].setText(visibleText);
  }

  showContinueIndicator(): void {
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

  show(): void {
    this.background.setVisible(true);
    this.slotTexts[0].setVisible(true);
    this.slotTexts[1].setVisible(true);
  }

  hide(): void {
    this.hideContinueIndicator();
    this.background.setVisible(false);
    this.slotTexts[0].setVisible(false);
    this.slotTexts[1].setVisible(false);
  }

  destroy(): void {
    if (this.indicatorTween) {
      this.indicatorTween.stop();
      this.indicatorTween = undefined;
    }
    this.background.destroy();
    this.slotTexts[0].destroy();
    this.slotTexts[1].destroy();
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
