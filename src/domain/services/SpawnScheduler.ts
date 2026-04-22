import { GameClock } from './GameClock';
import { ScalingService } from './ScalingService';
import { CYCLE, SPECIAL_ENEMY_SCHEDULE, RANGED_ENEMY_SCHEDULE } from '../constants/BalanceConstants';
import type { Lane, EnemyType, SpawnCommand, SeedEventType } from '../interfaces/types';

// Pool definitions per cycle/phase
const BASE_POOL_EARLY: EnemyType[] = ['basic', 'rush', 'tank'];
const BASE_POOL_SPLIT: EnemyType[] = ['basic', 'rush', 'tank', 'split'];

const ALL_TYPES: EnemyType[] = ['basic', 'rush', 'tank', 'split', 'shifter', 'berserker', 'phantom', 'reflector', 'tunneler', 'archer', 'thrower'];

interface SeedEvent {
  type: SeedEventType;
  enemyPool: EnemyType[];
  eliteChanceOverride?: number;
  spawnModifierOverride?: number;
}

export class SpawnScheduler {
  private clock: GameClock;

  constructor() {
    this.clock = new GameClock();
  }

  private getSeedEvent(cycle: number, phase: number): SeedEvent | null {
    if (cycle === 2 && phase === 3) return { type: 'rush_swarm', enemyPool: ['rush'], spawnModifierOverride: 0.5 };
    if (cycle === 3 && phase === 2) return { type: 'elite_squad', enemyPool: ['basic'], eliteChanceOverride: 1.0 };
    if (cycle === 3 && phase === 3) return { type: 'tank_wall', enemyPool: ['tank'] };
    if (cycle === 3 && phase === 5) return { type: 'rush_berserker_combo', enemyPool: ['rush', 'berserker'] };
    if (cycle === 4 && phase === 2) return { type: 'berserker_pack', enemyPool: ['berserker'], eliteChanceOverride: 0 };
    if (cycle === 4 && phase === 5) return { type: 'elite_swarm', enemyPool: ['basic', 'rush', 'tank', 'split'], eliteChanceOverride: 0.6 };
    if (cycle === 5 && phase === 2) return { type: 'portal_chaos', enemyPool: ['tunneler', 'rush'] };
    if (cycle === 5 && phase === 4) return { type: 'all_elite', enemyPool: [...ALL_TYPES], eliteChanceOverride: 1.0 };
    if (cycle >= 6 && phase === 6) return { type: 'elite_explosion', enemyPool: [...ALL_TYPES], eliteChanceOverride: 1.0, spawnModifierOverride: 0.3 };
    return null;
  }

  getSpawnInterval(cycle: number, phase: number): number {
    const base = Math.max(
      CYCLE.spawnIntervalMin,
      CYCLE.spawnIntervalBase - (cycle - 1) * CYCLE.spawnIntervalDecay,
    );
    const seedEvent = this.getSeedEvent(cycle, phase);
    const modifier = seedEvent?.spawnModifierOverride ?? (CYCLE.phaseSpawnModifier[phase] ?? 1.0);
    return Math.floor(base * modifier);
  }

  shouldSpawn(elapsedMs: number, lastSpawnMs: number): boolean {
    const cycle = this.clock.getCycle(elapsedMs);
    const phase = this.clock.getPhase(elapsedMs);
    const interval = this.getSpawnInterval(cycle, phase);
    return (elapsedMs - lastSpawnMs) >= interval;
  }

  getEnemyType(elapsedMs: number, rng: () => number = Math.random): EnemyType {
    const cycle = this.clock.getCycle(elapsedMs);
    const phase = this.clock.getPhase(elapsedMs);

    // Seed event overrides pool
    const seedEvent = this.getSeedEvent(cycle, phase);
    if (seedEvent) {
      const pool = seedEvent.enemyPool;
      return pool[Math.floor(rng() * pool.length)];
    }

    // Cycle 1: single-type phases for phases 1-3
    if (cycle === 1) {
      if (phase === 1) return 'basic';
      if (phase === 2) return 'rush';
      if (phase === 3) return 'tank';
      // Phase 4: basic/rush/tank
      if (phase === 4) {
        const pool = BASE_POOL_EARLY;
        return pool[Math.floor(rng() * pool.length)];
      }
      // Phase 5 & 6: basic/rush/tank/split (no specials in cycle 1)
      const pool = BASE_POOL_SPLIT;
      return pool[Math.floor(rng() * pool.length)];
    }

    // Cycle 2+: always mixed
    // Build pool based on phase eligibility
    let pool: EnemyType[];

    if (phase <= 3) {
      // Phase 1-3 in cycle 2+: basic pool with split
      pool = [...BASE_POOL_SPLIT];
    } else {
      // Phase 4-6 in cycle 2+: include eligible specials + ranged (§4.6)
      pool = [...BASE_POOL_SPLIT];
      for (const [type, schedule] of Object.entries(SPECIAL_ENEMY_SCHEDULE)) {
        if (cycle >= schedule.startCycle && phase >= schedule.startPhase) {
          pool.push(type as EnemyType);
        }
      }
      for (const [type, schedule] of Object.entries(RANGED_ENEMY_SCHEDULE)) {
        if (cycle >= schedule.startCycle && phase >= schedule.startPhase) {
          pool.push(type as EnemyType);
        }
      }
    }

    return pool[Math.floor(rng() * pool.length)];
  }

  isElite(elapsedMs: number, rng: () => number = Math.random): boolean {
    const cycle = this.clock.getCycle(elapsedMs);
    const phase = this.clock.getPhase(elapsedMs);
    const seedEvent = this.getSeedEvent(cycle, phase);
    if (seedEvent && seedEvent.eliteChanceOverride !== undefined) {
      return rng() < seedEvent.eliteChanceOverride;
    }
    const wave = this.clock.getConceptualWave(elapsedMs);
    const chance = ScalingService.getEliteChance(wave);
    return rng() < chance;
  }

  getSpawnLane(rng: () => number = Math.random): Lane {
    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    return lanes[Math.floor(rng() * lanes.length)];
  }

  generateSpawn(elapsedMs: number, rng: () => number = Math.random): SpawnCommand {
    return this.generateSingleSpawn(elapsedMs, rng);
  }

  generateSpawns(elapsedMs: number, rng: () => number = Math.random): SpawnCommand[] {
    const phase = this.clock.getPhase(elapsedMs);
    const commands: SpawnCommand[] = [];

    // First spawn (always)
    commands.push(this.generateSingleSpawn(elapsedMs, rng));

    // Multi-lane chance
    const multiChance = CYCLE.multiLaneChance[phase];
    if (multiChance) {
      const roll = rng();
      if (roll < multiChance.triple) {
        // Triple: add 2 more spawns on different lanes
        commands.push(this.generateSingleSpawn(elapsedMs, rng));
        commands.push(this.generateSingleSpawn(elapsedMs, rng));
      } else if (roll < multiChance.triple + multiChance.double) {
        // Double: add 1 more spawn
        commands.push(this.generateSingleSpawn(elapsedMs, rng));
      }
    }

    return commands;
  }

  private generateSingleSpawn(elapsedMs: number, rng: () => number = Math.random): SpawnCommand {
    return {
      lane: this.getSpawnLane(rng),
      enemyType: this.getEnemyType(elapsedMs, rng),
      isElite: this.isElite(elapsedMs, rng),
    };
  }
}
