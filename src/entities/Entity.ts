// Entity Base Class - Common functionality for all game entities

import Phaser from 'phaser';

export interface EntityConfig {
  scene: Phaser.Scene;
  x: number;
  y: number;
  texture: string;
  hp: number;
  maxHp?: number;
}

export abstract class Entity {
  protected scene: Phaser.Scene;
  protected sprite: Phaser.GameObjects.Sprite;
  protected _hp: number;
  protected _maxHp: number;
  protected healthBar?: Phaser.GameObjects.Graphics;
  protected isDestroyed: boolean = false;

  constructor(config: EntityConfig) {
    this.scene = config.scene;
    this._maxHp = config.maxHp ?? config.hp;
    this._hp = config.hp;

    this.sprite = this.scene.add.sprite(config.x, config.y, config.texture);
  }

  get hp(): number {
    return this._hp;
  }

  set hp(value: number) {
    this._hp = Math.max(0, Math.min(this._maxHp, value));
  }

  get maxHp(): number {
    return this._maxHp;
  }

  get x(): number {
    return this.sprite.x;
  }

  set x(value: number) {
    this.sprite.x = value;
  }

  get y(): number {
    return this.sprite.y;
  }

  set y(value: number) {
    this.sprite.y = value;
  }

  get active(): boolean {
    return this.sprite.active && !this.isDestroyed;
  }

  takeDamage(amount: number): number {
    const actualDamage = Math.min(this._hp, amount);
    this._hp -= actualDamage;
    this.onDamaged(actualDamage);

    if (this._hp <= 0) {
      this.onDeath();
    }

    return actualDamage;
  }

  heal(amount: number): number {
    const actualHeal = Math.min(this._maxHp - this._hp, amount);
    this._hp += actualHeal;
    return actualHeal;
  }

  setPosition(x: number, y: number): void {
    this.sprite.setPosition(x, y);
  }

  setVisible(visible: boolean): void {
    this.sprite.setVisible(visible);
  }

  setActive(active: boolean): void {
    this.sprite.setActive(active);
  }

  setDepth(depth: number): void {
    this.sprite.setDepth(depth);
  }

  setTint(color: number): void {
    this.sprite.setTint(color);
  }

  clearTint(): void {
    this.sprite.clearTint();
  }

  setScale(scale: number): void {
    this.sprite.setScale(scale);
  }

  getSprite(): Phaser.GameObjects.Sprite {
    return this.sprite;
  }

  // Override in subclasses
  protected onDamaged(_amount: number): void {
    // Flash effect
    this.sprite.setTint(0xffffff);
    this.scene.time.delayedCall(100, () => {
      if (!this.isDestroyed) {
        this.clearTint();
      }
    });
  }

  protected onDeath(): void {
    // Override in subclasses
  }

  abstract update(delta: number): void;

  destroy(): void {
    this.isDestroyed = true;
    if (this.healthBar) {
      this.healthBar.destroy();
    }
    this.sprite.destroy();
  }
}

export default Entity;
