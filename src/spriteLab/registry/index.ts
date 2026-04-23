export * from './types';
export { UNITS } from './units';
export { PROJECTILES } from './projectiles';

import { UNITS } from './units';
import { PROJECTILES } from './projectiles';
import type { SpriteEntry } from './types';

/**
 * 전체 스프라이트 카탈로그.
 * 본 게임에서 소비할 경우 이 배열을 import 해서 id 로 lookup.
 */
export const SPRITE_REGISTRY: readonly SpriteEntry[] = [
  ...UNITS,
  ...PROJECTILES,
];

export function findEntry(id: string): SpriteEntry | undefined {
  return SPRITE_REGISTRY.find((e) => e.id === id);
}
