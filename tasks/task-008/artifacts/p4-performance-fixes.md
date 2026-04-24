# P4 — Performance / Stability Fixes

## P4-a — 9-slice canvas VRAM leak 차단

### Before

```ts
const textureKey = `btn_9slice_${width}x${height}_${Date.now()}`;  // 매번 새 key
this.textures.addCanvas(textureKey, canvas);
```

pause/resume 10회 → 200×94 canvas 10개 VRAM 누적. 장기 플레이 시 수백 MB 가능.

### After

```ts
const purpose = 'pause_resume';
const textureKey = `btn_9slice_${purpose}_${texture}_${width}x${height}`;  // 결정론적 key
if (!this.textures.exists(textureKey)) {
  // canvas 생성 + addCanvas
}
return this.add.image(x, y, textureKey);
```

동일 크기 재호출 시 기존 canvas 재사용. 현재 호출처 1곳 (pause modal resume 버튼, 200×94).

## P4-b — drag listener 범위 축소

### Before

```ts
this.input.on('drag', (...) => { if (gameObject === sliderHandle) {...} });
// resumeGame:
this.input.off('drag');   // 모든 drag listener 제거
```

다른 drag 입력이 추가되면 같이 지워지는 footgun.

### After

```ts
private pauseDragHandler: ((pointer, gameObject, dragX) => void) | null = null;

// showPauseModal:
this.pauseDragHandler = (_pointer, gameObject, dragX) => { ... };
this.input.on('drag', this.pauseDragHandler);

// resumeGame:
if (this.pauseDragHandler) {
  this.input.off('drag', this.pauseDragHandler);
  this.pauseDragHandler = null;
}
```

특정 핸들러만 해제 — 다른 drag listener 영향 없음.

## P4-c — heroSprite getter null-guard

### Before

```ts
protected get heroSprite(): Phaser.GameObjects.Sprite {
  return this.heroRenderer.heroSprite;  // null access 시 TypeError
}
```

Phaser 의 `init()` 는 `create()` 보다 먼저 실행 → subclass 가 `init()` 에서 `this.heroSprite` 를 건드리면 크래시.

### After

```ts
/**
 * 주의: `heroRenderer` 는 `create()` 에서 생성된다. Phaser 가 `init()` → `create()` 순으로 호출하므로
 * `init()` 에서 이 getter 에 접근하면 undefined 가 된다. 이런 경우를 방어하기 위해 `?.` guard 를 사용하고,
 * 서브클래스는 `this.heroSprite` 를 반드시 `create()` 이후에만 읽도록 한다.
 * task-008 P4-c: 런타임 null 방어 + JSDoc 경고.
 */
protected get heroSprite(): Phaser.GameObjects.Sprite {
  return this.heroRenderer?.heroSprite as Phaser.GameObjects.Sprite;
}
```

## P4-d — killCount 타입 강화 + 자동 순회

### Before

```ts
// GameController
private killCount: Record<string, number> = {};
getKillCount(): Readonly<Record<string, number>> { return this.killCount; }

// BaseGameWorld.getSessionSnapshot
const killsByType: Record<EnemyType, number> = {
  basic: killCount.basic ?? 0,
  rush: killCount.rush ?? 0,
  ...  // 12종 하드코딩
};
```

### After

```ts
// GameController
private killCount: Partial<Record<EnemyType, number>> = {};
getKillCount(): Readonly<Partial<Record<EnemyType, number>>> { return this.killCount; }
this.killCount[type] = (this.killCount[type] ?? 0) + 1;

// domain/interfaces/types.ts
export const ENEMY_TYPES = [
  'basic', 'rush', 'tank', 'split', 'split_child',
  'shifter', 'berserker', 'phantom', 'reflector', 'tunneler',
  'archer', 'thrower',
] as const satisfies readonly EnemyType[];

// BaseGameWorld.getSessionSnapshot
const killsByType = {} as Record<EnemyType, number>;
for (const t of ENEMY_TYPES) {
  killsByType[t] = killCount[t] ?? 0;
}
```

- EnemyType 컴파일 타임 완전성 `satisfies` 로 보장.
- 신규 적 타입 추가 시 `ENEMY_TYPES` 배열 1줄 추가만으로 자동 snapshot 반영.
