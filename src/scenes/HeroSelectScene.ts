// Hero Select Scene - Choose your hero before battle

import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/Constants';
import { eventManager } from '../managers/EventManager';

interface HeroData {
  id: 'knight' | 'archer';
  name: string;
  description: string;
  attackType: string;
  skills: {
    q: string;
    w: string;
    e: string;
    r: string;
  };
}

export default class HeroSelectScene extends Phaser.Scene {
  // Target scene after hero selection (GameScene or PracticeScene)
  private targetScene: string = 'GamePhaserScene';

  private readonly heroes: HeroData[] = [
    {
      id: 'knight',
      name: '신랑',
      description: '근접 펀치 콤보',
      attackType: '근거리',
      skills: {
        q: '대지 가르기',
        w: '폭주',
        e: '검기',
        r: '초월 분노',
      },
    },
    {
      id: 'archer',
      name: '신부',
      description: '원거리 마법 투사체',
      attackType: '원거리',
      skills: {
        q: '멀티샷',
        w: '속사',
        e: '관통 사격',
        r: '레이저',
      },
    },
  ];

  constructor() {
    super({ key: 'HeroSelectScene' });
  }

  init(data?: { targetScene?: string }): void {
    // Set target scene from data passed by MenuScene
    this.targetScene = data?.targetScene || 'GamePhaserScene';
  }

  create(): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    // Title
    const title = this.add.text(centerX, 80, 'Select Your Hero', {
      font: 'bold 48px NeoDGM',
      color: '#ffffff',
      stroke: '#9b59b6',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);

    // Create hero cards
    const cardSpacing = 320;
    const startX = centerX - cardSpacing / 2;

    this.heroes.forEach((hero, index) => {
      const cardX = startX + index * cardSpacing;
      this.createHeroCard(cardX, centerY, hero);
    });

    // Back button
    this.createButton(centerX, GAME_CONFIG.HEIGHT - 80, 'BACK', () => {
      this.scene.start('MenuScene');
    });
  }

  private createHeroCard(x: number, y: number, hero: HeroData): void {
    const container = this.add.container(x, y);

    // Card background
    const cardBg = this.add.graphics();
    cardBg.fillStyle(0xf5f0e6, 1);
    cardBg.fillRoundedRect(-120, -200, 240, 400, 12);
    cardBg.lineStyle(3, 0x8b7355, 1);
    cardBg.strokeRoundedRect(-120, -200, 240, 400, 12);

    // Hero sprite
    const spriteKey = hero.id === 'knight' ? 'hero_idle' : 'archer_idle';
    const heroSprite = this.add.sprite(0, -120, spriteKey, 0);
    heroSprite.setScale(0.8); // Scale down to fit in the card

    // Play idle animation if it exists
    const animKey = hero.id === 'knight' ? 'hero_idle' : 'archer_idle';
    if (this.anims.exists(animKey)) {
      heroSprite.play(animKey);
    }

    // Hero name
    const nameText = this.add.text(0, -40, hero.name, {
      font: 'bold 20px NeoDGM',
      color: '#5d4e37',
      align: 'center',
    });
    nameText.setOrigin(0.5, 0.5);

    // Attack type
    const typeText = this.add.text(0, -10, hero.description, {
      font: '16px NeoDGM',
      color: '#666666',
      align: 'center',
    });
    typeText.setOrigin(0.5, 0.5);

    // Skills
    const skillsY = 30;
    const skillLineHeight = 22;
    const skillTexts = [
      `Q: ${hero.skills.q}`,
      `W: ${hero.skills.w}`,
      `E: ${hero.skills.e}`,
      `R: ${hero.skills.r}`,
    ];

    skillTexts.forEach((skillText, index) => {
      const text = this.add.text(0, skillsY + index * skillLineHeight, skillText, {
        font: '14px NeoDGM',
        color: '#333333',
        align: 'center',
      });
      text.setOrigin(0.5, 0.5);
      container.add(text);
    });

    // Select button
    const selectBtnTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2' : 'btn_blue_big';
    const selectBtnBg = this.add.image(0, 160, selectBtnTexture);
    selectBtnBg.setDisplaySize(180, 50);
    selectBtnBg.setInteractive({ useHandCursor: true });

    const selectBtnText = this.add.text(0, 160, 'SELECT', {
      font: 'bold 20px NeoDGM',
      color: '#1a1a2e',
      stroke: '#000000',
      strokeThickness: 1,
    });
    selectBtnText.setOrigin(0.5, 0.5);

    selectBtnBg.on('pointerover', () => {
      selectBtnBg.setTint(0xdddddd);
      cardBg.clear();
      cardBg.fillStyle(0xf5f0e6, 1);
      cardBg.fillRoundedRect(-120, -200, 240, 400, 12);
      cardBg.lineStyle(4, 0x4a90d9, 1);
      cardBg.strokeRoundedRect(-120, -200, 240, 400, 12);
    });

    selectBtnBg.on('pointerout', () => {
      selectBtnBg.clearTint();
      cardBg.clear();
      cardBg.fillStyle(0xf5f0e6, 1);
      cardBg.fillRoundedRect(-120, -200, 240, 400, 12);
      cardBg.lineStyle(3, 0x8b7355, 1);
      cardBg.strokeRoundedRect(-120, -200, 240, 400, 12);
    });

    selectBtnBg.on('pointerdown', () => {
      selectBtnText.setY(162);
      selectBtnBg.setY(162);
    });

    selectBtnBg.on('pointerup', () => {
      selectBtnText.setY(160);
      selectBtnBg.setY(160);
      this.selectHero(hero.id);
    });

    container.add([cardBg, heroSprite, nameText, typeText, selectBtnBg, selectBtnText]);
  }

  private selectHero(heroId: 'knight' | 'archer'): void {
    console.log(`[HeroSelect] Selected hero: ${heroId}, target: ${this.targetScene}`);

    eventManager.emit('hero:selected', { heroId });

    // task-006 Phase 6d (ADR-013): UIScene launch 경로를 target scene.create() 으로 이관.
    // 여기서는 target scene 만 start. UIScene 은 target 의 create() 에서
    // `this.scene.launch('UIScene', { world: this })` 로 안전하게 주입된다.
    this.scene.start(this.targetScene, { heroType: heroId, selectedHero: heroId });
  }

  private createButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    // 돌아가기 uses orange (ui_btn_1), others use blue (ui_btn_2)
    const btnTexture = this.textures.exists('ui_btn_1') ? 'ui_btn_1' : 'btn_blue_big';
    const bg = this.add.image(0, 0, btnTexture);
    bg.setDisplaySize(220, 60);

    const label = this.add.text(0, 0, text, {
      font: 'bold 24px NeoDGM',
      color: '#1a1a2e',
      stroke: '#000000',
      strokeThickness: 1,
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => {
      bg.setTint(0xdddddd);
    });

    bg.on('pointerout', () => {
      bg.clearTint();
    });

    bg.on('pointerdown', () => {
      label.setY(2);
    });

    bg.on('pointerup', () => {
      label.setY(0);
      callback();
    });

    return container;
  }
}
