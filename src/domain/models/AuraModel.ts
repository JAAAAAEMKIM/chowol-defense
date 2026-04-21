import type { Position } from '../interfaces/types';

export interface AuraEffect {
  type: string;
  value: number;
}

export interface AuraConfig {
  id: string;
  center: Position;
  radius: number;
  effectType: string;
  value: number;
  interval?: number; // ms, for periodic effects like lightning
}

export class AuraModel {
  readonly id: string;
  private center: Position;
  private readonly radius: number;
  private readonly effectType: string;
  private readonly value: number;
  private readonly interval: number | null;
  private lastTickTimeMs: number;

  constructor(config: AuraConfig) {
    this.id = config.id;
    this.center = { ...config.center };
    this.radius = config.radius;
    this.effectType = config.effectType;
    this.value = config.value;
    this.interval = config.interval ?? null;
    this.lastTickTimeMs = 0;
  }

  getCenter(): Position {
    return { ...this.center };
  }

  getRadius(): number {
    return this.radius;
  }

  getEffect(): AuraEffect {
    return { type: this.effectType, value: this.value };
  }

  isInRange(position: Position): boolean {
    const dx = position.x - this.center.x;
    const dy = position.y - this.center.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return dist <= this.radius;
  }

  canTick(currentTimeMs: number): boolean {
    if (this.interval === null) return false;
    return currentTimeMs - this.lastTickTimeMs >= this.interval;
  }

  onTick(currentTimeMs: number): number {
    this.lastTickTimeMs = currentTimeMs;
    return this.value;
  }

  updateCenter(position: Position): void {
    this.center = { ...position };
  }
}
