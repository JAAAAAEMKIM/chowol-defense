// Typed Event Definitions

import type { Augment, EnemyType, StatUpgrade } from './GameTypes';

// All game events with their payload types
export interface GameEvents {
  // Combat events
  'enemy:spawned': { enemyId: string; type: EnemyType; isElite: boolean };
  'enemy:damaged': { enemyId: string; damage: number; isCrit: boolean; remainingHp: number };
  'enemy:killed': { enemyId: string; type: EnemyType; isElite: boolean; xpGained: number };
  'enemy:reached_gate': { enemyId: string; type: EnemyType; damage: number };

  // Hero events
  'hero:attack': { targetId: string; damage: number; isCrit: boolean };
  'hero:skill_used': { skillKey: string; damage: number; targetsHit: number };
  'hero:level_up': { newLevel: number; choices: StatUpgrade[] };
  'hero:stat_upgraded': { upgrade: StatUpgrade };
  'hero:lane_changed': { lane: 'top' | 'mid' | 'bottom' };
  'hero:selected': { heroId: 'knight' | 'archer' };
  'hero:damaged': { damage: number; remainingHp: number };
  'hero:healed': { amount: number; currentHp: number };
  'hero:skill_key_pressed': { skillKey: string };

  // Gate events
  'gate:damaged': { damage: number; remainingHp: number };
  'gate:destroyed': { timeSurvived: number };

  // Progression events
  'xp:gained': { amount: number; total: number };
  'augment:offered': { choices: Augment[] };
  'augment:selected': { augment: Augment; slot: number };
  'augment:replaced': { oldAugment: Augment; newAugment: Augment; slot: number };
  'augment:removed': { augment: Augment; slot: number };
  'augment:cleared': Record<string, never>;

  // Difficulty events
  'difficulty:increased': { hpMultiplier: number; spawnRate: number; eliteChance: number };
  'difficulty:breakthrough': { time: number }; // 10-minute mark

  // Wave events
  'wave:started': { wave: number };
  'wave:completed': { wave: number; enemiesKilled: number };

  // Game state events
  'game:started': { timestamp: number };
  'game:paused': { timestamp: number };
  'game:resumed': { timestamp: number };
  'game:over': { finalScore: number; timeSurvived: number; cause: 'gate_destroyed' };
  'game:initial_augment': { level: number };

  // Score events
  'score:updated': { score: number; delta: number };
  'score:breakdown': { kills: number; time: number; augments: number; breakthrough: number };

  // UI events
  'ui:modal_opened': { modalType: 'levelup' | 'augment' | 'pause' | 'gameover' | 'howtoplay' };
  'ui:modal_closed': { modalType: 'levelup' | 'augment' | 'pause' | 'gameover' | 'howtoplay' };
}

// Type-safe event emitter interface
export type GameEventKey = keyof GameEvents;
export type GameEventPayload<K extends GameEventKey> = GameEvents[K];

// Event listener type
export type GameEventListener<K extends GameEventKey> = (payload: GameEvents[K]) => void;
