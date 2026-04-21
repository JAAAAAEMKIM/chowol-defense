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
  private targetScene: string = 'GameScene';

  private readonly heroes: HeroData[] = [
    {
      id: 'knight',
      name: '초월의 기사',
      description: '근접 범위 공격',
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
      name: '차원의 궁수',
      description: '원거리 단일 공격',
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
    this.targetScene = data?.targetScene || 'GameScene';
  }

  create(): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    // Title
    const title = this.add.text(centerX, 80, '영웅을 선택하세요', {
      font: 'bold 48px Arial',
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
    this.createButton(centerX, GAME_CONFIG.HEIGHT - 80, '돌아가기', () => {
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
      font: 'bold 20px Arial',
      color: '#5d4e37',
      align: 'center',
    });
    nameText.setOrigin(0.5, 0.5);

    // Attack type
    const typeText = this.add.text(0, -10, hero.description, {
      font: '16px Arial',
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
        font: '14px Arial',
        color: '#333333',
        align: 'center',
      });
      text.setOrigin(0.5, 0.5);
      container.add(text);
    });

    // Select button
    const selectBtnBg = this.create9SliceButton(0, 160, 'btn_blue_big', 180, 50);
    const selectBtnText = this.add.text(0, 160, '선택', {
      font: 'bold 20px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    selectBtnText.setOrigin(0.5, 0.5);

    // Make button interactive
    const selectBtnHit = this.add.rectangle(0, 160, 180, 50, 0x000000, 0);
    selectBtnHit.setInteractive({ useHandCursor: true });

    selectBtnHit.on('pointerover', () => {
      selectBtnBg.setTint(0xdddddd);
      cardBg.clear();
      cardBg.fillStyle(0xf5f0e6, 1);
      cardBg.fillRoundedRect(-120, -200, 240, 400, 12);
      cardBg.lineStyle(4, 0x4a90d9, 1);
      cardBg.strokeRoundedRect(-120, -200, 240, 400, 12);
    });

    selectBtnHit.on('pointerout', () => {
      selectBtnBg.clearTint();
      cardBg.clear();
      cardBg.fillStyle(0xf5f0e6, 1);
      cardBg.fillRoundedRect(-120, -200, 240, 400, 12);
      cardBg.lineStyle(3, 0x8b7355, 1);
      cardBg.strokeRoundedRect(-120, -200, 240, 400, 12);
    });

    selectBtnHit.on('pointerdown', () => {
      selectBtnText.setY(162);
      selectBtnBg.setY(162);
    });

    selectBtnHit.on('pointerup', () => {
      selectBtnText.setY(160);
      selectBtnBg.setY(160);
      this.selectHero(hero.id);
    });

    container.add([cardBg, heroSprite, nameText, typeText, selectBtnBg, selectBtnText, selectBtnHit]);
  }

  private selectHero(heroId: 'knight' | 'archer'): void {
    console.log(`[HeroSelect] Selected hero: ${heroId}, target: ${this.targetScene}`);

    eventManager.emit('hero:selected', { heroId });

    // Resolve target: GameScene -> GamePhaserScene (new domain-backed scene)
    const resolvedTarget = this.targetScene === 'GameScene' ? 'GamePhaserScene' : this.targetScene;

    // Start the target scene with selected hero
    this.scene.start(resolvedTarget, { heroType: heroId, selectedHero: heroId });
    this.scene.launch('UIScene');
  }

  private createButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    // Create 9-slice button
    const bg = this.create9SliceButton(0, 0, 'btn_blue_big', 220, 70);

    const label = this.add.text(0, 0, text, {
      font: 'bold 24px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    // Make bg interactive
    bg.setInteractive({ useHandCursor: true });

    // Touch/click feedback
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

  private create9SliceButton(x: number, y: number, texture: string, width: number, height: number): Phaser.GameObjects.Image {
    const cols = [{ x: 19, w: 45 }, { x: 128, w: 64 }, { x: 256, w: 45 }];
    const rows = [{ y: 17, h: 47 }, { y: 128, h: 64 }, { y: 256, h: 47 }];

    const cornerW = 45;
    const cornerH = 47;
    const midW = Math.max(1, width - cornerW * 2);
    const midH = Math.max(1, height - cornerH * 2);

    const sourceImg = this.textures.get(texture).getSourceImage() as HTMLImageElement;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Draw 9 pieces
    ctx.drawImage(sourceImg, cols[0].x, rows[0].y, cols[0].w, rows[0].h, 0, 0, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[0].y, cols[1].w, rows[0].h, cornerW, 0, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[0].y, cols[2].w, rows[0].h, cornerW + midW, 0, cornerW, cornerH);

    ctx.drawImage(sourceImg, cols[0].x, rows[1].y, cols[0].w, rows[1].h, 0, cornerH, cornerW, midH);
    ctx.drawImage(sourceImg, cols[1].x, rows[1].y, cols[1].w, rows[1].h, cornerW, cornerH, midW, midH);
    ctx.drawImage(sourceImg, cols[2].x, rows[1].y, cols[2].w, rows[1].h, cornerW + midW, cornerH, cornerW, midH);

    ctx.drawImage(sourceImg, cols[0].x, rows[2].y, cols[0].w, rows[2].h, 0, cornerH + midH, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[2].y, cols[1].w, rows[2].h, cornerW, cornerH + midH, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[2].y, cols[2].w, rows[2].h, cornerW + midW, cornerH + midH, cornerW, cornerH);

    const textureKey = `btn_9slice_${width}x${height}_${Date.now()}`;
    this.textures.addCanvas(textureKey, canvas);

    const img = this.add.image(x, y, textureKey);
    return img;
  }
}
