# 지켜라! 초월 (Chowol Defense) - 아키텍처 문서

## 개요
- **게임 타입**: 타워 디펜스 / 로그라이크 / 아케이드
- **기술 스택**: Vite + TypeScript + Phaser 3
- **테스트**: Vitest (441개 테스트)

---

## 디렉토리 구조

```
src/
├── config/          # 게임 설정 및 밸런스 값
│   ├── Constants.ts    # 모든 밸런스 값, 스탯
│   └── GameConfig.ts   # Phaser 설정
│
├── types/           # TypeScript 타입 정의
│   ├── GameTypes.ts    # 핵심 타입 (Hero, Enemy, Augment, Skill)
│   └── Events.ts       # 타입 안전 이벤트 정의
│
├── entities/        # 게임 엔티티 (스프라이트 + 로직)
│   ├── Entity.ts       # 추상 기본 클래스
│   ├── Hero.ts         # 영웅 추상 클래스
│   ├── Gate.ts         # 문/성벽
│   ├── heroes/
│   │   ├── KnightHero.ts  # 근접 AoE 영웅
│   │   └── ArcherHero.ts  # 원거리 영웅
│   └── enemies/
│       ├── Enemy.ts       # 적 추상 클래스
│       ├── BasicEnemy.ts  # 기본 적
│       ├── RushEnemy.ts   # 빠른 적
│       ├── TankEnemy.ts   # 탱커 적
│       └── SplitEnemy.ts  # 분열 적
│
├── managers/        # 싱글톤 상태 관리자
│   ├── GameStateManager.ts  # 중앙 게임 상태
│   ├── EventManager.ts      # 이벤트 버스
│   ├── AudioManager.ts      # 사운드 관리
│   ├── EffectManager.ts     # 화면 이펙트
│   └── StorageManager.ts    # 로컬 저장소
│
├── systems/         # 게임 로직 시스템 (무상태)
│   ├── CombatSystem.ts         # 데미지 계산
│   ├── ProjectileSystem.ts     # 투사체 발사
│   ├── EffectSystem.ts         # 시각 효과
│   ├── MagicEffectSystem.ts    # 마법 효과
│   └── SecondaryWeaponSystem.ts # 보조무기
│
├── scenes/          # Phaser 씬
│   ├── BootScene.ts        # 에셋 로딩
│   ├── MenuScene.ts        # 메인 메뉴
│   ├── HeroSelectScene.ts  # 영웅 선택
│   ├── GameScene.ts        # 메인 게임
│   ├── PracticeScene.ts    # 연습 모드
│   ├── GameOverScene.ts    # 게임 오버
│   ├── UIScene.ts          # UI 오버레이
│   └── BaseGameScene.ts    # 게임 씬 추상 기반
│
├── data/            # 게임 데이터
│   ├── AugmentData.ts   # 39개 증강
│   ├── SkillData.ts     # 8개 스킬
│   ├── EnemyData.ts     # 적 스폰 데이터
│   ├── HeroData.ts      # 영웅 스탯
│   └── UpgradeData.ts   # 업그레이드 선택지
│
└── test/            # 테스트
    ├── integration/     # 통합 테스트
    └── mocks/          # 테스트 모킹
```

---

## 5-Layer 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│  Layer 5: SCENES (화면 전환)                                │
│  BootScene → MenuScene → HeroSelectScene → GameScene        │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────┴───────────────────────────────┐
│  Layer 4: SYSTEMS (무상태 로직)                              │
│  CombatSystem, ProjectileSystem, EffectSystem,              │
│  MagicEffectSystem, SecondaryWeaponSystem                   │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────┴───────────────────────────────┐
│  Layer 3: MANAGERS (상태 관리, 싱글톤)                       │
│  GameStateManager, EventManager, AudioManager               │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────┴───────────────────────────────┐
│  Layer 2: ENTITIES (게임 객체)                               │
│  Entity → Hero (Knight, Archer)                             │
│        → Enemy (Basic, Rush, Tank, Split)                   │
│        → Gate                                               │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────┴───────────────────────────────┐
│  Layer 1: TYPES & DATA (타입 정의 + 게임 데이터)             │
│  GameTypes.ts, Events.ts, AugmentData, SkillData            │
└─────────────────────────────────────────────────────────────┘
```

---

## 엔티티 상속 구조

```
                    Phaser.GameObjects.Sprite
                              │
                              ▼
                    ┌─────────────────┐
                    │     Entity      │ ◄── 추상 기본 클래스
                    │ ─────────────── │
                    │ hp, maxHp       │
                    │ takeDamage()    │
                    │ heal()          │
                    │ update(delta)   │
                    │ onDeath()       │
                    └────────┬────────┘
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
      ┌───────────┐  ┌───────────┐  ┌───────────┐
      │   Hero    │  │   Enemy   │  │   Gate    │
      │  (추상)   │  │  (추상)   │  │           │
      │ ───────── │  │ ───────── │  │ HP: 1000  │
      │ atk, def  │  │ speed     │  │ 방어력    │
      │ range     │  │ xpValue   │  └───────────┘
      │ atkSpeed  │  │ lane      │
      └─────┬─────┘  └─────┬─────┘
            │              │
     ┌──────┴──────┐     ┌─┴────────────────────────┐
     │             │     │                          │
┌────┴────┐ ┌──────┴──┐  │   ┌──────┐ ┌──────┐ ┌──────┐ ┌───────┐
│ Knight  │ │ Archer  │  └──►│Basic │ │Rush  │ │Tank  │ │Split  │
│ ─────── │ │ ─────── │      │60 HP │ │40 HP │ │300HP │ │100 HP │
│ 근접AoE │ │ 원거리  │      │80 spd│ │160spd│ │40spd │ │분열!  │
│ 100px   │ │ 300px   │      └──────┘ └──────┘ └──────┘ └───────┘
└─────────┘ └─────────┘
```

---

## 영웅 스탯

| 영웅 | 체력 | 공격력 | 공속 | 사거리 | 크리티컬 | 특징 |
|------|------|--------|------|--------|----------|------|
| Knight | 600 | 25 | 0.8 | 100px | 5% (1.5x) | 근접 AoE |
| Archer | 400 | 30 | 1.2 | 300px | 10% (2.0x) | 원거리 단일 |

---

## 적 스탯

| 타입 | HP | 속도 | 공격력 | XP | 특수 능력 |
|------|----|----|--------|----|----|
| Basic | 60 | 80 | 10 | 10 | 없음 |
| Rush | 40 | 160 | 8 | 8 | 빠른 이동 |
| Tank | 300 | 40 | 15 | 25 | 높은 체력 |
| Split | 100 | 70 | 10 | 15 | 죽으면 2마리 분열 |

---

## 스킬 시스템

### 스킬 타입 (SkillType)
| 타입 | 설명 |
|------|------|
| `all_lanes_melee` | 모든 레인 근접 범위 적 타격 |
| `lane_pierce` | 현재 레인 전체 관통 |
| `all_lanes_pierce` | 모든 레인에 관통 투사체 |
| `all_lanes_instant` | 모든 레인 즉시 타격 |
| `field_dot` | 필드 전체 지속 피해 |
| `multi_shot` | 가장 가까운 적에게 다중 발사 |
| `self_buff` | 자기 강화 |

### Knight 스킬
| KEY | 이름 | 데미지 | 쿨타임 | 효과 |
|-----|------|--------|--------|------|
| Q | 대지 가르기 | 1.5x | 8초 | 모든 레인 근접 200px 범위 |
| W | 폭주 | - | 15초 | 공속+50%, 공격력+30%, 회복15% (3초) |
| E | 검기 | 2.0x | 12초 | 현재 레인 관통 |
| R | 초월의 분노 | 0.5x/틱 | 30초 | 필드 전체 DOT (3초, 0.5초 간격) |

### Archer 스킬
| KEY | 이름 | 데미지 | 쿨타임 | 효과 |
|-----|------|--------|--------|------|
| Q | 멀티샷 | 0.6x | 6초 | 5발 연속 발사 |
| W | 속사 | - | 12초 | 공속+150% (3초, 2.5배) |
| E | 관통 사격 | 1.0x | 10초 | 모든 레인 관통 투사체 |
| R | 레이저 바주카 | 4.0x | 25초 | 모든 레인 즉시 타격 |

---

## 투사체 시스템

### 5가지 투사체 타입

#### 1. Basic (기본 추적)
```
발사 ───────────────►● 타겟
       추적 이동 (300ms)
```
- 타겟 방향으로 직선 이동
- 도착 시 피격 처리

#### 2. Multi-Shot (다중 사격)
```
        ●
       /
발사 ──●── 타겟
       \
        ●
```
- `count`: 발사 수 (2~5)
- `damageRatio`: 개별 데미지 비율 (0.4~0.7)
- `spread`: 부채꼴 각도 (15~30도)

#### 3. Pierce (관통)
```
발사 ────●────●────●───────►
        100%  80%  60%
```
- `pierceCount`: 관통 횟수 (1~999)
- `damageDecay`: 관통당 데미지 감소 (0~50%)

#### 4. Explosive (폭발)
```
발사 ─────────●━━━━━●
             ┃범위┃
             ●━━━━●
```
- `radius`: 폭발 범위 (80px)
- `splashRatio`: 스플래시 데미지 비율 (0.5)

#### 5. Split (분열)
```
           ↗ ●
발사 ────●──→ ●
           ↘ ●
```
- `splitCount`: 분열 수 (4~6)
- `splitRatio`: 분열 데미지 비율 (0.5)

---

## 증강 시스템 (39개)

### Silver (12개)
| 이름 | 타입 | 효과 |
|------|------|------|
| 강철 근육 | stat_boost | ATK +15% |
| 신속 | stat_boost | ATK Speed +15% |
| 날카로운 눈 | stat_boost | 크리티컬 +10% |
| 급소 공격 | stat_boost | 크리티컬 데미지 +30% |
| 흡혈 | on_hit | 피해량의 5% 회복 |
| 빠른 학습 | xp_boost | 경험치 +25% |
| 전기 불꽃 | magic_chain | 2회 연쇄, 50% 데미지 |
| 화염 타격 | magic_burn | 3초 5 DPS |
| 문지기 | gate_boost | 문 HP +300 |
| 가시 성벽 | gate_reflect | 30 반사 데미지 |
| 결계 | gate_aura | 200px 20% 슬로우 |
| 이중 사격 | projectile_multi | 2발, 70% 데미지 |

### Gold (15개)
| 이름 | 타입 | 효과 |
|------|------|------|
| 삼중 사격 | projectile_multi | 3발, 60% 데미지 |
| 폭발 화살 | projectile_explosive | 80px, 50% 스플래시 |
| 속사 | stat_boost | ATK Speed +30% |
| 관통창 | projectile_pierce | 3회 관통, 20% 감쇠 |
| 연쇄 번개 | magic_chain | 3회 연쇄, 40% 데미지 |
| 지옥불 | magic_burn | 5초 10 DPS, 전염 |
| 서리 오라 | aura | 25% 슬로우, 15% 공속 감소 |
| 번개 낙인 | magic_periodic | 3초마다 2x 데미지 번개 |
| 수호검 | secondary_melee | 1개, 50% 데미지, 200px |
| 공격 드론 | secondary_drone | 1개, 30% 데미지, 1.5초 |
| 성벽 포탑 | gate_turret | 1.5x 데미지, 2초 |
| 요새 | gate_boost | +500 HP, 30% 데미지 감소 |
| 번개 성벽 | gate_aura | 300px 번개 50 데미지/3초 |
| 기세 | on_kill | 처치당 +3% ATK (최대 20스택) |
| 처형자 | conditional | HP 30% 이하 적에게 +100% |

### Platinum (12개)
| 이름 | 타입 | 효과 |
|------|------|------|
| 탄막 지옥 | projectile_multi | 5발, 40% 데미지 |
| 레일건 | projectile_pierce | 무한 관통, 감쇠 없음 |
| 분열탄 | projectile_split | 4분열, 50% 데미지 |
| 뇌신 | magic_chain | 5회 연쇄, 60% 데미지 |
| 유성우 | magic_periodic | 10초마다 3x 데미지 운석 |
| 절대 영도 | aura | 50% 슬로우, 50% 공속 감소 |
| 검의 폭풍 | secondary_melee | 3개, 100% 데미지, 300px |
| 포탑 군단 | secondary_drone | 3개, 50% 데미지, 1초 |
| 분신 | secondary_mirror | 50% 데미지, 50% 공속 복제 |
| 불멸의 문 | gate_regen | 20 HP/초, 200 쉴드 |
| 멸망의 성벽 | gate_turret | 5x 데미지, 넉백 |
| 초월 | stat_boost | ATK +50%, 쿨타임 -30% |

---

## 게임 루프 흐름

```
┌─────────────────────────────────────────────────────────────────┐
│                    GAME UPDATE LOOP (60 FPS)                    │
└─────────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  1. 적 이동     │  │  2. 자동 공격   │  │  3. 스킬 실행   │
│  ────────────   │  │  ────────────   │  │  ────────────   │
│  왼쪽→문 방향   │  │  범위 내 적 탐색│  │  쿨타임 체크    │
│  lane별 Y좌표   │  │  가장 가까운 적 │  │  Q/W/E/R 키     │
└────────┬────────┘  └────────┬────────┘  └────────┬────────┘
         │                    │                    │
         │                    ▼                    │
         │           ┌─────────────────┐           │
         │           │  CombatSystem   │           │
         │           │  ────────────── │           │
         │           │  크리티컬 판정  │           │
         │           │  모멘텀 스택    │           │
         │           │  처형자 효과    │           │
         │           │  증강 보너스    │           │
         │           └────────┬────────┘           │
         │                    │                    │
         │                    ▼                    │
         │         ┌───────────────────┐           │
         │         │ ProjectileSystem  │           │
         │         │ ────────────────  │           │
         │         │ 투사체 발사       │           │
         │         │ - basic/multi    │           │
         │         │ - pierce/explode │           │
         │         │ - split          │           │
         │         └────────┬──────────┘           │
         │                  │                      │
         ▼                  ▼                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                      적 피격 처리                                │
│  enemy.takeDamage() → EffectSystem → EventManager               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      적 처치 시 보상                             │
│  XP 획득 → 레벨업 체크 → 증강 선택 (5, 10, 15, 20, 25레벨)      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 씬 전환 흐름

```
┌──────────┐    로딩     ┌───────────┐
│BootScene │ ──────────► │ MenuScene │
└──────────┘             └─────┬─────┘
                               │
              ┌────────────────┼────────────────┐
              ▼                ▼                ▼
     ┌────────────────┐ ┌───────────────┐ ┌──────────┐
     │ HeroSelectScene│ │ PracticeScene │ │ How To   │
     │ (기사/궁수)    │ │ (연습 모드)  │ │ Play     │
     └───────┬────────┘ └───────────────┘ └──────────┘
             │
             ▼
     ┌───────────────┐
     │   GameScene   │ ◄─┐
     │ (메인 게임)   │   │ 증강 선택
     └───────┬───────┘ ──┘
             │
             │ 문 파괴
             ▼
     ┌───────────────┐
     │ GameOverScene │
     │ (결과 화면)   │
     └───────────────┘
```

---

## 디자인 패턴

| 패턴 | 적용 위치 | 목적 |
|------|-----------|------|
| **Singleton** | GameStateManager, EventManager | 전역 상태 중앙 관리 |
| **Abstract Base** | Entity, Hero, Enemy | 공통 동작 상속 |
| **Composition** | Scene ← Systems | 느슨한 결합 |
| **Dependency Injection** | ProjectileSystem | 의존성 역전 |
| **Event Bus** | EventManager | 시스템 간 디커플링 |
| **Object Pool** | Enemy 재활용 | 성능 최적화 |
| **Discriminated Union** | AugmentEffect | 타입 안전한 이펙트 처리 |
| **Strategy** | Hero.attackType | 영웅별 다른 공격 방식 |

---

## 의존성 주입 예시

```typescript
// BaseGameScene.initializeSystems()
class BaseGameScene {
  initializeSystems() {
    // 1. 이펙트 시스템 (의존성 없음)
    effectSystem = new EffectSystem(scene);

    // 2. 전투 시스템 (GameStateManager 의존)
    combatSystem = new CombatSystem({ augments });

    // 3. 투사체 시스템 (이펙트 + 전투 시스템 주입)
    projectileSystem = new ProjectileSystem(
      scene,
      effectSystem,  // ◄── 의존성 주입
      combatSystem,  // ◄── 의존성 주입
      { onHit, findTargetsInRadius, findTargetsInLane }
    );
  }
}
```

---

## 빌드 & 테스트

```bash
# 개발 서버
npm run dev

# 타입 체크
npm run typecheck

# 테스트 (441개)
npm test

# 프로덕션 빌드
npm run build
```

---

## 관련 파일 Quick Reference

| 시스템 | 파일 |
|--------|------|
| 스킬 데이터 | `src/data/SkillData.ts` |
| 증강 데이터 | `src/data/AugmentData.ts` |
| 투사체 시스템 | `src/systems/ProjectileSystem.ts` |
| 전투 시스템 | `src/systems/CombatSystem.ts` |
| 이펙트 시스템 | `src/systems/EffectSystem.ts` |
| 게임 상태 | `src/managers/GameStateManager.ts` |
| 타입 정의 | `src/types/GameTypes.ts` |
| 상수값 | `src/config/Constants.ts` |
