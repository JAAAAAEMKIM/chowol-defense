# 변경 이력 (Changelog)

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
