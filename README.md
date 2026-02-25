# 지켜라! 초월 (Defend the Transcendence)

1인 오토 디펜스 웹 게임. 영웅이 자동으로 적을 공격하며, 플레이어는 레인 이동과 스킬 사용을 통해 초월의 문을 방어합니다.

**[게임 플레이](https://chowol-defense.vercel.app/) | [상세 문서](docs/)**

---

## 특징

### 게임플레이

- **자동 공격**: 영웅이 자동으로 가장 가까운 적을 공격
- **스킬 시스템**: 각 영웅마다 고유한 4개 스킬 (Q, W, E, R)
- **레인 이동**: 3개 레인을 자유롭게 이동하며 전략적 방어
- **증강 시스템**: 레벨업 시 총 39개의 강화 아이템 선택
- **점진적 난이도**: 초기부터 후기까지 7단계 난이도 곡선

### 영웅

- **기사 (Knight)**: 높은 체력과 공격력, 느린 공격 속도
- **궁수 (Archer)**: 낮은 체력, 빠른 공격 속도, 높은 크리티컬

각 영웅은 고유한 스킬을 가지고 있으며 서로 다른 플레이 스타일을 제공합니다.

### 증강 시스템

**39개 증강** (3가지 티어):
- **Silver** (12개): 기초 강화
- **Gold** (15개): 강력한 효과
- **Platinum** (12개): 게임 판도를 바꾸는 강력한 효과

증강은 레벨 5, 10, 15, 20, 25에서 선택할 수 있습니다.

### 연습 모드

게임 플레이 없이 증강과 스킬을 자유롭게 테스트:
- 무한 HP 허수아비
- 전체 39개 증강 토글
- 실시간 DPS 측정
- 티어별 필터

---

## 빠른 시작

### 설치

```bash
npm install
```

### 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:5173` 접속

### 빌드

```bash
npm run build
```

### 타입 체크

```bash
npm run typecheck
```

---

## 문서

| 문서 | 설명 |
|------|------|
| [게임 스펙](docs/GAME_SPEC.md) | 게임 메커니즘, 밸런스, 시스템 |
| [영웅 및 스킬](docs/HEROES_AND_SKILLS.md) | 각 영웅의 스탯과 스킬 상세 가이드 |
| [증강 완전 가이드](docs/AUGMENTS_GUIDE.md) | 39개 전체 증강 설명 및 조합 가이드 |
| [연습 모드 가이드](docs/PRACTICE_MODE_SPEC.md) | 연습 모드 사용법 및 테스트 시나리오 |
| [변경 이력](docs/CHANGELOG.md) | 개발 진행 사항 |
| [증강 V2 상세](docs/AUGMENT_SYSTEM_V2.md) | 증강 시스템 기술 구현 내용 |

---

## 기술 스택

- **프레임워크**: [Phaser 3](https://phaser.io/) - 2D 게임 엔진
- **언어**: [TypeScript](https://www.typescriptlang.org/)
- **빌드**: [Vite](https://vitejs.dev/)
- **에셋**: [TinySwords](https://pixel-poem.itch.io/tiny-swords) (Free Pack)

---

## 프로젝트 구조

```
src/
├── config/                # 게임 설정 및 상수
│   ├── Constants.ts       # 모든 밸런스 값
│   └── GameConfig.ts      # 게임 초기 설정
├── data/                  # 게임 데이터 정의
│   ├── SkillData.ts       # 8개 스킬 (2 영웅 × 4 스킬)
│   ├── AugmentData.ts     # 39개 증강
│   ├── EnemyData.ts       # 4종 적
│   └── HeroData.ts        # 영웅 초기 스탯
├── entities/              # 게임 엔티티
│   ├── Hero.ts            # 영웅 기본 클래스
│   ├── Enemy.ts           # 적 클래스
│   └── heroes/
│       ├── KnightHero.ts  # 기사 구현
│       └── ArcherHero.ts  # 궁수 구현
├── systems/               # 게임 시스템 (모듈화)
│   ├── ProjectileSystem.ts       # 투사체 발사
│   ├── CombatSystem.ts           # 피해 계산
│   ├── EffectSystem.ts           # 시각 이펙트
│   ├── MagicEffectSystem.ts      # 마법 효과
│   └── SecondaryWeaponSystem.ts  # 보조 무기
├── managers/              # 게임 관리자
│   ├── GameStateManager.ts   # 중앙 상태
│   ├── EventManager.ts       # 이벤트 시스템
│   ├── AudioManager.ts       # 사운드
│   ├── EffectManager.ts      # 이펙트 유틸
│   └── StorageManager.ts     # 로컬 스토리지
├── scenes/                # Phaser 씬
│   ├── BootScene.ts      # 에셋 로딩
│   ├── MenuScene.ts      # 메인 메뉴
│   ├── HeroSelectScene.ts # 영웅 선택
│   ├── GameScene.ts      # 메인 게임
│   ├── PracticeScene.ts  # 연습 모드
│   ├── GameOverScene.ts  # 게임 오버
│   ├── UIScene.ts        # UI 오버레이
│   └── BaseGameScene.ts  # 공통 로직
├── types/                 # TypeScript 타입
│   ├── GameTypes.ts      # 게임 타입 정의
│   └── Events.ts         # 이벤트 타입
└── main.ts                # 게임 진입점

docs/
├── GAME_SPEC.md                # 게임 스펙 (필독)
├── HEROES_AND_SKILLS.md        # 영웅 및 스킬 가이드
├── AUGMENTS_GUIDE.md           # 증강 완전 가이드
├── PRACTICE_MODE_SPEC.md       # 연습 모드 가이드
├── AUGMENT_SYSTEM_V2.md        # 기술 구현 상세
└── CHANGELOG.md                # 개발 이력
```

---

## 게임 방법

### 목표

초월의 문의 체력이 0이 되기 전에 가능한 한 오래 생존하세요.

### 조작

| 키 | 동작 |
|----|------|
| W / ↑ | 위 레인 이동 |
| S / ↓ | 아래 레인 이동 |
| Q / 1 | 스킬 1 발동 |
| W / 2 | 스킬 2 발동 |
| E / 3 | 스킬 3 발동 |
| R / 4 | 스킬 4 발동 (궁극기) |
| ESC / P | 일시정지 |

### 게임 진행

1. **메인 메뉴**: "게임 시작" 클릭
2. **영웅 선택**: 기사 또는 궁수 선택
3. **게임 플레이**:
   - 자동 공격으로 적 처치
   - 레인 이동으로 전략적 방어
   - 스킬로 강력한 공격 발동
4. **레벨업**: 경험치 축적으로 레벨업
5. **증강 선택**: 마일스톤(Lv5, 10, 15, 20, 25)에서 증강 선택
6. **생존**: 게이트 파괴 전까지 가능한 오래 생존

### 스코어링

```
최종 점수 = (처치 점수 + 시간 점수) × 증강 배수 + 돌파 보너스
```

- **처치 점수**: 적 처치 시 점수 획득
- **시간 점수**: 생존 시간에 따른 점수
- **증강 배수**: Silver +5%, Gold +10%, Platinum +20%
- **돌파 보너스**: 10분 생존 시 +10,000점

---

## 연습 모드

게임 플레이 없이 기능을 테스트하려면:

1. 메인 메뉴에서 **"연습 모드"** 클릭
2. 좌측 패널에서 증강 선택/해제
3. 실시간 DPS와 누적 피해량 확인
4. ESC로 메뉴 복귀

[연습 모드 상세 가이드](docs/PRACTICE_MODE_SPEC.md)를 참고하세요.

---

## 영웅 가이드

### 기사 (Knight)

**스탯**: HP 600 / ATK 25 / CRIT 10%

**스킬**:
- **Q. 대지 가르기** (×1.5 피해, 8초): 모든 레인 근접 공격
- **W. 폭주** (15초): 3초간 공격력+30%, 공속+50%, 체력 회복
- **E. 검기** (×2.0 피해, 12초): 현재 레인 전체 관통 공격
- **R. 초월의 분노** (×0.5 틱, 30초): 필드 전체 3초 지속 피해

**추천**: 초기 생존에 강함, 범위 공격으로 다중 적 처리 우수

### 궁수 (Archer)

**스탯**: HP 400 / ATK 30 / CRIT 15%

**스킬**:
- **Q. 멀티샷** (×0.6 발사당, 6초): 5발 연속 발사
- **W. 속사** (12초): 3초간 공격속도 2.5배 증가
- **E. 관통 사격** (×1.0, 10초): 모든 레인 관통형 투사체
- **R. 레이저 바주카** (×4.0, 25초): 모든 레인 강력한 일격

**추천**: 긴 사거리와 높은 크리티컬로 안전한 플레이, 고 DPS

[영웅 상세 가이드](docs/HEROES_AND_SKILLS.md)를 참고하세요.

---

## 증강 시스템

### Silver 티어 (기초)

기초적인 강화: 공격력, 속도, 치명타 확률 증가

추천: **강타** (공격력+15%), **신속의 일격** (공속+15%)

### Gold 티어 (중급)

강력한 효과: 다중 투사체, 연쇄 번개, 드론 등

추천: **연쇄 번개**, **요새** (방어), **기세** (누적)

### Platinum 티어 (상급)

게임 판도를 바꾸는 효과: 극한의 화력, 무적 방어 등

추천: **뇌신** (최고 DPS), **불멸의 문** (최고 방어), **초월** (모든 것 강화)

[증강 완전 가이드](docs/AUGMENTS_GUIDE.md)에서 39개 전부를 확인하세요.

---

## 개발 가이드

### 새로운 스킬 추가

1. `src/data/SkillData.ts`에 스킬 정의 추가
2. `src/types/GameTypes.ts`에 타입 추가 (필요시)
3. `src/scenes/GameScene.ts`에서 스킬 발동 로직 구현

### 새로운 증강 추가

1. `src/data/AugmentData.ts`에 증강 정의 추가
2. `src/types/GameTypes.ts`에서 `AugmentEffect` 타입 확장
3. `src/scenes/GameScene.ts`에서 증강 효과 로직 구현

### 밸런스 조정

모든 게임 상수는 `src/config/Constants.ts`에 위치합니다.
여기서 값을 변경하면 자동으로 전체 게임에 적용됩니다.

---

## 알려진 문제

- 연습 모드에서 레벨업 UI 없음 (레벨 1로 고정)
- 모바일 터치 지원 미흡

---

## 라이선스

이 프로젝트의 에셋:
- 게임 그래픽: [TinySwords](https://pixel-poem.itch.io/tiny-swords) (Free)
- 이펙트: [Super Pixel Effects](https://ansimuz.itch.io/12x12-super-pixel-effects)

---

## 기여

버그 리포트나 기능 제안은 이슈로 남겨주세요.

---

## 피드백

게임을 즐겨주세요! 피드백과 제안을 환영합니다.

**마지막 업데이트**: 2024년 2월 23일
