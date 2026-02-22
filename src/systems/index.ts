// Systems - 재사용 가능한 게임 시스템 모듈
// GameScene과 PracticeScene에서 공통으로 사용

export { EffectSystem } from './EffectSystem';
export type { Point } from './EffectSystem';

export { CombatSystem } from './CombatSystem';
export type { DamageResult, CombatConfig } from './CombatSystem';

export { ProjectileSystem } from './ProjectileSystem';
export type { ProjectileTarget, ProjectileCallbacks } from './ProjectileSystem';

export { SecondaryWeaponSystem } from './SecondaryWeaponSystem';
export type { SecondaryTarget, SecondaryWeaponCallbacks } from './SecondaryWeaponSystem';

export { MagicEffectSystem } from './MagicEffectSystem';
export type { MagicTarget, MagicEffectCallbacks } from './MagicEffectSystem';
