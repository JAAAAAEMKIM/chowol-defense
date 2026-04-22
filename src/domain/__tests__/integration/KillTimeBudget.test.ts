import { describe, it, expect } from 'vitest';
import { ScalingService } from '../../services/ScalingService';
import { ENEMY_BASE_STATS } from '../../constants/BalanceConstants';

describe('GDD §8.3 Kill Time Budget', () => {
  function killTime(hp: number, dps: number): number {
    return hp / dps;
  }

  function basicHpAtWave(wave: number): number {
    return ScalingService.scaleHP(ENEMY_BASE_STATS.basic.hp, wave);
  }

  function tankHpAtWave(wave: number): number {
    return ScalingService.scaleHP(ENEMY_BASE_STATS.tank.hp, wave);
  }

  function rushHpAtWave(wave: number): number {
    return ScalingService.scaleHP(ENEMY_BASE_STATS.rush.hp, wave);
  }

  // GDD §8.2 예상 플레이어 DPS (고정값)
  const PLAYER_DPS: Record<number, number> = {
    1:  39,
    5:  68,
    10: 130,
    15: 223,
    20: 344,
    25: 496,
  };

  it('Wave 1 Basic kill time ~1.3s (±20%)', () => {
    const kt = killTime(basicHpAtWave(1), PLAYER_DPS[1]);
    expect(kt).toBeGreaterThan(1.0);
    expect(kt).toBeLessThan(1.6);
  });

  it('Wave 1 Rush kill time ~0.8s (±30%)', () => {
    const kt = killTime(rushHpAtWave(1), PLAYER_DPS[1]);
    expect(kt).toBeGreaterThan(0.5);
    expect(kt).toBeLessThan(1.1);
  });

  it('Wave 1 Tank kill time ~6.4s (±20%)', () => {
    const kt = killTime(tankHpAtWave(1), PLAYER_DPS[1]);
    expect(kt).toBeGreaterThan(5.0);
    expect(kt).toBeLessThan(8.0);
  });

  it('Wave 10 Basic ~0.8s (power spike vs wave 1)', () => {
    const kt = killTime(basicHpAtWave(10), PLAYER_DPS[10]);
    expect(kt).toBeGreaterThan(0.5);
    expect(kt).toBeLessThan(1.2);
  });

  it('Wave 20 Basic ~0.6s (peak power fantasy)', () => {
    const kt = killTime(basicHpAtWave(20), PLAYER_DPS[20]);
    expect(kt).toBeGreaterThan(0.4);
    expect(kt).toBeLessThan(0.9);
  });

  it('kill time decreases from wave 10 to wave 20 (parabolic power fantasy)', () => {
    const kt10 = killTime(basicHpAtWave(10), PLAYER_DPS[10]);
    const kt20 = killTime(basicHpAtWave(20), PLAYER_DPS[20]);
    expect(kt20).toBeLessThanOrEqual(kt10);
  });
});
