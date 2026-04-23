import Phaser from 'phaser';
import type { AnimationDef, SpriteEntry } from '../registry/types';
import { getAnimation } from '../registry/types';

export interface PlayOptions {
  fps?: number;
  loop?: boolean;
  flipX?: boolean;
  scale?: number;
  showOrigin?: boolean;
  showBBox?: boolean;
  bgDark?: boolean;
}

export interface PreviewStatus {
  frame: number;
  totalFrames: number;
  playing: boolean;
}

type Listener = (status: PreviewStatus) => void;

/**
 * 선택된 스프라이트 엔트리를 로드해서 재생하는 단일 scene.
 * 외부(DOM UI)에서 `show(entry, slot, options)` 로 제어한다.
 */
export class PreviewScene extends Phaser.Scene {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private originMarker: Phaser.GameObjects.Graphics | null = null;
  private bboxMarker: Phaser.GameObjects.Graphics | null = null;
  private bgRect: Phaser.GameObjects.Rectangle | null = null;
  private centerLine: Phaser.GameObjects.Graphics | null = null;
  private listeners: Listener[] = [];
  private readyListeners: Array<() => void> = [];
  private isReady = false;
  private currentKey: string | null = null;
  private options: Required<PlayOptions> = {
    fps: 10, loop: true, flipX: false, scale: 2,
    showOrigin: false, showBBox: false, bgDark: true,
  };

  constructor() {
    super({ key: 'PreviewScene' });
  }

  create(): void {
    const { width, height } = this.scale;
    this.bgRect = this.add.rectangle(width / 2, height / 2, width, height, 0x1a1d24);
    this.centerLine = this.add.graphics();
    this.drawCenterLines();
    this.scale.on('resize', () => this.handleResize());
    this.isReady = true;
    for (const cb of this.readyListeners) cb();
    this.readyListeners = [];
  }

  /** create() 완료 후 호출. 이미 ready 면 즉시 실행. */
  onReady(cb: () => void): void {
    if (this.isReady) cb();
    else this.readyListeners.push(cb);
  }

  onUpdate(cb: Listener): void { this.listeners.push(cb); }

  setOptions(opts: Partial<PlayOptions>): void {
    const prev = this.options;
    this.options = { ...this.options, ...opts };
    if (this.bgRect) this.bgRect.setFillStyle(this.options.bgDark ? 0x1a1d24 : 0xe8e8e8);
    if (this.sprite) {
      this.sprite.setFlipX(this.options.flipX);
      this.sprite.setScale(this.options.scale);
      const anims = this.sprite.anims;
      const anim = anims.currentAnim;
      if (anim) {
        // 재생 중인 AnimationState 의 msPerFrame 을 직접 덮어써야 실시간 반영됨.
        const ms = 1000 / Math.max(1, this.options.fps);
        anim.frameRate = this.options.fps;
        anim.msPerFrame = ms;
        (anims as unknown as { msPerFrame: number }).msPerFrame = ms;
        anim.repeat = this.options.loop ? -1 : 0;
        // loop off→on 으로 바뀌면서 애니가 멈춰 있었으면 다시 재생.
        if (!prev.loop && this.options.loop && !anims.isPlaying) {
          anims.play(anim.key);
        }
      }
    }
    this.refreshMarkers();
  }

  /**
   * 엔트리의 특정 슬롯(state 또는 'flight'/'impact')을 로드·재생한다.
   * 이미 로드된 텍스처는 재사용.
   */
  async show(entry: SpriteEntry, slot: string, opts: Partial<PlayOptions> = {}): Promise<void> {
    this.options = { ...this.options, ...opts };
    const anim = getAnimation(entry, slot);
    if (!anim) {
      this.clearSprite();
      this.emit({ frame: 0, totalFrames: 0, playing: false });
      return;
    }

    const textureKey = `sl:${entry.id}:${slot}`;
    this.currentKey = textureKey;

    if (!this.textures.exists(textureKey)) {
      await this.loadSheet(textureKey, anim);
    }

    this.ensureAnimation(textureKey, anim);
    this.mountSprite(textureKey, entry, anim);
    this.play(textureKey);
  }

  /** 재생 중인 애니메이션을 처음부터 다시 재생. */
  replay(): void {
    if (!this.currentKey || !this.sprite) return;
    this.sprite.anims.play(this.animKey(this.currentKey), true);
  }

  pause(): void { if (this.sprite) this.sprite.anims.pause(); this.emitNow(false); }
  resume(): void { if (this.sprite) this.sprite.anims.resume(); this.emitNow(true); }

  /** 한 프레임씩 앞으로 (+1, 끝에서 랩어라운드). delta<0 이면 뒤로. */
  stepFrame(delta: number = 1): void {
    if (!this.sprite) return;
    const anim = this.sprite.anims;
    const a = anim.currentAnim;
    if (!a) return;
    anim.pause();
    const total = a.getTotalFrames();
    const currentIdx0 = (anim.currentFrame?.index ?? 1) - 1;
    const next0 = ((currentIdx0 + delta) % total + total) % total;
    const frame = a.frames[next0];
    if (frame) {
      anim.setCurrentFrame(frame);
      this.emitNow(false, next0, total);
    }
  }

  /** 프레임 직접 점프. */
  gotoFrame(idx: number): void {
    if (!this.sprite) return;
    const anim = this.sprite.anims;
    const a = anim.currentAnim;
    if (!a) return;
    anim.pause();
    const clamped = Math.max(0, Math.min(a.getTotalFrames() - 1, idx));
    const frame = a.frames[clamped];
    if (frame) {
      anim.setCurrentFrame(frame);
      this.emitNow(false, clamped, a.getTotalFrames());
    }
  }

  update(): void {
    if (!this.sprite) return;
    const a = this.sprite.anims;
    if (!a.currentAnim) return;
    const total = a.currentAnim.getTotalFrames();
    const frame = (a.currentFrame?.index ?? 1) - 1;
    const playing = a.isPlaying && !a.isPaused;
    this.emit({ frame, totalFrames: total, playing });
  }

  // ── internals ───────────────────────────────────────────

  private clearSprite(): void {
    this.sprite?.destroy();
    this.sprite = null;
    this.originMarker?.destroy();
    this.originMarker = null;
    this.bboxMarker?.destroy();
    this.bboxMarker = null;
  }

  private async loadSheet(key: string, anim: AnimationDef): Promise<void> {
    return new Promise((resolve, reject) => {
      this.load.spritesheet(key, anim.sheetPath, {
        frameWidth: anim.frameWidth,
        frameHeight: anim.frameHeight,
      });
      this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
      this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
        reject(new Error(`load failed: ${file.src}`));
      });
      this.load.start();
    });
  }

  private animKey(textureKey: string): string { return `${textureKey}:anim`; }

  private ensureAnimation(textureKey: string, def: AnimationDef): void {
    const key = this.animKey(textureKey);
    if (this.anims.exists(key)) this.anims.remove(key);
    const start = def.startFrame ?? 0;
    this.anims.create({
      key,
      frames: this.anims.generateFrameNumbers(textureKey, { start, end: def.endFrame }),
      frameRate: this.options.fps || def.fps,
      repeat: this.options.loop ?? def.loop ? -1 : 0,
    });
  }

  private mountSprite(textureKey: string, entry: SpriteEntry, def: AnimationDef): void {
    const { width, height } = this.scale;
    this.clearSprite();
    const origin = def.origin ?? entry.origin ?? { x: 0.5, y: 0.5 };
    const sprite = this.add.sprite(width / 2, height / 2, textureKey, 0);
    sprite.setOrigin(origin.x, origin.y);
    sprite.setScale(this.options.scale);
    sprite.setFlipX(this.options.flipX);
    this.sprite = sprite;
    this.refreshMarkers();
  }

  private play(textureKey: string): void {
    if (!this.sprite) return;
    this.sprite.anims.play(this.animKey(textureKey), true);
  }

  private refreshMarkers(): void {
    this.originMarker?.destroy();
    this.originMarker = null;
    this.bboxMarker?.destroy();
    this.bboxMarker = null;
    if (!this.sprite) return;

    if (this.options.showOrigin) {
      const g = this.add.graphics();
      g.lineStyle(1, 0xff3b30, 0.9);
      g.lineBetween(this.sprite.x - 12, this.sprite.y, this.sprite.x + 12, this.sprite.y);
      g.lineBetween(this.sprite.x, this.sprite.y - 12, this.sprite.x, this.sprite.y + 12);
      g.fillStyle(0xff3b30, 1);
      g.fillCircle(this.sprite.x, this.sprite.y, 2);
      this.originMarker = g;
    }

    if (this.options.showBBox) {
      const b = this.sprite.getBounds();
      const g = this.add.graphics();
      g.lineStyle(1, 0x34c759, 0.85);
      g.strokeRect(b.x, b.y, b.width, b.height);
      this.bboxMarker = g;
    }
  }

  private drawCenterLines(): void {
    if (!this.centerLine) return;
    const { width, height } = this.scale;
    this.centerLine.clear();
    this.centerLine.lineStyle(1, 0x3a3f4a, 0.5);
    this.centerLine.lineBetween(0, height / 2, width, height / 2);
    this.centerLine.lineBetween(width / 2, 0, width / 2, height);
  }

  private handleResize(): void {
    const { width, height } = this.scale;
    if (this.bgRect) {
      this.bgRect.setPosition(width / 2, height / 2);
      this.bgRect.setSize(width, height);
    }
    this.drawCenterLines();
    if (this.sprite) this.sprite.setPosition(width / 2, height / 2);
    this.refreshMarkers();
  }

  private emit(status: PreviewStatus): void {
    for (const cb of this.listeners) cb(status);
  }

  private emitNow(playing: boolean, frame?: number, total?: number): void {
    const a = this.sprite?.anims.currentAnim;
    const t = total ?? a?.getTotalFrames() ?? 0;
    const f = frame ?? ((this.sprite?.anims.currentFrame?.index ?? 1) - 1);
    this.emit({ frame: f, totalFrames: t, playing });
  }
}
