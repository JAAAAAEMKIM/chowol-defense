// UI 커맨드 채널 전용 타입 스텁.
// task-009 UI 복원: `ui:modal_opened/closed` 는 구독자 0건 dead 경로였음 — 제거.
// domain 게임상태 이벤트는 `GameController` + `BaseGameWorld.onGameEvent` 경유.

import type { Augment } from '../domain/interfaces/types';

// UI 커맨드 전용 이벤트 맵. 현재 augment:selected 는 내부 참조 없으나 Augment 타입 dependency 보존.
export interface GameEvents {
  'augment:selected': { augment: Augment; slot: number };
}

export type GameEventKey = keyof GameEvents;
export type GameEventPayload<K extends GameEventKey> = GameEvents[K];
export type GameEventListener<K extends GameEventKey> = (payload: GameEvents[K]) => void;
