/**
 * Sprite Lab — Registry Types
 *
 * 이 파일은 sprite-lab 패키지 내부의 SSoT이다.
 * 본 게임 코드는 `src/spriteLab/registry`를 import해서 소비할 수 있지만,
 * 이 파일이 본 게임 내부 타입(예: HeroRenderConfig, EnemyRenderConfig)에
 * 의존해서는 안 된다. (단방향 의존: main game → sprite-lab)
 */

/**
 * 단일 애니메이션 정의.
 * sheetPath 는 `/public` 을 루트로 하는 상대 경로 (예: 'assets/sprites/lf2/bandit/idle.png')
 * 1프레임짜리 정적 이미지도 endFrame=0 으로 표현 가능.
 */
export interface AnimationDef {
  readonly sheetPath: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  /** inclusive. 기본 0. */
  readonly startFrame?: number;
  /** inclusive. 0 = 1프레임짜리. */
  readonly endFrame: number;
  readonly fps: number;
  readonly loop: boolean;
  /** 선택: 이 애니메이션에만 적용되는 origin override (엔트리 origin 보다 우선). */
  readonly origin?: { x: number; y: number };
}

/** GDD §4.7 상태머신에 맞춘 키. 필요 시 확장 가능. */
export type UnitState = 'idle' | 'walk' | 'attack' | 'attacked' | 'death';

export interface UnitEntry {
  readonly kind: 'unit';
  /** registry 전역에서 유일해야 함. */
  readonly id: string;
  readonly displayName: string;
  /** UI 트리에서 묶이는 카테고리 라벨 (예: '적 / 일반', '영웅'). */
  readonly group: string;
  /** 기본 1. Phaser sprite.setScale 에 그대로 들어감. */
  readonly scale?: number;
  /** 기본 { x: 0.5, y: 0.5 }. */
  readonly origin?: { x: number; y: number };
  /** 상태별 애니메이션. 모든 상태가 필수는 아니다. */
  readonly states: Partial<Record<UnitState, AnimationDef>>;
  /** 선택: 노트/비고 (UI 에 표시됨). */
  readonly note?: string;
}

export interface ProjectileEntry {
  readonly kind: 'projectile';
  readonly id: string;
  readonly displayName: string;
  readonly group?: string;
  readonly scale?: number;
  readonly origin?: { x: number; y: number };
  /** 비행 중 재생 (보통 loop). */
  readonly flight: AnimationDef;
  /** 피격 시 재생 (보통 one-shot). 없을 수도 있음. */
  readonly impact?: AnimationDef;
  /** 투사체가 공중 소멸하는 애니메이션 (impact 와 구분). 없을 수도 있음. */
  readonly dissipate?: AnimationDef;
  readonly note?: string;
}

export type SpriteEntry = UnitEntry | ProjectileEntry;

/** 각 엔트리에서 재생 가능한 슬롯 리스트를 뽑는 헬퍼가 필요한 UI 쪽에서 사용. */
export function listSlotsOf(entry: SpriteEntry): readonly string[] {
  if (entry.kind === 'unit') {
    return (Object.keys(entry.states) as UnitState[]).filter((k) => entry.states[k]);
  }
  const slots: string[] = ['flight'];
  if (entry.impact) slots.push('impact');
  if (entry.dissipate) slots.push('dissipate');
  return slots;
}

export function getAnimation(entry: SpriteEntry, slot: string): AnimationDef | undefined {
  if (entry.kind === 'unit') {
    return entry.states[slot as UnitState];
  }
  if (slot === 'flight') return entry.flight;
  if (slot === 'impact') return entry.impact;
  if (slot === 'dissipate') return entry.dissipate;
  return undefined;
}
