// Skill - 스킬 추상 베이스 클래스
// Skill은 Hero를 모름. 필요한 서비스를 개별 주입받음.

import type {
  IEffectService,
  IDamageService,
  IProjectileService,
  ITargetService,
  ITimer,
} from '../../services/interfaces';

/**
 * 스킬 실행에 필요한 서비스들 (개별 주입)
 */
export interface SkillServices {
  effect: IEffectService;
  damage: IDamageService;
  projectile: IProjectileService;
  target: ITargetService;
  timer: ITimer;
}

/**
 * 스킬 실행 컨텍스트 - Hero가 제공
 */
export interface SkillContext {
  baseAtk: number;
  heroX: number;
  heroY: number;
  currentLane: 'top' | 'mid' | 'bottom';
  wallX?: number; // 성벽 X 좌표 (일부 스킬에서 사용)
}

/**
 * Skill 추상 베이스 클래스
 * Hero를 참조하지 않음 - 서비스와 컨텍스트를 파라미터로 받음
 */
export abstract class Skill {
  /**
   * 스킬 실행
   * @param services - 필요한 서비스들 (개별 주입)
   * @param context - 실행 컨텍스트 (영웅 상태)
   */
  abstract execute(services: SkillServices, context: SkillContext): void;

  /**
   * 스킬 이름 (디버깅용)
   */
  abstract get name(): string;
}

export default Skill;
