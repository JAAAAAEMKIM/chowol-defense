export * from './types';
export { UNITS } from './units';
export { PROJECTILES } from './projectiles';

import { UNITS } from './units';
import { PROJECTILES } from './projectiles';
import type { SpriteEntry } from './types';

/**
 * 빌트인 스프라이트 카탈로그 (정적).
 */
export const BUILTIN_REGISTRY: readonly SpriteEntry[] = [
  ...UNITS,
  ...PROJECTILES,
];

/** Cutter 에서 생성된 동적 entry 들. Sprite Lab init 시 runtime 주입. */
const dynamicEntries: SpriteEntry[] = [];

/** 현재 전체 registry (builtin + dynamic). 매 호출 시 최신 view. */
export function getRegistry(): readonly SpriteEntry[] {
  return [...BUILTIN_REGISTRY, ...dynamicEntries];
}

/** Cutter 로드 결과를 등록. 같은 id 는 덮어쓰기. */
export function registerDynamic(entries: readonly SpriteEntry[]): void {
  for (const e of entries) {
    const existing = dynamicEntries.findIndex((d) => d.id === e.id);
    if (existing >= 0) dynamicEntries[existing] = e;
    else dynamicEntries.push(e);
  }
}

export function findEntry(id: string): SpriteEntry | undefined {
  return getRegistry().find((e) => e.id === id);
}

/** 하위 호환: 기존 코드가 SPRITE_REGISTRY 를 기대. getRegistry() 권장. */
export const SPRITE_REGISTRY: readonly SpriteEntry[] = BUILTIN_REGISTRY;
