import Phaser from 'phaser';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { GAME_CONFIG } from '../../config/Constants';

const CARD_WIDTH = 700;
const CARD_HEIGHT = 380;
const CARD_BG_COLOR = 0x2b1a1a;
const CARD_BORDER_COLOR = 0x8a2a2a;
const CARD_BORDER_THICKNESS = 6;
const OVERLAY_ALPHA = 0.75;
const TITLE_COLOR = '#ff4444';
const BODY_COLOR = '#f0e6d0';
const RETRY_BTN_BG = 0xe8d7b0;
const RETRY_BTN_BORDER = 0x6b4f2a;
const RETRY_BTN_TEXT = '#1a1a1a';

/**
 * GAME OVER 모달 + 다시하기 버튼.
 * N 분기 엔딩에서 표시됨. 다시하기 클릭 시 onRetry 콜백으로 스토리 재시작.
 */
export class GameOverOverlay {
  private scene: Phaser.Scene;
  private container?: Phaser.GameObjects.Container;
  private overlay?: Phaser.GameObjects.Graphics;
  private enterKeyHandler?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  show(title: string, body: string, retryLabel: string, onRetry: () => void): void {
    this.hide();

    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;

    // 반투명 검정 오버레이
    this.overlay = this.scene.add.graphics();
    this.overlay.fillStyle(0x000000, OVERLAY_ALPHA);
    this.overlay.fillRect(0, 0, WIDTH, HEIGHT);
    this.overlay.setDepth(200);

    // 중앙 카드 (Graphics 로만 — 어두운 붉은 톤)
    const card = this.scene.add.graphics();
    card.fillStyle(CARD_BG_COLOR, 1);
    card.fillRoundedRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 14);
    card.lineStyle(CARD_BORDER_THICKNESS, CARD_BORDER_COLOR, 1);
    card.strokeRoundedRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 14);

    // 타이틀
    const titleText = this.scene.add.text(0, -CARD_HEIGHT / 2 + 54, title, {
      fontFamily: 'NeoDGM',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE_OBJECTIVE_TITLE + 8}px`,
      color: TITLE_COLOR,
      fontStyle: 'bold',
      align: 'center',
    });
    titleText.setOrigin(0.5, 0);

    // 본문
    const bodyText = this.scene.add.text(0, -CARD_HEIGHT / 2 + 54 + 60, body, {
      fontFamily: 'NeoDGM',
      fontSize: `${STORY_CONSTANTS.FONT_SIZE_OBJECTIVE_BODY}px`,
      color: BODY_COLOR,
      align: 'center',
      wordWrap: { width: CARD_WIDTH - 80 },
      lineSpacing: 8,
    });
    bodyText.setOrigin(0.5, 0);

    // 다시하기 버튼
    const btnY = CARD_HEIGHT / 2 - 60;
    const btnW = 180;
    const btnH = 52;
    const btnBg = this.scene.add.graphics();
    btnBg.fillStyle(RETRY_BTN_BG, 1);
    btnBg.fillRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 10);
    btnBg.lineStyle(3, RETRY_BTN_BORDER, 1);
    btnBg.strokeRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 10);
    btnBg.setInteractive(
      new Phaser.Geom.Rectangle(-btnW / 2, btnY - btnH / 2, btnW, btnH),
      Phaser.Geom.Rectangle.Contains,
    );
    btnBg.on('pointerdown', () => this.triggerRetry(onRetry));

    const btnLabel = this.scene.add.text(0, btnY, retryLabel, {
      fontFamily: 'NeoDGM',
      fontSize: '22px',
      color: RETRY_BTN_TEXT,
      fontStyle: 'bold',
    });
    btnLabel.setOrigin(0.5, 0.5);

    this.container = this.scene.add.container(cx, cy, [card, titleText, bodyText, btnBg, btnLabel]);
    this.container.setDepth(201);

    // Enter 키 = 다시하기
    this.enterKeyHandler = () => this.triggerRetry(onRetry);
    this.scene.input.keyboard?.on('keydown-ENTER', this.enterKeyHandler);
  }

  private triggerRetry(onRetry: () => void): void {
    // 먼저 숨기고 콜백 실행 (다시하기 시 overlay 가 다음 render 전에 제거됨)
    this.hide();
    onRetry();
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
