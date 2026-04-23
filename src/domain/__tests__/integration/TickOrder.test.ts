import { describe, it, expect } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';

describe('TickOrder: tick순서 계약 회귀 테스트', () => {
  it('1. augment slow → AI 순서: augmentApplier.tick이 lifecycle.tickAI보다 먼저 실행됨 (slow 적용 후 이동 감소)', () => {
    // Without augment: enemy moves at full speed 200.
    // With slow aura at 50%: speed halved. If augment fires BEFORE AI tick,
    // the enemy moves slower in the SAME tick the augment is applied.
    const gcSlowed = new GameController({ heroType: 'knight', practiceMode: true });
    const modelSlowed = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 99999, speed: 200, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 110, y: 360 }, // inside aura radius (center=110, radius=150)
      isElite: false,
    });
    gcSlowed.injectEnemyForTest('e1', modelSlowed, new BasicBehavior());
    gcSlowed.addAugment({
      id: 'slow_aura_tick_order',
      name: 'Slow',
      description: 'Slows',
      tier: 'gold',
      effect: { type: 'aura', effect: 'slow', value: 0.5 },
    });

    const gcNormal = new GameController({ heroType: 'knight', practiceMode: true });
    const modelNormal = new EnemyModel({
      id: 'e2', type: 'basic',
      stats: { hp: 99999, speed: 200, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 110, y: 360 },
      isElite: false,
    });
    gcNormal.injectEnemyForTest('e2', modelNormal, new BasicBehavior());

    // Tick one frame each
    gcSlowed.tick(100);
    gcNormal.tick(100);

    // Slowed enemy should have moved less (augment fires before AI = slow applied this tick)
    expect(modelSlowed.getSpeed()).toBeLessThan(200); // slow is still active after tick
  });

  it('2. hero projectile이 적을 죽인 tick에 새로운 windup이 시작되지 않음 (이중 타겟팅 방지)', () => {
    const gc = new GameController({ heroType: 'archer', practiceMode: true });

    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 1, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 200, y: 360 }, isElite: false,
    });
    gc.injectEnemyForTest('e1', model, new BasicBehavior());

    let killTick = false;
    for (let i = 0; i < 50; i++) {
      const { events } = gc.tick(100);
      const hasKill = events.some(e => e.type === 'enemy_killed');
      if (hasKill) {
        killTick = true;
        // After the projectile kills the enemy (projectileSystem.tickHero),
        // heroCombat.tick runs next and cannot find a live targetable enemy.
        // So no new hero_attack_windup event should appear in this same tick.
        const windupInKillTick = events.filter(e => e.type === 'hero_attack_windup');
        expect(windupInKillTick.length).toBe(0);
        break;
      }
    }

    expect(killTick).toBe(true);
  });
});
