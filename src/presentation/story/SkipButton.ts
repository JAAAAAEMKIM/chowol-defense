import Phaser from 'phaser';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const BTN_WIDTH = 120;
const BTN_HEIGHT = 48;
const SKIP_LABEL = 'SKIP';
const SKIP_FONT_SIZE = 22;
const SKIP_DEPTH = 50;

export class SkipButton {
  private scene: Phaser.Scene;
  private container?: Phaser.GameObjects.Container;
  private escHandler?: () => void;

  constructor(scene: Phaser.Scene, onSkip: () => void) {
    this.scene = scene;
    this._build(onSkip);
  }

  private _build(onSkip: () => void): void {
    const x = GAME_CONFIG.WIDTH - BTN_WIDTH / 2 - 24;
    const y = 40;

    let bgObj: Phaser.GameObjects.GameObject;

    if (this.scene.textures.exists('ui_btn_sm_1')) {
      const img = this.scene.add.image(0, 0, 'ui_btn_sm_1');
      img.setDisplaySize(BTN_WIDTH, BTN_HEIGHT);
      bgObj = img;
    } else {
      // Graphics fallback — 반투명 흰색 박스 + 테두리
      const g = this.scene.add.graphics();
      g.fillStyle(0xffffff, 0.7);
      g.fillRect(-BTN_WIDTH / 2, -BTN_HEIGHT / 2, BTN_WIDTH, BTN_HEIGHT);
      g.lineStyle(1, 0x333333, 0.8);
      g.strokeRect(-BTN_WIDTH / 2, -BTN_HEIGHT / 2, BTN_WIDTH, BTN_HEIGHT);
      bgObj = g;
    }

    // 터치 타겟: STORY_CONSTANTS.MIN_TOUCH_TARGET(44px) 이상 보장
    const touchW = Math.max(BTN_WIDTH, STORY_CONSTANTS.MIN_TOUCH_TARGET);
    const touchH = Math.max(BTN_HEIGHT, STORY_CONSTANTS.MIN_TOUCH_TARGET);

    // 히트 영역 투명 사각형
    const hitZone = this.scene.add.graphics();
    hitZone.fillStyle(0x000000, 0);
    hitZone.fillRect(-touchW / 2, -touchH / 2, touchW, touchH);
    hitZone.setInteractive(
      new Phaser.Geom.Rectangle(-touchW / 2, -touchH / 2, touchW, touchH),
      Phaser.Geom.Rectangle.Contains
    );
    hitZone.on('pointerdown', onSkip);
    hitZone.on('pointerover', () => { hitZone.setAlpha(0.8); });
    hitZone.on('pointerout', () => { hitZone.setAlpha(1); });

    const label = this.scene.add.text(0, 0, SKIP_LABEL, {
      fontFamily: 'NeoDGM',
      fontSize: `${SKIP_FONT_SIZE}px`,
      color: '#1a1a1a',
      fontStyle: 'bold',
    });
    label.setOrigin(0.5, 0.5);

    this.container = this.scene.add.container(x, y, [bgObj, hitZone, label]);
    this.container.setDepth(SKIP_DEPTH);

    // ESC 키 핸들러
    this.escHandler = onSkip;
    this.scene.input.keyboard?.on('keydown-ESC', this.escHandler);
  }

  destroy(): void {
    if (this.escHandler) {
      this.scene.input.keyboard?.off('keydown-ESC', this.escHandler);
      this.escHandler = undefined;
    }
    this.container?.destroy();
    this.container = undefined;
  }
}
