// WaveController - Wave progression and enemy spawning logic
import type { Lane } from '../types/GameTypes';
import type { ITimer } from '../services/interfaces';
import { LANE_ORDER } from '../config/Constants';

export interface WaveConfig {
  baseEnemyCount: number;
  spawnInterval: number;
  difficultyMultiplier: number;
}

export interface WaveControllerDeps {
  timer: ITimer;
  onSpawnEnemy: (lane: Lane, type: string, isElite: boolean) => void;
  onWaveComplete: (waveNumber: number) => void;
  getEnemyCount: () => number;
}

const DEFAULT_CONFIG: WaveConfig = {
  baseEnemyCount: 10,
  spawnInterval: 2000, // 2 seconds between spawns
  difficultyMultiplier: 1.2,
};

export class WaveController {
  private currentWave: number = 0;
  private isSpawning: boolean = false;
  private enemiesSpawned: number = 0;
  private enemiesPerWave: number = 0;
  private spawnTimer: number = 0;

  private readonly config: WaveConfig;
  private readonly deps: WaveControllerDeps;

  constructor(deps: WaveControllerDeps, config?: Partial<WaveConfig>) {
    this.deps = deps;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // Wave 관리
  startWave(waveNumber: number): void {
    this.currentWave = waveNumber;
    this.isSpawning = true;
    this.enemiesSpawned = 0;
    this.spawnTimer = 0;

    // Calculate enemies per wave with difficulty scaling
    this.enemiesPerWave = Math.floor(
      this.config.baseEnemyCount * Math.pow(this.config.difficultyMultiplier, waveNumber - 1)
    );
  }

  getCurrentWave(): number {
    return this.currentWave;
  }

  isWaveActive(): boolean {
    return this.isSpawning;
  }

  // 업데이트
  update(time: number): void {
    if (!this.isSpawning) return;

    this.spawnTimer += time;

    // Check if it's time to spawn
    if (this.spawnTimer >= this.config.spawnInterval) {
      this.spawnTimer = 0;

      if (this.enemiesSpawned < this.enemiesPerWave) {
        const lane = this.getRandomLane();
        const type = this.getEnemyTypeForWave(this.currentWave);
        const isElite = this.shouldSpawnElite(this.currentWave);

        this.deps.onSpawnEnemy(lane, type, isElite);
        this.enemiesSpawned++;
      } else {
        // All enemies spawned, check if wave is complete
        if (this.deps.getEnemyCount() === 0) {
          this.completeWave();
        }
      }
    }
  }

  private completeWave(): void {
    this.isSpawning = false;
    this.deps.onWaveComplete(this.currentWave);
  }

  // 적 타입 결정
  private getEnemyTypeForWave(wave: number): string {
    const roll = Math.random();

    // Wave 1-3: basic만
    if (wave <= 3) {
      return 'basic';
    }

    // Wave 4-6: basic + rush
    if (wave <= 6) {
      if (roll < 0.7) return 'basic';
      return 'rush';
    }

    // Wave 7-9: basic + rush + tank
    if (wave <= 9) {
      if (roll < 0.5) return 'basic';
      if (roll < 0.8) return 'rush';
      return 'tank';
    }

    // Wave 10+: 모든 타입
    if (roll < 0.3) return 'basic';
    if (roll < 0.55) return 'rush';
    if (roll < 0.80) return 'tank';
    return 'split';
  }

  private shouldSpawnElite(wave: number): boolean {
    // Elite chance increases with wave number
    const baseChance = 0.05; // 5% base
    const chancePerWave = 0.02; // +2% per wave
    const maxChance = 0.35; // Cap at 35%

    const eliteChance = Math.min(
      baseChance + (wave - 1) * chancePerWave,
      maxChance
    );

    return Math.random() < eliteChance;
  }

  private getRandomLane(): Lane {
    const index = Math.floor(Math.random() * LANE_ORDER.length);
    return LANE_ORDER[index];
  }
}
