// Mock EffectSystem for headless testing
// Tracks effect calls without actual rendering

export interface EffectCall {
  type: string;
  x: number;
  y: number;
  damage?: number;
  isCrit?: boolean;
  radius?: number;
  count?: number;
}

/**
 * MockEffectSystem - 이펙트 호출 추적
 */
export class MockEffectSystem {
  private calls: EffectCall[] = [];

  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    this.calls.push({ type: 'damage_number', x, y, damage, isCrit });
  }

  showImpact(x: number, y: number): void {
    this.calls.push({ type: 'impact', x, y });
  }

  showPierceImpact(x: number, y: number): void {
    this.calls.push({ type: 'pierce_impact', x, y });
  }

  showExplosion(x: number, y: number, radius: number): void {
    this.calls.push({ type: 'explosion', x, y, radius });
  }

  showSplit(x: number, y: number, count: number): void {
    this.calls.push({ type: 'split', x, y, count });
  }

  showCriticalHit(x: number, y: number): void {
    this.calls.push({ type: 'critical_hit', x, y });
  }

  showHeal(x: number, y: number): void {
    this.calls.push({ type: 'heal', x, y });
  }

  showLevelUp(x: number, y: number): void {
    this.calls.push({ type: 'level_up', x, y });
  }

  showSkillEffect(_skillId: number, x: number, y: number): void {
    this.calls.push({ type: 'skill_effect', x, y });
  }

  // 테스트용 메서드
  getCalls(): EffectCall[] {
    return [...this.calls];
  }

  getCallsByType(type: string): EffectCall[] {
    return this.calls.filter(c => c.type === type);
  }

  getDamageNumberCalls(): EffectCall[] {
    return this.getCallsByType('damage_number');
  }

  getTotalDamageShown(): number {
    return this.getDamageNumberCalls().reduce((sum, c) => sum + (c.damage || 0), 0);
  }

  getCritCount(): number {
    return this.getDamageNumberCalls().filter(c => c.isCrit).length;
  }

  reset(): void {
    this.calls = [];
  }
}
