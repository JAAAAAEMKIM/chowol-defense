# Sprite Lab

개발자용 스프라이트/애니메이션 프리뷰 도구.

## 실행

메인 게임과 **완전히 분리된 dev 서버 / 빌드**를 사용합니다.

```bash
npm run dev:lab       # http://localhost:3100/sprite-lab.html (자동 오픈)
npm run build:lab     # dist-sprite-lab/ 에 산출
npm run preview:lab   # 빌드 산출 프리뷰
```

메인 게임은 별개:
```bash
npm run dev           # http://localhost:3000/
npm run build         # dist/ (sprite-lab 코드 제외)
```

본 게임 번들과 sprite-lab 번들은 서로의 모듈을 일절 포함하지 않습니다. `src/spriteLab/` 코드는 본 게임 코드(`src/domain`, `src/presentation`, `src/scenes`, `src/managers`, `src/entities`, `src/behaviors`, `src/data`)를 일절 import 하지 않습니다.

의존 방향은 단방향: **main game → sprite-lab** (반대 금지).

## 새 스프라이트 등록

### 유닛 (idle/walk/attack/attacked/death)

`src/spriteLab/registry/units.ts` 에 항목을 추가하세요. 모든 상태가 필수는 아닙니다.

```ts
{
  kind: 'unit',
  id: 'my_new_enemy',
  displayName: '새 적',
  group: '적 / 일반',     // UI 트리에서 묶일 라벨
  scale: 1.25,
  origin: { x: 0.5, y: 0.75 },
  states: {
    idle: {
      sheetPath: 'assets/sprites/my_enemy/idle.png',
      frameWidth: 64, frameHeight: 64,
      endFrame: 3,        // 0~3 → 4프레임
      fps: 10, loop: true,
    },
    // walk/attack/attacked/death 는 필요한 것만
  },
},
```

### 투사체 (flight + impact)

`src/spriteLab/registry/projectiles.ts`:

```ts
{
  kind: 'projectile',
  id: 'my_bullet',
  displayName: '마법탄',
  flight: {
    sheetPath: 'assets/projectiles/my_bullet.png',
    frameWidth: 32, frameHeight: 32,
    endFrame: 3, fps: 12, loop: true,
  },
  impact: {                // 선택
    sheetPath: 'assets/effects/my_bullet_impact.png',
    frameWidth: 64, frameHeight: 64,
    endFrame: 5, fps: 15, loop: false,
  },
},
```

### 프레임 수 계산

```
frames = endFrame - (startFrame ?? 0) + 1
```

스프라이트 시트 전체 가로폭 / frameWidth 를 계산하면 프레임 수가 나옵니다. 거기서 -1 한 값이 `endFrame`.

## UI 기능

- **좌측 트리** — 카테고리(유닛/투사체) → 그룹 → 엔트리. 상단 검색으로 필터.
- **상태 칩** — 등록된 상태만 버튼으로 표시.
- **FPS / Scale / Loop / Flip** — 실시간 토글.
- **Origin / BBox** — 렌더 기준점과 바운딩 박스 표시.
- **프레임 스크러버** — 직접 프레임을 점프하거나 스텝 재생.
- **메타데이터** — 등록된 entry 원본 JSON 확인.

## 본 게임이 Sprite Lab 자산을 소비하는 방법

sprite-lab registry 는 SSoT 이므로, 본 게임 코드에서 import 해서 사용할 수 있습니다.

```ts
// 본 게임 코드 예시 (src/scenes/BootScene.ts 등)
import { SPRITE_REGISTRY, findEntry } from '@/../src/spriteLab/registry';

const entry = findEntry('bandit');
if (entry?.kind === 'unit') {
  const idle = entry.states.idle;
  if (idle) {
    this.load.spritesheet('bandit_idle', idle.sheetPath, {
      frameWidth: idle.frameWidth,
      frameHeight: idle.frameHeight,
    });
  }
}
```

> ⚠️ 이 통합은 **점진적**으로 진행합니다. 현재는 본 게임 `BootScene` 이 자체 하드코딩을 유지하고 있으며, sprite-lab 쪽 registry 와 수치가 맞는지 육안 확인 단계입니다. 추후 본 게임을 sprite-lab registry 로 마이그레이션하는 작업을 별도 PR 로 진행할 예정입니다.

## 경계 규칙 (NEVER break)

1. `src/spriteLab/` 안에서 본 게임 코드를 import 하지 않는다.
2. `src/spriteLab/` 안에서 `public/assets` 외 경로를 sheetPath 로 지정하지 않는다.
3. Phaser 외 프레임워크 의존성을 추가하지 않는다 (DOM 은 vanilla JS/CSS).
4. 본 게임 번들과 분리된 Vite 엔트리 (`sprite-lab.html`) 를 유지한다.
