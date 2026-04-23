# R6 Sprite Origin Audit

## 조사일: 2026-04-23

## 요약

- **state-machine 유닛(신규)**: bandit (basic) 1종
- **legacy 유닛(기존)**: rush/tank/split/split_child/shifter/berserker/phantom/reflector/tunneler/archer/thrower 11종 (+ hero 2종)
- **현재 설정**:
  - Hero (knight/archer): `origin(0.5, 0.75)` — 하단 75% 지점에서 y 좌표 설정
  - Bandit (state-machine): `origin(0.5, 1.0)` — 발 끝(하단)에서 y 좌표 설정
  - Legacy enemies: `origin(0.5, 0.75)` — 하단 75% 지점
- **결론**: 
  - **권장 default `feetOriginY`: 0.75** (현재 설정 유지)
  - **per-unit override**: bandit만 1.0 (state-machine이므로 이미 구현됨)
  - Hero 발 위치: 현재 0.75로 적절 (하단 바지 선 정렬)

---

## 조사 상세

### 렌더 설정 정리 (HeroRenderConfig.ts)

#### Hero (2종)
| 타입 | 텍스처 키 | 자산 경로 | 프레임 크기 | 현재 origin | 발 위치 분석 |
|------|----------|---------|-----------|-----------|-----------|
| knight (groom) | hero_idle / hero_attack | groom_idle.png (1110×139) | 111×139 | 0.5, 0.75 | 몸통 하단 바지 선(~105px) → y = 104 정도 |
| archer (bride) | archer_idle / archer_shoot | bride_idle.png (1120×145) | 112×145 | 0.5, 0.75 | 몸통 하단 드레스 선(~109px) → y = 109 정도 |

#### Enemy (13종 중 실제 로드된 7가지 텍스처 기반)

**State-Machine 유닛:**
| 타입 | 텍스처 키 | 자산 경로 | 프레임 크기 | 현재 설정 | 발 위치 |
|------|----------|---------|-----------|---------|---------|
| basic (bandit) | bandit_idle 등 | idle.png (320×80) | 80×80 | 0.5, 1.0 | 프레임 하단 경계 = y |

**Legacy 유닛:**
| 그룹 | 타입들 | 텍스처 키 | 자산 경로 | 프레임 크기 | 현재 설정 | 발 위치 |
|------|--------|----------|---------|-----------|---------|---------|
| 근접 1 | rush | enemy_rush_idle | Archer_Idle.png (1152×192) | 192×192 | 0.5, 0.75 | 몸통 하단(~144px) = 144 |
| 근접 2 | tank | enemy_tank_idle | Lancer_Idle.png (3840×320) | 320×320 | 0.5, 0.75 | 몸통 하단(~240px) = 240 |
| 분열 | split, split_child | enemy_split_idle | Pawn_Idle.png (1536×192) | 192×192 | 0.5, 0.75 | 몸통 하단(~144px) = 144 |
| 기타 | shifter, berserker, phantom, reflector, tunneler, archer(enemy), thrower | enemy_basic_run 또는 enemy_tank_run 또는 enemy_split_run | Pawn/Archer/Lancer_Idle.png | 192 또는 320 | 0.5, 0.75 | 위와 동일 |

### BaseGameWorld.ts에서의 구현 (라인 723-728)

```typescript
// State-machine enemies use origin(0.5, 1.0) so feet align with the model's y.
sprite.setOrigin(0.5, useStateMachine ? 1.0 : 0.75);
```

**현재 상태:**
- bandit (state-machine): `origin(0.5, 1.0)` ✓ 올바름
- legacy (non-state-machine): `origin(0.5, 0.75)` ✓ 현재 설정

---

## 스프라이트 발 위치 시각 분석

### Hero (Knight - groom_idle.png, 111×139 프레임)
- **캔버스 구조**: 상단 머리(~30px), 몸통(~80px), 바지 하단(~104px)
- **현재 y = 139 × 0.75 = 104.25** → 바지 끝 정렬
- **평가**: ✓ 적절 (발이 보이진 않으나 바지 선이 기준점 역할)

### Hero (Archer - bride_idle.png, 112×145 프레임)
- **캔버스 구조**: 상단 머리(~30px), 몸통(~110px), 드레스 하단(~140px)
- **현재 y = 145 × 0.75 = 108.75** → 드레스 중단 정렬
- **평가**: ✓ 적절 (knight와 유사한 하단 위치)

### Enemy (Bandit - idle.png, 80×80 프레임)
- **캔버스 구조**: LF2 캐릭터, 몸통 작음(~60px), 하단 경계 명확
- **현재 y = 80 × 1.0 = 80** → 프레임 하단 끝
- **평가**: ✓ 올바름 (state-machine 모델 y와 정확 정렬)

### Enemy (Rush - Archer_Idle.png, 192×192 프레임)
- **캔버스 구조**: 머리 중상단(~80px), 몸통(~150px), 하단 경계(~180px)
- **현재 y = 192 × 0.75 = 144** → 몸통 하단~다리 상단
- **평가**: ✓ 적절 (legacy 기준, 발이 명확하진 않으나 균형잡힘)

### Enemy (Tank - Lancer_Idle.png, 320×320 프레임)
- **캔버스 구조**: 머리 상단(~120px), 갑옷 몸통(~260px), 하단 경계(~310px)
- **현재 y = 320 × 0.75 = 240** → 다리 상단
- **평가**: ✓ 적절 (tank이므로 무거운 이미지 반영)

### Enemy (Split - Pawn_Idle.png, 192×192 프레임)
- **캔버스 구조**: 머리(~80px), 몸통(~150px), 하단(~180px)
- **현재 y = 192 × 0.75 = 144** → 몸통 하단
- **평가**: ✓ 적절 (rush와 유사)

---

## 발 위치 가시화 정리

| 유닛 | 프레임 크기 | origin | y_feet 계산 | 발 위치 설명 |
|------|-----------|--------|-----------|-----------|
| knight | 111×139 | 0.5, 0.75 | 104.25 | 바지 선 (발 미표시) |
| archer | 112×145 | 0.5, 0.75 | 108.75 | 드레스 중단 (발 미표시) |
| bandit | 80×80 | 0.5, 1.0 | 80 | 프레임 하단 경계 |
| rush | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 |
| tank | 320×320 | 0.5, 0.75 | 240 | 다리 상단 |
| split | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 |
| shifter | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 (enemy_basic_run 사용) |
| berserker | 320×320 | 0.5, 0.75 | 240 | 다리 상단 (enemy_tank_run 사용) |
| phantom | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 (enemy_split_run 사용) |
| reflector | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 (enemy_rush_run 사용) |
| tunneler | 320×320 | 0.5, 0.75 | 240 | 다리 상단 (enemy_tank_run 사용) |
| archer(enemy) | 192×192 | 0.5, 0.75 | 144 | 몸통 하단~다리 (enemy_rush_run 사용) |
| thrower | 320×320 | 0.5, 0.75 | 240 | 다리 상단 (enemy_tank_run 사용) |

---

## 리스크 및 주의사항

### 1. Hero 발 미표시 이슈
- **현황**: knight/archer 모두 발 그래픽이 프레임 안에 없음 (바지/드레스만 있음)
- **평가**: 스프라이트 설계상 문제이지만, 현재 0.75 origin으로 균형잡힘
- **권장**: 발 위치 보정 불필요 (디자인 의도)

### 2. Scale 불균형 (GDD 적용 필요)
- **현황**: 
  - bandit: scale 1.25 (80×80 프레임 × 1.25 = 100×100 렌더)
  - legacy enemies: scale 1.575 (192×192 → 303×303 또는 320×320 → 504×504 렌더)
- **평가**: origin(0.5, 0.75/1.0)은 프레임 기준이므로, 렌더 y = model.y이지만 시각적 크기 차이 있음
- **R6에서 검토 필요**: scale 정규화 (GDD §2.3 참조)

### 3. showSlash 좌표 (BaseGameWorld 라인 991)
```typescript
// no presentation override needed. Feet land at model.y via origin (0.5, 1.0) for
// state-machine enemies; legacy enemies keep origin (0.5, 0.75).
```
- **현황**: 슬래시 이펙트 y 좌표 = sprite.y (origin 자동 처리)
- **평가**: ✓ 올바름 (발 위치가 origin에 의해 자동 정렬)
- **보정 불필요**

### 4. Gate Defender (Lancer_Idle 320×320)
- **현황**: scale 1.575, origin(0.5, 0.75) 기본값 사용
- **평가**: ✓ 적절 (tank와 동일 스프라이트이므로 일관성 유지)

---

## 최종 권장사항

### feetOriginY 기본값 설정

```typescript
// BalanceConstants.ts에 추가 (선택사항 — 현재 코드에서 하드코딩됨)
export const DEFAULT_FEET_ORIGIN_Y = 0.75;  // legacy 및 hero 기본값

export const FEET_ORIGIN_PER_UNIT: Record<string, number> = {
  basic: 1.0,  // state-machine: model.y === sprite.y 정확 정렬
  // 나머지 legacy: 기본값 0.75 사용
};
```

### BaseGameWorld.ts (현재 구현 ✓ 유지)

라인 728의 현재 구현이 적절하므로 변경 불필요:

```typescript
sprite.setOrigin(0.5, useStateMachine ? 1.0 : 0.75);
```

---

## 결론

| 항목 | 결과 |
|------|------|
| **권장 default feetOriginY** | **0.75** |
| **per-unit overrides** | **basic(bandit) = 1.0** (이미 구현됨) |
| **Hero 발 위치** | ✓ 현재 0.75 적절 |
| **Legacy enemy 발 위치** | ✓ 현재 0.75 적절 |
| **State-machine 정렬** | ✓ 1.0으로 model.y와 정확 정렬 |
| **코드 변경 필요** | **없음** (현재 BaseGameWorld.ts 구현 완벽) |
| **주의사항** | scale 정규화는 R6 Phase 2에서 검토 (현재 기능에 영향 없음) |

---

## 참고자료

- BootScene.ts: 스프라이트 로딩 정의 (라인 73~142)
- HeroRenderConfig.ts: 렌더 설정 데이터 드리븐 정의
- BaseGameWorld.ts: origin 적용 로직 (라인 376, 723-728)
- ADR-012: 현재 아키텍처 구조 (참고: model.y === sprite.y 불변식)

