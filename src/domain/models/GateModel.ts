export interface GateConfig {
  hp: number;
}

export class GateModel {
  private hp: number;
  private maxHp: number;

  constructor(config: GateConfig) {
    this.maxHp = config.hp;
    this.hp = config.hp;
  }

  getHp(): number {
    return this.hp;
  }

  getMaxHp(): number {
    return this.maxHp;
  }

  isDestroyed(): boolean {
    return this.hp <= 0;
  }

  takeDamage(amount: number, damageReduction?: number): number {
    const reduction = Math.min(damageReduction ?? 0, 0.9);
    const actual = Math.round(amount * (1 - reduction));
    const dealt = Math.min(actual, this.hp);
    this.hp = Math.max(0, this.hp - actual);
    return dealt;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  addMaxHp(amount: number): void {
    this.maxHp += amount;
    this.hp += amount;
  }
}
