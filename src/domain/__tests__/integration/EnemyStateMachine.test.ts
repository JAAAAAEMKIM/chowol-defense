import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import { ArcherBehavior } from '../../behaviors/ArcherBehavior';
import { ThrowerBehavior } from '../../behaviors/ThrowerBehavior';
import { ENEMY_STATE, RANGED_ENEMY_MECHANICS, HERO_ATTACK } from '../../constants/BalanceConstants';

/** GDD §4.7 integration: damage → attacked → dying → despawn flow. */
describe('Enemy state machine integration', () => {
  let controller: GameController;

  beforeEach(() => {
    controller = new GameController({ heroType: 'knight', practiceMode: true });
  });

  function injectEnemy(id: string, hp: number, x: number): EnemyModel {
    const model = new EnemyModel({
      id,
      type: 'basic',
      stats: { hp, speed: 0, atk: 0, atkRange: 0, xp: 10, score: 10 },
      lane: 'mid',
      position: { x, y: 360 },
      isElite: false,
    });
    controller.injectEnemyForTest(id, model, new BasicBehavior());
    return model;
  }

  // Knight: 1250ms attack interval; windup = interval × ratio (clamped).
  const KNIGHT_INTERVAL = 1250;
  const KNIGHT_WINDUP = Math.max(
    HERO_ATTACK.windupMinMs,
    Math.min(HERO_ATTACK.windupMaxMs, Math.floor(KNIGHT_INTERVAL * HERO_ATTACK.windupRatio)),
  );
  const FIRST_HIT_MS = 1300;                          // starts hero windup
  const WINDUP_RESOLVE_MS = KNIGHT_WINDUP + 50;       // resolves the windup

  /** Trigger one full hero hit (windup start + resolve). */
  function triggerHeroHit() {
    controller.tick(FIRST_HIT_MS);
    controller.tick(WINDUP_RESOLVE_MS);
  }

  describe('dying despawn delay (§4.7)', () => {
    it('keeps enemy in map during dying state', () => {
      const m = injectEnemy('e1', 1, 200);
      expect(controller.getEnemyCount()).toBe(1);

      triggerHeroHit();
      expect(m.isDying()).toBe(true);
      // Still in map during 2000ms death phase.
      expect(controller.getEnemyCount()).toBe(1);
    });

    it('removes enemy after dyingTotalDurationMs', () => {
      injectEnemy('e1', 1, 200);
      triggerHeroHit();
      expect(controller.getEnemyCount()).toBe(1);

      // Advance past dying duration (2000ms + margin).
      controller.tick(ENEMY_STATE.dyingTotalDurationMs + 200);
      expect(controller.getEnemyCount()).toBe(0);
    });

    it('dying enemy is not re-targeted by hero', () => {
      const m = injectEnemy('e1', 1, 200);
      triggerHeroHit();
      expect(m.isDying()).toBe(true);

      // Multiple further ticks shouldn't produce extra kill events for same enemy.
      let extraKills = 0;
      for (let i = 0; i < 5; i++) {
        const result = controller.tick(100);
        extraKills += result.events.filter(e => e.type === 'enemy_killed' && e.enemyId === 'e1').length;
      }
      expect(extraKills).toBe(0);
    });
  });

  describe('melee attack windup (§4.7)', () => {
    function injectMeleeEnemy(id: string, hp: number, x: number, atk: number): EnemyModel {
      const model = new EnemyModel({
        id,
        type: 'basic',
        stats: { hp, speed: 0, atk, atkRange: 80, xp: 10, score: 10 },
        lane: 'mid',
        position: { x, y: 360 },
        isElite: false,
      });
      controller.injectEnemyForTest(id, model, new BasicBehavior());
      return model;
    }

    it('enters attacking state without instant gate damage', () => {
      // Enemy well within attack range of gate (wallX + atkRange = 50 + 80 = 130).
      const m = injectMeleeEnemy('e1', 99999, 120, 10);
      const gate = controller.getGate();
      const hpBefore = gate.getHp();

      // One small tick → enemy begins attack (enters attacking state, no damage yet).
      controller.tick(10);
      expect(m.getAnimState()).toBe('attacking');
      expect(gate.getHp()).toBe(hpBefore);
    });

    it('applies gate damage on windup end', () => {
      const m = injectMeleeEnemy('e1', 99999, 120, 10);
      const gate = controller.getGate();
      const hpBefore = gate.getHp();

      // Initial tick starts the attack.
      controller.tick(10);
      expect(m.getAnimState()).toBe('attacking');

      // Advance past windup (400ms + margin) — gate takes damage exactly once.
      controller.tick(ENEMY_STATE.attackWindupMs + 20);
      expect(gate.getHp()).toBeLessThan(hpBefore);
      expect(gate.getHp()).toBe(hpBefore - 10);
      expect(m.getAnimState()).toBe('walking');
    });

    it('cancels pending damage when enemy is hit during windup', () => {
      // Bypass hero timing — directly damage enemy mid-windup via enterAttacked
      // to isolate the state-machine cancellation logic.
      const m = injectMeleeEnemy('e1', 5000, 120, 10);
      const gate = controller.getGate();
      const hpBefore = gate.getHp();

      // Let enemy begin its windup.
      controller.tick(10);
      expect(m.getAnimState()).toBe('attacking');

      // Force enter 'attacked' mid-windup — this must cancel the pending gate damage.
      m.enterAttacked(50);
      expect(m.getAnimState()).toBe('attacked');

      // Advance past where enemy's windup would have ended — no gate damage.
      controller.tick(ENEMY_STATE.attackWindupMs + 500);
      expect(gate.getHp()).toBe(hpBefore);
    });
  });

  describe('attacked knockback', () => {
    it('enters attacked state on damage', () => {
      const m = injectEnemy('e1', 5000, 200);  // high HP so it survives the hit
      triggerHeroHit();
      expect(m.getAnimState()).toBe('attacked');
      expect(m.isAlive()).toBe(true);
    });

    it('knockback pushes enemy away from gate', () => {
      const m = injectEnemy('e1', 5000, 200);
      const startX = m.getPosition().x;

      triggerHeroHit();
      // Advance past knockback duration (100ms + margin).
      controller.tick(ENEMY_STATE.knockbackDurationMs + 20);

      expect(m.getPosition().x).toBeGreaterThan(startX);
      expect(m.getPosition().x).toBeCloseTo(startX + ENEMY_STATE.knockbackDistance, 1);
    });

    it('attacked state expires back to walking after staggerDuration', () => {
      const m = injectEnemy('e1', 5000, 200);

      triggerHeroHit();  // hero windup → damage → attacked
      expect(m.getAnimState()).toBe('attacked');

      // Advance past stagger duration (400ms + margin).
      controller.tick(ENEMY_STATE.staggerDurationMs + 50);
      expect(m.getAnimState()).toBe('walking');
    });
  });

  describe('ranged enemies — Archer / Thrower (§4.6)', () => {
    function injectArcher(id: string, hp: number, x: number): EnemyModel {
      const model = new EnemyModel({
        id, type: 'archer',
        stats: { hp, speed: 0, atk: 10, atkRange: 300, xp: 12, score: 12 },
        lane: 'mid', position: { x, y: 360 }, isElite: false,
      });
      controller.injectEnemyForTest(id, model, new ArcherBehavior());
      return model;
    }

    function injectThrower(id: string, hp: number, x: number): EnemyModel {
      const model = new EnemyModel({
        id, type: 'thrower',
        stats: { hp, speed: 0, atk: 18, atkRange: 350, xp: 20, score: 20 },
        lane: 'mid', position: { x, y: 360 }, isElite: false,
      });
      controller.injectEnemyForTest(id, model, new ThrowerBehavior());
      return model;
    }

    it('archer spawns a projectile at windup end', () => {
      // Within attack range (atkRange 300, wallX 50 → threshold 350).
      const m = injectArcher('a1', 99999, 300);

      controller.tick(10);
      expect(m.getAnimState()).toBe('attacking');
      expect(controller.getEnemyProjectiles().length).toBe(0);

      // Advance past windup.
      controller.tick(ENEMY_STATE.attackWindupMs + 20);
      expect(controller.getEnemyProjectiles().length).toBe(1);
      const p = controller.getEnemyProjectiles()[0];
      expect(p.speed).toBe(RANGED_ENEMY_MECHANICS.archer.projectileSpeed);
      expect(p.damage).toBe(10);
      expect(p.lane).toBe('mid');
    });

    it('thrower projectile uses thrower speed/damage', () => {
      const m = injectThrower('t1', 99999, 300);
      controller.tick(10);
      controller.tick(ENEMY_STATE.attackWindupMs + 20);

      const projs = controller.getEnemyProjectiles();
      expect(projs.length).toBe(1);
      expect(projs[0].speed).toBe(RANGED_ENEMY_MECHANICS.thrower.projectileSpeed);
      expect(projs[0].damage).toBe(18);
      expect(m.getAnimState()).toBe('walking');  // back to walking after windup
    });

    it('projectile moves toward gate and damages it on impact', () => {
      injectArcher('a1', 99999, 300);
      controller.tick(10);
      controller.tick(ENEMY_STATE.attackWindupMs + 20);

      const projs = controller.getEnemyProjectiles();
      expect(projs.length).toBe(1);

      const gateHpBefore = controller.getGateHp();
      // Advance far more than enough for projectile to reach gate (wallX=50, distance ~250, speed 400 → ~650ms).
      controller.tick(1000);

      expect(controller.getEnemyProjectiles().length).toBe(0);
      expect(controller.getGateHp()).toBeLessThan(gateHpBefore);
    });

    it('archer fires repeatedly on cooldown (1500ms total)', () => {
      injectArcher('a1', 99999, 300);
      let totalSpawns = 0;

      // Count projectile_spawned events over 3.5 seconds: ~2 attacks expected
      // (first at ~400ms windup, second starts at ~1500ms cooldown + 400ms windup = ~1900ms, etc).
      for (let i = 0; i < 35; i++) {
        const r = controller.tick(100);
        totalSpawns += r.events.filter(e => e.type === 'enemy_projectile_spawned').length;
      }

      expect(totalSpawns).toBeGreaterThanOrEqual(2);
      expect(totalSpawns).toBeLessThanOrEqual(3);
    });
  });
});
