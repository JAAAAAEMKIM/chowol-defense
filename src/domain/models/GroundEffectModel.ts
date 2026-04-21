import type { Position, Lane } from '../interfaces/types';

export interface GroundEffectConfig {
  id: string;
  lane: Lane;
  startX: number;
  endX: number;
  effectType: 'damage' | 'slow';
  value: number;       // DPS for damage, ratio for slow
  durationMs: number;  // Infinity for permanent
}

export class GroundEffectModel {
  readonly id: string;
  private readonly lane: Lane;
  private readonly startX: number;
  private readonly endX: number;
  private readonly effectType: 'damage' | 'slow';
  private readonly value: number;
  private remainingMs: number;

  constructor(config: GroundEffectConfig) {
    this.id = config.id;
    this.lane = config.lane;
    this.startX = config.startX;
    this.endX = config.endX;
    this.effectType = config.effectType;
    this.value = config.value;
    this.remainingMs = config.durationMs;
  }

  getLane(): Lane {
    return this.lane;
  }

  getStartX(): number {
    return this.startX;
  }

  getEndX(): number {
    return this.endX;
  }

  getEffectType(): string {
    return this.effectType;
  }

  getRemainingMs(): number {
    return this.remainingMs;
  }

  isInArea(position: Position, lane: Lane): boolean {
    if (lane !== this.lane) return false;
    return position.x >= this.startX && position.x <= this.endX;
  }

  tick(deltaMs: number): void {
    if (this.remainingMs === Infinity) return;
    this.remainingMs -= deltaMs;
  }

  isExpired(): boolean {
    if (this.remainingMs === Infinity) return false;
    return this.remainingMs <= 0;
  }

  getDPS(): number {
    return this.effectType === 'damage' ? this.value : 0;
  }

  getSlowRatio(): number {
    return this.effectType === 'slow' ? this.value : 1;
  }
}
