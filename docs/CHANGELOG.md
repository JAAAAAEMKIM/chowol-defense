# 변경 이력 (Changelog)

## 2024-02-23: 시스템 아키텍처 리팩토링

### 리팩토링 목표
- GameScene과 PracticeScene 간 코드 중복 제거 (~1500줄)
- 관심사 분리 (Separation of Concerns)
- 재사용 가능한 시스템 모듈화

### 새로운 시스템 (`src/systems/`)

| 시스템 | 설명 | 주요 기능 |
|--------|------|-----------|
| `EffectSystem` | 시각 이펙트 | 피격, 폭발, 번개, 화염, 슬래시, 데미지 숫자 |
| `CombatSystem` | 전투 계산 | 피해, 크리티컬, 기세 스택, 처형자 효과 |
| `ProjectileSystem` | 투사체 발사 | 기본/다중/관통/폭발/분열 투사체 |
| `SecondaryWeaponSystem` | 보조 무기 | 드론, 분신, 포탑, 궤도 검, 근접 검 |
| `MagicEffectSystem` | 마법 효과 | 연쇄 번개, 화상, 유성우, 문 오라 |

### BaseGameScene 추상 클래스
- `src/scenes/BaseGameScene.ts` 생성
- 공통 게임 로직 통합: 영웅, 적, 전투, 입력
- GameScene과 PracticeScene의 부모 클래스로 사용 예정

### 아키텍처 개선
```
Before:
  GameScene (3200줄) ─── 모든 로직 혼재
  PracticeScene (2800줄) ─── GameScene 복사본

After:
  BaseGameScene (600줄) ─── 공통 로직
    ├── GameScene ─── 웨이브, 스코어, 게임오버
    └── PracticeScene ─── 허수아비, 증강 UI, DPS 통계

  Systems (독립 모듈):
    ├── EffectSystem (520줄)
    ├── CombatSystem (240줄)
    ├── ProjectileSystem (490줄)
    ├── SecondaryWeaponSystem (580줄)
    └── MagicEffectSystem (360줄)
```

### 파일 변경

| 파일 | 변경 내용 |
|------|----------|
| `src/systems/EffectSystem.ts` | **신규** - 모든 시각 이펙트 |
| `src/systems/CombatSystem.ts` | **신규** - 전투 계산 로직 |
| `src/systems/ProjectileSystem.ts` | **신규** - 투사체 발사 로직 |
| `src/systems/SecondaryWeaponSystem.ts` | **신규** - 보조 무기 관리 |
| `src/systems/MagicEffectSystem.ts` | **신규** - 마법 효과 관리 |
| `src/systems/index.ts` | **신규** - 시스템 export |
| `src/scenes/BaseGameScene.ts` | **신규** - 공통 게임 로직 |

### Phase 2-3 완료: Scene 상속 통합 ✅
- [x] GameScene을 BaseGameScene 상속으로 변경
- [x] PracticeScene을 BaseGameScene 상속으로 변경
- [x] 중복 코드 제거 (~1700줄)

### 최종 결과
| 파일 | Before | After | 감소 |
|------|--------|-------|------|
| GameScene.ts | ~3,200줄 | ~2,700줄 | -500줄 |
| PracticeScene.ts | ~2,000줄 | ~800줄 | -1,200줄 |
| **총합** | ~5,200줄 | ~3,500줄 | **-1,700줄** |

---

## 2024-02-23: 증강 시스템 V2 + 연습 모드

### 새로운 기능

#### 연습 모드 (Practice Mode)
- 무한 HP 허수아비로 증강 효과 테스트
- 39개 전체 증강 토글 선택 UI
- 실시간 DPS/총 피해량 통계 표시
- 티어별(Silver/Gold/Platinum) 증강 분류

#### 증강 시스템 확장 (27개 → 39개)
- **투사체 변형**: 이중/삼중/탄막 사격, 관통, 폭발, 분열탄
- **마법 효과**: 연쇄 번개, 화상, 유성우
- **보조무기**: 수호검, 드론, 분신
- **문 방어**: 가시 성벽, 결계, 포탑, 재생

#### 시각 효과 개선
- 11개 새 이펙트 에셋 추가 (epic_explosion, directional_impact 등)
- 모든 피격 이펙트 크기 2배 증가
- 관통 피격 시 시안색 방향성 이펙트
- 분열탄 arrow 스프라이트 + 회전 적용

### 수정된 파일

| 파일 | 변경 내용 |
|------|----------|
| `src/scenes/BootScene.ts` | 11개 새 이펙트 에셋 로드, 애니메이션 생성 |
| `src/scenes/GameScene.ts` | 증강 로직 구현, 분신/유성우/분열탄, 피격 이펙트 |
| `src/scenes/PracticeScene.ts` | **신규** - 연습 모드 씬 |
| `src/scenes/MenuScene.ts` | 연습 모드 버튼 추가 |
| `src/managers/EffectManager.ts` | **신규** - 이펙트 유틸리티 (미완성) |
| `src/managers/GameStateManager.ts` | 증강 제거/초기화 메서드 추가 |
| `src/types/GameTypes.ts` | AugmentEffect 타입 확장 |
| `src/data/AugmentData.ts` | 39개 증강 정의 |

### 알려진 문제 (Technical Debt)

#### 코드 중복
- GameScene과 PracticeScene 간 증강 로직 중복 (~1500줄)
- 동일한 이펙트 메서드가 양쪽에 존재

#### 관심사 분리 부족
- 전투 로직, UI, 이펙트가 Scene 클래스에 혼재
- 적/영웅/투사체 관련 로직이 분리되지 않음
- 게임 모드 변경 시 코드 재사용 어려움

### 다음 작업: 리팩토링 계획

1. **CombatSystem** - 전투/피해 계산 로직 분리
2. **ProjectileManager** - 투사체 생성/관리 분리
3. **EnemyManager** - 적 생성/업데이트 분리
4. **AugmentProcessor** - 증강 효과 처리 분리
5. **BaseGameScene** - 공통 게임 로직 추상화

---

## 이전 버전

### 2024-02-22: UI 에셋 적용
- 9-slice 버튼 시스템 구현
- 픽셀아트 에셋 적용

### 2024-02-21: 초기 구현
- 기본 게임 루프
- 레인 시스템
- 웨이브 시스템
- 스킬 시스템
