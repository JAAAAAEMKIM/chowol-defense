// Modules - 게임 로직 모듈
// Scene은 Shell로서 이 모듈들을 조합만 함

export { GameModule } from './GameModule';
export type { GameModuleDeps } from './GameModule';

export { CombatController } from './CombatController';

export { EnemyController } from './EnemyController';
export type { EnemyPool, EnemyControllerDeps } from './EnemyController';

export { WaveController } from './WaveController';
export type { WaveConfig, WaveControllerDeps } from './WaveController';
