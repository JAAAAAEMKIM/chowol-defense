import { describe, it, expect, vi } from 'vitest';
import { BurnModifier } from '../../combat/BurnModifier';
import { ChainLightningModifier } from '../../combat/ChainLightningModifier';
import { ExplosiveModifier } from '../../combat/ExplosiveModifier';
import { CombatPipeline } from '../../combat/CombatPipeline';
import type { DamageContext } from '../../combat/IDamageModifier';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';
import type { EnemyModel } from '../../models/EnemyModel';

// ─── Mock EnemyModel factory ──────────────────────────────────────────────────
// 테스트에서 접근하는 EnemyModel 의 subset 만 stub. takeDamage/applyBurn 호출
// 검증과 getPosition/getLane/isAlive/getHp 응답만 있으면 충분.
type MockEnemy = Pick<EnemyModel, 'isAlive' | 'getHp' | 'takeDamage' | 'applyBurn' | 'getPosition' | 'getLane'>;

function makeMockEnemy(opts: {
  id?: string;
  hp?: number;
  alive?: boolean;
  x?: number;
  y?: number;
  lane?: string;
}): MockEnemy & { takeDamage: ReturnType<typeof vi.fn>; applyBurn: ReturnType<typeof vi.fn>; isAlive: ReturnType<typeof vi.fn> } {
  let hp = opts.hp ?? 100;
  const alive = opts.alive ?? true;
  const mock = {
    isAlive: vi.fn(() => alive && hp > 0),
    getHp: vi.fn(() => hp),
    takeDamage: vi.fn((dmg: number) => { hp = Math.max(0, hp - dmg); }),
    applyBurn: vi.fn(),
    getPosition: vi.fn(() => ({ x: opts.x ?? 0, y: opts.y ?? 0 })),
    getLane: vi.fn(() => opts.lane ?? 'mid'),
  };
  return mock as typeof mock & MockEnemy;
}

// DamageContext.primaryTarget.model 은 EnemyModel 전체를 기대하지만 테스트
// 에선 위 subset 만 사용. 경계에서 한 번 narrowing helper 로 변환.
function asEnemyModel(m: MockEnemy): EnemyModel {
  return m as unknown as EnemyModel;
}

// ─── Shared context builder ───────────────────────────────────────────────────
function makeContext(overrides: Partial<DamageContext> = {}): DamageContext {
  const primary = makeMockEnemy({ id: 'primary', hp: 200 });
  return {
    primaryTarget: { id: 'primary', model: asEnemyModel(primary) },
    baseDamage: 100,
    heroLane: 'mid',
    getEnemiesInLane: vi.fn(() => []),
    getAllEnemies: vi.fn(() => []),
    onKill: vi.fn(),
    events: [],
    ...overrides,
  };
}

// ─── BurnModifier ─────────────────────────────────────────────────────────────
describe('BurnModifier', () => {
  it('applies burn to the primary target', () => {
    const ctx = makeContext();
    const mod = new BurnModifier(10, 3);
    mod.apply(ctx);
    expect(ctx.primaryTarget.model.applyBurn).toHaveBeenCalledWith(10, 3);
  });
});

// ─── ChainLightningModifier ───────────────────────────────────────────────────
describe('ChainLightningModifier', () => {
  it('does nothing when RNG fails chance check', () => {
    const ctx = makeContext();
    const mod = new ChainLightningModifier(2, 0.5, 0.8, () => 0.9); // rng > chance
    mod.apply(ctx);
    expect(ctx.events).toHaveLength(0);
  });

  it('damages nearby enemies up to maxTargets', () => {
    const enemy1 = makeMockEnemy({ hp: 100 });
    const enemy2 = makeMockEnemy({ hp: 100 });
    const enemy3 = makeMockEnemy({ hp: 100 });

    const laneEntries: [string, { model: EnemyModel }][] = [
      ['e1', { model: asEnemyModel(enemy1) }],
      ['e2', { model: asEnemyModel(enemy2) }],
      ['e3', { model: asEnemyModel(enemy3) }],
    ];

    const ctx = makeContext({
      getEnemiesInLane: vi.fn(() => laneEntries),
    });

    const mod = new ChainLightningModifier(2, 0.5, 0.8, () => 0.0); // rng < chance
    mod.apply(ctx);

    // maxTargets = 2, so only e1 and e2 should be hit
    expect(enemy1.takeDamage).toHaveBeenCalledWith(50); // 100 * 0.5
    expect(enemy2.takeDamage).toHaveBeenCalledWith(50);
    expect(enemy3.takeDamage).not.toHaveBeenCalled();
    expect(ctx.events).toHaveLength(2);
  });

  it('skips primary target and dead enemies', () => {
    const dead = makeMockEnemy({ hp: 0, alive: false });
    const alive = makeMockEnemy({ hp: 100 });
    dead.isAlive.mockReturnValue(false);

    const laneEntries: [string, { model: EnemyModel }][] = [
      ['primary', { model: asEnemyModel(dead) }],   // same id as primary — skip
      ['dead1', { model: asEnemyModel(dead) }],      // dead — skip
      ['alive1', { model: asEnemyModel(alive) }],
    ];

    const ctx = makeContext({
      getEnemiesInLane: vi.fn(() => laneEntries),
    });

    const mod = new ChainLightningModifier(3, 0.5, 1.0, () => 0.0);
    mod.apply(ctx);

    expect(alive.takeDamage).toHaveBeenCalledWith(50);
    expect(ctx.events).toHaveLength(1);
  });

  it('calls onKill when chain target dies', () => {
    const dying = makeMockEnemy({ hp: 10 });
    dying.isAlive
      .mockReturnValueOnce(true)   // alive check before hit
      .mockReturnValue(false);     // dead after damage

    const laneEntries: [string, { model: EnemyModel }][] = [
      ['dying1', { model: asEnemyModel(dying) }],
    ];

    const ctx = makeContext({
      getEnemiesInLane: vi.fn(() => laneEntries),
    });

    const mod = new ChainLightningModifier(1, 1.0, 1.0, () => 0.0);
    mod.apply(ctx);

    expect(ctx.onKill).toHaveBeenCalledWith(dying);
  });
});

// ─── ExplosiveModifier ────────────────────────────────────────────────────────
describe('ExplosiveModifier', () => {
  it('damages enemies within radius', () => {
    const close = makeMockEnemy({ x: 10, y: 0, hp: 100 });
    const allEnemies: [string, { model: any }][] = [
      ['close1', { model: close }],
    ];

    const ctx = makeContext({
      getAllEnemies: vi.fn(() => allEnemies),
    });
    ctx.primaryTarget.model.getPosition = vi.fn(() => ({ x: 0, y: 0 }));

    const mod = new ExplosiveModifier(50, 0.5);
    mod.apply(ctx);

    expect(close.takeDamage).toHaveBeenCalledWith(50); // 100 * 0.5
    expect(ctx.events).toHaveLength(1);
  });

  it('ignores enemies outside radius', () => {
    const far = makeMockEnemy({ x: 200, y: 0, hp: 100 });
    const allEnemies: [string, { model: any }][] = [
      ['far1', { model: far }],
    ];

    const ctx = makeContext({
      getAllEnemies: vi.fn(() => allEnemies),
    });
    ctx.primaryTarget.model.getPosition = vi.fn(() => ({ x: 0, y: 0 }));

    const mod = new ExplosiveModifier(50, 0.5);
    mod.apply(ctx);

    expect(far.takeDamage).not.toHaveBeenCalled();
    expect(ctx.events).toHaveLength(0);
  });

  it('calls onKill when splash target dies', () => {
    const dying = makeMockEnemy({ x: 10, y: 0, hp: 10 });
    dying.isAlive
      .mockReturnValueOnce(true)
      .mockReturnValue(false);

    const allEnemies: [string, { model: any }][] = [
      ['dying1', { model: dying }],
    ];

    const ctx = makeContext({
      getAllEnemies: vi.fn(() => allEnemies),
    });
    ctx.primaryTarget.model.getPosition = vi.fn(() => ({ x: 0, y: 0 }));

    const mod = new ExplosiveModifier(50, 1.0);
    mod.apply(ctx);

    expect(ctx.onKill).toHaveBeenCalledWith(dying);
  });

  it('skips the primary target', () => {
    const primary = makeMockEnemy({ x: 0, y: 0, hp: 200 });
    const allEnemies: [string, { model: EnemyModel }][] = [
      ['primary', { model: asEnemyModel(primary) }],
    ];

    const ctx = makeContext({
      primaryTarget: { id: 'primary', model: asEnemyModel(primary) },
      getAllEnemies: vi.fn(() => allEnemies),
    });
    ctx.primaryTarget.model.getPosition = vi.fn(() => ({ x: 0, y: 0 }));

    const mod = new ExplosiveModifier(50, 0.5);
    mod.apply(ctx);

    expect(primary.takeDamage).not.toHaveBeenCalled();
  });
});

// ─── CombatPipeline ───────────────────────────────────────────────────────────
describe('CombatPipeline.fromAttackModifiers', () => {
  it('returns empty pipeline when no modifiers set', () => {
    const mods: AttackModifiers = {
      additionalProjectiles: [],
      chainTargets: null,
      burnEffect: null,
      projectilePierce: null,
      projectileExplosive: null,
      projectileSplit: null,
      magicPeriodic: [],
    };
    const pipeline = CombatPipeline.fromAttackModifiers(mods);
    const ctx = makeContext();
    pipeline.execute(ctx); // should not throw
    expect(ctx.events).toHaveLength(0);
  });

  it('constructs BurnModifier when burnEffect is set', () => {
    const mods: AttackModifiers = {
      additionalProjectiles: [],
      chainTargets: null,
      burnEffect: { dps: 5, duration: 2 },
      projectilePierce: null,
      projectileExplosive: null,
      projectileSplit: null,
      magicPeriodic: [],
    };
    const pipeline = CombatPipeline.fromAttackModifiers(mods);
    const ctx = makeContext();
    pipeline.execute(ctx);
    expect(ctx.primaryTarget.model.applyBurn).toHaveBeenCalledWith(5, 2);
  });

  it('constructs ChainLightningModifier when chainTargets is set', () => {
    const chain1 = makeMockEnemy({ hp: 100 });
    const laneEntries: [string, { model: EnemyModel }][] = [
      ['e1', { model: asEnemyModel(chain1) }],
    ];

    const mods: AttackModifiers = {
      additionalProjectiles: [],
      chainTargets: { maxTargets: 1, damageRatio: 0.5, chance: 1.0 },
      burnEffect: null,
      projectilePierce: null,
      projectileExplosive: null,
      projectileSplit: null,
      magicPeriodic: [],
    };
    const pipeline = CombatPipeline.fromAttackModifiers(mods);
    const ctx = makeContext({ getEnemiesInLane: vi.fn(() => laneEntries) });
    pipeline.execute(ctx);
    expect(chain1.takeDamage).toHaveBeenCalledWith(50);
  });

  it('constructs ExplosiveModifier when projectileExplosive is set', () => {
    const nearby = makeMockEnemy({ x: 10, y: 0, hp: 100 });
    const allEnemies: [string, { model: any }][] = [
      ['e1', { model: nearby }],
    ];

    const mods: AttackModifiers = {
      additionalProjectiles: [],
      chainTargets: null,
      burnEffect: null,
      projectilePierce: null,
      projectileExplosive: { radius: 50, splashRatio: 0.5 },
      projectileSplit: null,
      magicPeriodic: [],
    };
    const pipeline = CombatPipeline.fromAttackModifiers(mods);
    const ctx = makeContext({ getAllEnemies: vi.fn(() => allEnemies) });
    ctx.primaryTarget.model.getPosition = vi.fn(() => ({ x: 0, y: 0 }));
    pipeline.execute(ctx);
    expect(nearby.takeDamage).toHaveBeenCalledWith(50);
  });
});

describe('CombatPipeline.execute', () => {
  it('runs all modifiers in order', () => {
    const order: number[] = [];
    const pipeline = new CombatPipeline();
    pipeline.add({ apply: () => { order.push(1); } });
    pipeline.add({ apply: () => { order.push(2); } });
    pipeline.add({ apply: () => { order.push(3); } });

    const ctx = makeContext();
    pipeline.execute(ctx);
    expect(order).toEqual([1, 2, 3]);
  });
});
