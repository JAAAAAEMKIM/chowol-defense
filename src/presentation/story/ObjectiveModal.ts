import Phaser from 'phaser';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const CARD_WIDTH = 600;
const CARD_HEIGHT = 350;
const CARD_BG_COLOR = 0xfdf6e3;
const CARD_BORDER_COLOR = 0x6b4f2a;
const CARD_BORDER_THICKNESS = 4;
const OVERLAY_ALPHA = 0.6;
const TITLE_COLOR = '#d4a642';
const CONFIRM_BTN_LABEL = '확인';

export class ObjectiveModal {
  private scene: Phaser.Scene;
  private container?: Phaser.GameObjects.Container;
  private overlay?: Phaser.GameObjects.Graphics;
  private enterKeyHandler?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  show(title: string, body: string, onConfirm: () => void): void {
    this.hide();

    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;

    // 반투명 오버레이
    this.overlay = this.scene.add.graphics();
    this.overlay.fillStyle(0x000000, OVERLAY_ALPHA);
    this.overlay.fillRect(0, 0, WIDTH, HEIGHT);
    this.overlay.setDepth(100);

    // 중앙 카드 배경: Graphics 만 사용
    // (paper_special 이미지는 코너 장식만 있는 9-slice 라 setDisplaySize 시
    // 중앙이 비고 코너가 타일링되어 깨져보임. 순수 Graphics 가 안정적.)
    const cardGraphics = this.scene.add.graphics();
    cardGraphics.fillStyle(CARD_BG_COLOR, 1);
    cardGraphics.fillRoundedRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 12);
    cardGraphics.lineStyle(CARD_BORDER_THICKNESS, CARD_BORDER_COLOR, 1);
    cardGraphics.strokeRoundedRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 12);
    const cardBg: Phaser.GameObjects.GameObject = cardGraphics;

    // 타이틀 텍스트
    const titleText = this.scene.add.text(0, -CARD_HEIGHT / 2 + 48, title, {
      fontFamily: 'NeoDGM',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE_OBJECTIVE_TITLE}px`,
      color: TITLE_COLOR,
      fontStyle: 'bold',
      align: 'center',
    });
    titleText.setOrigin(0.5, 0);

    // 본문 텍스트 (줄바꿈 처리)
    const bodyText = this.scene.add.text(0, -CARD_HEIGHT / 2 + 48 + 50, body, {
      fontFamily: 'NeoDGM',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE_OBJECTIVE_BODY}px`,
      color: STORY_CONSTANTS.COLOR_NARRATION,
      align: 'center',
      wordWrap: { width: CARD_WIDTH - 64 },
    });
    bodyText.setOrigin(0.5, 0);

    // 확인 버튼 (ui_btn_2 또는 Graphics fallback)
    const confirmBtn = this._buildConfirmButton(onConfirm);

    // 컨테이너로 묶기
    const children: Phaser.GameObjects.GameObject[] = [cardBg, titleText, bodyText, ...confirmBtn.children];
    this.container = this.scene.add.container(cx, cy, children);
    this.container.setDepth(101);

    // Enter 키 핸들러
    this.enterKeyHandler = () => { this._confirm(onConfirm); };
    this.scene.input.keyboard?.on('keydown-ENTER', this.enterKeyHandler);
  }

  private _buildConfirmButton(onConfirm: () => void): { children: Phaser.GameObjects.GameObject[] } {
    const btnY = CARD_HEIGHT / 2 - 56;
    const btnW = 120;
    const btnH = 44;

    if (this.scene.textures.exists('ui_btn_2')) {
      const img = this.scene.add.image(0, btnY, 'ui_btn_2');
      img.setDisplaySize(btnW, btnH);
      img.setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => { this._confirm(onConfirm); });

      const label = this.scene.add.text(0, btnY, CONFIRM_BTN_LABEL, {
        fontFamily: 'NeoDGM',
        fontSize: '18px',
        color: '#1a1a1a',
      });
      label.setOrigin(0.5, 0.5);
      label.setInteractive();
      label.on('pointerdown', () => { this._confirm(onConfirm); });

      return { children: [img, label] };
    }

    // Graphics fallback 버튼
    const bg = this.scene.add.graphics();
    bg.fillStyle(0xd4a642, 1);
    bg.fillRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 8);
    bg.lineStyle(2, 0x6b4f2a, 1);
    bg.strokeRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 8);
    bg.setInteractive(
      new Phaser.Geom.Rectangle(-btnW / 2, btnY - btnH / 2, btnW, btnH),
      Phaser.Geom.Rectangle.Contains
    );
    bg.on('pointerdown', () => { this._confirm(onConfirm); });

    const label = this.scene.add.text(0, btnY, CONFIRM_BTN_LABEL, {
      fontFamily: 'NeoDGM',
      fontSize: '18px',
      color: '#1a1a1a',
    });
    label.setOrigin(0.5, 0.5);

    return { children: [bg, label] };
  }

  private _confirm(onConfirm: () => void): void {
    onConfirm();
  }

  hide(): void {
    if (this.enterKeyHandler) {
      this.scene.input.keyboard?.off('keydown-ENTER', this.enterKeyHandler);
      this.enterKeyHandler = undefined;
    }
    this.overlay?.destroy();
    this.overlay = undefined;
    this.container?.destroy();
    this.container = undefined;
  }

  destroy(): void {
    this.hide();
  }
}
