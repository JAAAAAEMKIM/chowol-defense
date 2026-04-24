# P2 — Wave + Breakthrough Domain SSoT (ADR-017)

## 이벤트 계약

### `wave_changed`

```ts
{ type: 'wave_changed'; wave: number; previousWave: number }
```

- **발행자**: `GameController.tick()` 초입, `clock.getConceptualWave(elapsedMs) !== this.lastConceptualWave` 인 순간.
- **빈도**: wave 전이 당 1회. 초기 elapsedMs=0 시점의 wave(=1) 는 emit 하지 않음 (이미 initial 상태).
- **payload 의미**:
  - `wave`: 새 wave (1-indexed).
  - `previousWave`: 직전 wave (UI 애니메이션 방향 결정 시 활용 가능).
- **소비자**: UIScene.worldListener → `waveText.setText('Wave N')`.

### `breakthrough_reached`

```ts
{ type: 'breakthrough_reached'; thresholdMs: number; elapsedMs: number }
```

- **발행자**: `GameController.tick()` 에서 `elapsedMs >= SCORE.breakthroughTime (600_000ms)` 최초 통과 시.
- **빈도**: 세션 당 1회. `breakthroughAnnounced` flag 로 중복 차단.
- **payload 의미**:
  - `thresholdMs`: 경계값 (600_000 고정).
  - `elapsedMs`: 실제 도달 시점 (tick 간격에 따라 600_000 이상 값).
- **소비자**: UIScene.worldListener → `showBreakthroughAnnouncement()` 풀스크린 연출.

### `initial_augment_required`

```ts
{ type: 'initial_augment_required'; level: number }
```

- **발행자**: `GameController.tick()` 첫 호출, practiceMode=false 세션.
- **빈도**: 세션 당 1회. `initialAugmentEmitted` flag 로 중복 차단.
- **payload 의미**: `level`: 증강 확률 테이블 키 (초기 = 1).
- **소비자**: UIScene.worldListener → `showAugmentModal(1)`.

## IWorld 확장

```ts
// src/presentation/interfaces/IWorld.ts
interface IWorld {
  ...
  /** task-008 P2-a / ADR-017: conceptual wave (1-indexed). 120s cycle · 20s phase 기반. */
  getCurrentWave(): number;
  ...
}
```

BaseGameWorld 구현: `this.gameController?.getCurrentWave() ?? 1`.

## SessionSnapshot 확장

```ts
interface SessionSnapshot {
  ...
  /** task-008 P2-a: UI Wave HUD 복원을 위해 current wave (1-indexed) 를 스냅샷에 포함. */
  readonly wave: number;
  ...
}
```

`BaseGameWorld.getSessionSnapshot` 이 `this.gameController.getCurrentWave()` 로 채움. GameOverScene 통계에 추후 활용 가능.

## 테스트 위치

- `src/domain/__tests__/integration/WaveChangedEvent.test.ts` (3 케이스)
  - 첫 phase 종료 시 wave 1→2 전이
  - `getCurrentWave()` 와 이벤트 일관성
  - 중복 emit 없음 (각 wave 당 정확히 1회)
- `src/domain/__tests__/integration/Breakthrough.test.ts` (2 케이스)
  - 600s 미만에서는 emit 0
  - 600s 돌파 시 정확히 1회 emit

## UX 복원 증거

UIScene 변경:
- `waveText` 필드 복원 (createTopHUD 내 `padding + 140, y + 6` 위치, font 20px NeoDGM).
- `showBreakthroughAnnouncement()` 메서드 복원 (풀스크린 golden overlay + "BREAKTHROUGH!" + "10분 돌파 — 난이도 상승!" 서브타이틀 + Back.easeOut 애니메이션).
- `worldListener` switch-case 에 3종 분기 추가.

## 검증

- tsc 0 errors
- vitest: `WaveChangedEvent.test.ts` 3/3 pass, `Breakthrough.test.ts` 2/2 pass
- 전체 suite: 943/944 pass (1 기존 skip 유지)
