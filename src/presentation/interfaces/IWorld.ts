// IWorld — UIScene/UI 패널이 월드에 접근하는 단일 진입점 (ADR-013).
//
// 설계 원칙
// - 읽기 경로는 **스냅샷 value object** 를 반환한다. UI 가 live domain 모델을 잡지 않는다.
// - 쓰기 경로는 **명령형 메서드** 만 노출한다. UI 가 state 를 직접 변이하지 않는다.
// - Phaser 의존 없음. 구현은 BaseGameWorld/GameWorld/PracticeWorld 가 담당한다.
//
// 주입 경로: HeroSelectScene → target scene(GameWorld/PracticeWorld) 의 create() 내부에서
//   `this.scene.launch('UIScene', { world: this })` 로 넘긴다 (A안).

import type {
  HeroSnapshot,
  GateSnapshot,
  SessionSnapshot,
  Augment,
  StatUpgrade,
  Lane,
  HeroType,
  SkillKey,
} from '../../domain/interfaces/types';
import type { GameEvent } from '../../domain/services/GameController';

// UIScene 이 구독하는 domain 이벤트 핸들러.
// BaseGameWorld.update() 의 이벤트 팬아웃에서 호출된다.
export type WorldEventListener = (event: GameEvent) => void;

export interface IWorld {
  // ── read: scalar ─────────────────────────────────────────
  isReady(): boolean;
  isPaused(): boolean;
  isGameOver(): boolean;
  getLevel(): number;
  getXP(): number;
  getXPToNextLevel(): number;
  getScore(): number;
  /** elapsed game time in ms (== GameController.getElapsedMs()) */
  getTime(): number;
  /** lane y coordinate helper (domain SSoT 경유) */
  laneY(lane: Lane): number;
  getHeroType(): HeroType;

  // ── read: snapshots ─────────────────────────────────────
  getHeroSnapshot(): HeroSnapshot;
  getGateSnapshot(): GateSnapshot;
  getSessionSnapshot(): SessionSnapshot;
  getAugmentSnapshot(): readonly Augment[];

  // ── read: derived ───────────────────────────────────────
  /** 현재 augment + buff 상태를 반영한 스킬 쿨다운 잔여(ms). */
  getSkillCooldown(key: SkillKey): number;
  /** augment cooldown-reduction 등을 감안한 multiplier (0~1). 1 = 감소 없음. */
  getCooldownMultiplier(): number;

  // ── write: game flow ────────────────────────────────────
  pause(): void;
  resume(): void;

  // ── write: hero ─────────────────────────────────────────
  moveHeroUp(): void;
  moveHeroDown(): void;
  useSkill(key: SkillKey): void;
  selectStatUpgrade(upgrade: StatUpgrade): void;
  selectAugment(augment: Augment): void;
  removeAugment(id: string): void;

  // ── event bus (domain → UI) ────────────────────────────
  on(listener: WorldEventListener): void;
  off(listener: WorldEventListener): void;
}
