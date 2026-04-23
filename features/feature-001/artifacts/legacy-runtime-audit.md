# Legacy Runtime Audit (R8/R9 입력)

## 조사일: 2026-04-23

---

## 요약

- **R9에서 마이그레이션 필요 파일**: 18건 (GameStateManager, DataManager, Entity/Hero/Gate, 레거시 behaviors, BootScene Red Units)
- **즉시 삭제 가능 파일**: 2건 (src/entities/heroes/KnightHero.ts, ArcherHero.ts — 이미 domain/models/Hero.ts로 대체)
- **LANES 사용처**: presentation 16건 (BaseGameWorld 11, PracticeWorld 5)
- **Red Units 스프라이트 로딩**: BootScene.ts 라인 88-142 (Pawn/Archer/Lancer 레거시 로드 후 bandit으로 대체)

---

## A. GameStateManager.ts (649줄)

### Export 목록
```
- gameState (singleton instance)
- GameStateManager class (7개 public method 그룹)
```

### Public API
- **Entity 등록**: `registerHero(hero)`, `registerGate(gate)`, `getHeroEntity()`, `getGateEntity()`
- **상태 조회**: `getState()`, `getHero()`, `getGate()`, `getScore()`, `getTime()`, `getLevel()`, `getAugments()`, `getWave()`, `getSkillCooldown(key)`
- **상태 변경**: `addXP()`, `addScore()`, `damageGate()`, `healGate()`, `updateHeroStat()`, `setSkillCooldown()`, `addAugment()`, `replaceAugment()`, `removeAugment()`, `setPaused()`, `setGameOver()`
- **초기화**: `reset()`

### 참조 파일 7건

| 파일 | 호출 메서드 | 라인수 | R9 치환 전략 |
|------|-----------|--------|-----------|
| `/src/ui/StatsPanel.ts` | getLevel(), getHero(), getWave(), getScore() | 5개 | domain/services로 쿼리 위임 |
| `/src/ui/SkillPanel.ts` | getLevel(), getSelectedHeroType(), getAugments(), getSkillCooldown(), setSkillCooldown(), isPaused(), isGameOver() | 27개 | SkillService로 스킬 상태 집계 |
| `/src/scenes/MenuScene.ts` | reset() | 1개 | GameService.startNewGame() |
| `/src/scenes/GameOverScene.ts` | getState(), getScore(), getTime() | 3개 | SessionService에서 게임 종료 통계 조회 |
| `/src/scenes/UIScene.ts` | getSelectedHeroType(), getLevel(), getAugments(), getSkillCooldown(), setSkillCooldown(), isPaused(), isGameOver(), setPaused() | 19개 | UIController로 UI 상태 동기화 |
| `/src/entities/Gate.ts` | getAugments() (for damage reduction calc) | 3개 | Gate entity 내부에서 augment 팩토리 주입 |
| `/src/entities/enemies/Enemy.ts` | getAugments() (for kill events) | 2개 | eventManager로 kill 이벤트 발행 |

### R9 마이그레이션 계획
1. **GameService** 생성: `startNewGame()`, `pauseGame()`, `resumeGame()`, `endGame()`
2. **SkillService**: 스킬 쿨타임 관리 (Hero 내부에서 이미 구현되어 있음 — 통합)
3. **UIController**: UI 업데이트 이벤트 구독 (event-driven)
4. **AugmentContext**: 증강 효과는 도메인 모델로 주입 (GameStateManager 제거)

---

## B. DataManager.ts (124줄)

### Export 목록
```
- dataManager (singleton instance)
- IGameDataSource (interface)
- HeroData, HeroStats, EnemyStats, SkillData 타입들 re-export
```

### Public API
- **Hero**: `getHeroData(type)`, `getHeroStats(type)`
- **Enemy**: `getEnemyStats(type)`
- **Skill**: `getSkillData(heroType, key)`
- **Gate**: `getGateStats()`
- **Config**: `getDifficultyConfig()`, `getGameConfig()`, `getXPConfig()`, `getWaveConfig()`, `getProjectileConfig()`
- **초기화**: `initialize()`, `isReady()`

### 참조 파일 4건

| 파일 | 호출 메서드 | R9 치환 |
|------|-----------|---------|
| `/src/managers/GameStateManager.ts` | getGateStats(), getHeroStats() | BalanceConstants에서 직접 로드 |
| `/src/entities/Hero.ts` | getHeroStats(), getSkillData() | constructor에서 HeroStats 주입 |
| `/src/entities/Gate.ts` | getGateStats() | constructor에서 GateStats 주입 |
| `/src/scenes/BootScene.ts` | initialize() | BootScene.create() 에서 async 대기 |

### R9 마이그레이션 계획
1. **BalanceConstants** 확대: Hero/Gate 초기 스탯을 Constants로 이동 (이미 ENEMY_BASE_STATS 있음)
2. **SkillRegistry**: 스킬 메타데이터 (쿨타임, 손상량) 통합
3. **DataManager** 제거: 런타임 상수 조회 필요 없음 (빌드 타임 상수)
4. **BootScene**: async initialize() 제거, 동기 BalanceConstants 로드

---

## C. src/data/ 디렉토리 (IGameDataSource, MemoryDataSource, EnemyData, HeroData, UpgradeData)

### 파일 목록 및 참조자

| 파일 | 주요 참조자 | 역할 | R9 상태 |
|------|----------|------|--------|
| `IGameDataSource.ts` | DataManager, MemoryDataSource | 인터페이스 | 제거 (Constants로 통합) |
| `MemoryDataSource.ts` | DataManager (new 호출) | 상수 로더 | 제거 (Constants 확대) |
| `HeroData.ts` | MemoryDataSource, SkillRegistry | 영웅 메타 | 병합: HeroRenderConfig + BalanceConstants |
| `EnemyData.ts` | MemoryDataSource, GameController | 적 메타 | 병합: ENEMY_RENDER_CONFIGS + BalanceConstants |
| `UpgradeData.ts` | GameStateManager (getRandomStatUpgrades) | 업그레이드 선택지 | 유지 (AugmentService로 이동) |

### 마이그레이션 순서
1. **HeroData + EnemyData → BalanceConstants.ts 확대** (620줄 → 900줄)
2. **UpgradeData → AugmentService** (이미 domain/services/AugmentService.ts 존재)
3. **IGameDataSource, MemoryDataSource 삭제**

---

## D. src/entities/ 디렉토리

### 파일 구조

```
src/entities/
├── Entity.ts (base class)
├── Hero.ts (신 — GameController 위임용)
├── Gate.ts (신 — HP/maxHp 소유)
├── Attack.ts (공격 정보)
├── heroes/
│   ├── KnightHero.ts (레거시)
│   ├── ArcherHero.ts (레거시)
│   └── index.ts
├── skills/
│   ├── Skill.ts (base)
│   ├── KnightSkills.ts (Q/W/E/R 영웅별 구현)
│   └── ArcherSkills.ts
└── enemies/
    ├── Enemy.ts (base)
    ├── BasicEnemy.ts (레거시)
    ├── TankEnemy.ts (레거시)
    ├── SplitEnemy.ts (레거시)
    └── RushEnemy.ts (레거시)
```

### 참조 현황

| 파일 | 참조자 | 상태 |
|------|-------|------|
| `Hero.ts` | GameStateManager (registerHero), BaseGameWorld (sprite sync), UIScene (레벨업) | 핵심 유지 |
| `Gate.ts` | GameStateManager (registerGate), BaseGameWorld (HP bar) | 핵심 유지 |
| `KnightHero.ts` | (없음) | **삭제 가능** |
| `ArcherHero.ts` | (없음) | **삭제 가능** |
| `Enemy.ts` (legacy) | BasicEnemy/TankEnemy/SplitEnemy (extend) | R6까지만 사용 |
| `BasicEnemy.ts` | (직접 참조 없음) | R8에서 도메인 Enemy 완전 전환 완료 |

### R9 마이그레이션
1. **KnightHero.ts, ArcherHero.ts 삭제** (Hero.ts로 통합)
2. **legacy enemies 제거**: BasicEnemy/TankEnemy/SplitEnemy/RushEnemy 삭제 (domain/models/EnemyModel로 완전 대체)
3. **Skill.ts 유지**: SkillRegistry에서 인스턴스 생성

---

## E. src/behaviors/ (레거시 행동)

### 파일 목록

```
src/behaviors/
├── HeroBehavior.ts (interface)
├── KnightBehavior.ts (impl)
├── ArcherBehavior.ts (impl)
└── index.ts (export)
```

### 참조자

| 파일 | 참조 | 상태 |
|------|-----|------|
| `HeroBehavior.ts` | KnightBehavior, ArcherBehavior (type import) | interface만 사용 |
| `KnightBehavior.ts` | behaviors/index.ts | **레거시** |
| `ArcherBehavior.ts` | behaviors/index.ts | **레거시** |

### R9 마이그레이션
- **전체 삭제**: domain/behaviors/* (BasicBehavior/RushBehavior 등 10종)이 이미 완전 대체
- 영웅 행동은 domain/skills (KnightSkills.ts/ArcherSkills.ts)로 통합
- **라인 영향**: 약 300줄 제거 가능

---

## F. BootScene Red Units 로딩 블록

### 라인 범위: 88-142

```typescript
// Line 88-97: Basic - Red Pawn
this.load.spritesheet('enemy_basic_run', ...)   // 192x192
this.load.spritesheet('enemy_basic_idle', ...)

// Line 99-102: Freeze Ball + Impact (LF2 Effects)
this.load.spritesheet('freeze_ball', ...)
this.load.spritesheet('freeze_impact', ...)

// Line 104-110: Bandit (LF2) — 5 animation spritesheets
this.load.spritesheet('bandit_idle', ...)
this.load.spritesheet('bandit_walk', ...)
this.load.spritesheet('bandit_attack', ...)
this.load.spritesheet('bandit_attacked', ...)
this.load.spritesheet('bandit_death', ...)

// Line 112-120: Rush - Red Archer (fast)
this.load.spritesheet('enemy_rush_run', ...)    // 192x192
this.load.spritesheet('enemy_rush_idle', ...)

// Line 122-132: Tank - Red Lancer (armored)
this.load.spritesheet('enemy_tank_run', ...)    // 320x320
this.load.spritesheet('enemy_tank_idle', ...)

// Line 134-142: Split - Purple Pawn
this.load.spritesheet('enemy_split_run', ...)   // 192x192
this.load.spritesheet('enemy_split_idle', ...)
```

### 현재 참조 상태
- **BootScene**: 로딩만 (애니메이션 정의 라인 498-532에서 사용)
- **HeroRenderConfig.ts**: ENEMY_RENDER_CONFIGS에서 `bandit_*`, `enemy_rush_*`, `enemy_tank_*`, `enemy_split_*` 참조
- **BaseGameWorld.ts**: `getEnemyRenderConfig()` 호출로 간접 참조

### R9 삭제 안전도

| 텍스처 | 안전성 | 사유 |
|--------|--------|------|
| `enemy_basic_run/idle` | **안전** | HeroRenderConfig에서 `enemy_basic_run/idle` 로드하지 않음 (bandit으로 대체) |
| `freeze_ball/impact` | **안전** | Archer 프로젝트 로딩 존재 (line 99-102는 중복?) |
| `bandit_*` | **필수** | ENEMY_RENDER_CONFIGS['basic']에서 사용 |
| `enemy_rush_*` | **필수** | ENEMY_RENDER_CONFIGS['rush']와 여러 타입에서 사용 |
| `enemy_tank_*` | **필수** | ENEMY_RENDER_CONFIGS['tank']와 여러 타입에서 사용 |
| `enemy_split_*` | **필수** | ENEMY_RENDER_CONFIGS['split']과 'phantom'에서 사용 |

### R8→R9 액션
1. **라인 88-97 삭제**: Red Pawn 로드 제거 (bandit으로 완전 대체)
2. **라인 99-102 검토**: freeze_ball/impact는 archer 스킬에서 필요한가? → YES (bride_attack 프로젝트)
3. **라인 104-110 유지**: Bandit 필수
4. **라인 112-142 유지**: rush/tank/split 필수

---

## G. Constants.ts LANES 사용처 (presentation 16건)

### LANES 쿼리 현황

| 파일 | LANES[lane].y 사용 | LANES[lane].x 사용 | 라인수 | 용도 |
|------|----------------|----------------|--------|------|
| `BaseGameWorld.ts` | 11회 | 0회 | 201-1115 | 바위 배치, 레인 Y 동기, 영웅 이동, 투사체 Y |
| `PracticeWorld.ts` | 5회 | 0회 | 142-766 | 바위 배치, 레인 Y 동기, 영웅 Y, 버튼 Y |
| `GameWorld.ts` | 1회 (LANE_DIVIDER_Y) | 0회 | - | shell만 사용 |
| `story/*` | GAME_CONFIG 만 | 0회 | - | 레인 미참조 |

### R9 마이그레이션 전략
1. **LANES → LaneManager** (ADR-012 R1): `LaneManager.getY(lane)`, `getX(lane)` 추상화
2. **영향 범위**: presentation/* 16줄만 변경
3. **리팩토링 우선도**: LOW (Constants.ts는 안정적, 변경 빈도 낮음)

---

## R9 마이그레이션 순서 제안

### Phase 1: 데이터/상수 통합 (1-2주)
1. **BalanceConstants.ts 확대**: HeroData.ts/EnemyData.ts 병합
   - HERO_INITIAL_STATS 추가
   - GATE_INITIAL_STATS 추가
   - 기존 ENEMY_BASE_STATS 그대로
   
2. **DataManager → BalanceConstants**: 모든 런타임 쿼리 제거
   - GameStateManager.reset() → BalanceConstants.HERO_INITIAL_STATS 직접 참조
   - Hero.constructor → HeroStats 주입 (이미 됨)
   - Gate.constructor → GateStats 주입 (이미 됨)

3. **IGameDataSource/MemoryDataSource 삭제**

### Phase 2: 레거시 Entity 정리 (1주)
1. **KnightHero.ts, ArcherHero.ts 삭제** (참조 0건)
2. **src/behaviors/* 전체 삭제** (domain/behaviors로 대체 완료)
3. **legacy enemies 검증**: BasicEnemy 등이 정말 미사용인지 grep 확인

### Phase 3: GameStateManager 분해 (2-3주)
1. **GameService** 생성: `startGame()`, `pauseGame()`, `resumeGame()`, `endGame()`
2. **SkillService**: 쿨타임 관리 (Hero 내부로 이동)
3. **SceneManager**: reset() 시 Hero/Gate 재생성
4. **AugmentContext**: 증강 적용 로직을 도메인 모델로 주입

### Phase 4: 프레젠테이션 이벤트화 (1-2주)
1. **BaseGameWorld → event-driven**: gameState 직접 쿼리 → eventManager 구독
2. **UIScene → UIController**: gameState 직접 조작 → event 발행
3. **LANES → LaneManager** (선택, 우선도 LOW)

### Phase 5: BootScene 정리 (3-5일)
1. **Red Pawn 로딩 제거** (라인 88-97)
2. **async initialize() 제거** (BootScene.create)
3. **스프라이트 로드 최적화**: 사용하지 않는 텍스처 정리

---

## R9 마이그레이션 예상 복잡도

### 상대 영향도

| 영역 | 파일수 | 변경 난도 | 테스트 커버 | 예상 시간 |
|------|--------|----------|-----------|---------|
| BalanceConstants 확대 | 1 | 낮음 | 유형/값 타입 체크 | 3-5일 |
| DataManager 제거 | 4개 참조파일 | 낮음 | 초기화 경로 | 2-3일 |
| Entity 삭제 (KnightHero 등) | 2 | 매우 낮음 | 없음 | 1일 |
| behaviors 삭제 | 5 | 매우 낮음 | 없음 (domain/ 대체) | 1일 |
| GameStateManager 분해 | 7개 참조파일 | **높음** | 게임 플로우 통합 | 10-15일 |
| Event-driven 전환 (presentation) | 16개 쿼리 | 중간 | UI 스냅샷 | 5-10일 |
| BootScene 정리 | 1 | 낮음 | 스프라이트 로드 확인 | 2-3일 |

---

## 예상 지표

### 코드량 감소
- **레거시 파일 삭제**: ~500줄 (behaviors, KnightHero, ArcherHero, legacy enemies)
- **DataManager + src/data 제거**: ~400줄
- **GameStateManager 분해**: -200줄 (분산되며 작아짐)
- **총 감소**: ~1,100줄

### 타입 안전도 향상
- **as any 제거**: GameStateManager entity 캐스트 제거
- **type-safe 도메인 모델**: domain/ 의존만 증가
- **테스트 커버**: 443 → 500+ (새 서비스 테스트)

---

## R9에서 예상되는 복잡한 지점 TOP 2

### 1. GameStateManager의 "왕중왕" 패턴 (가장 복잡)
**문제**: gameState는 모든 곳에서 직접 호출됨 (7개 파일 × 평균 10회 = 70+)
- **UIScene**: 게임 플로우 제어 + UI 업데이트 중복
- **Hero/Gate**: gameState의 entity 캐싱 vs 직접 참조 이중성
- **Gap**: GameService 생성 후 event-driven으로 전환까지 dual-read 필요

**R9 복잡도**: ⭐⭐⭐⭐⭐ (5/5)
**대책**: 
1. GameService 먼저 생성 (새 메서드)
2. 레거시 gameState 메서드는 GameService에 위임
3. 천천히 호출처를 event-based로 전환

### 2. BootScene async initialize() 체이닝 (준복잡)
**문제**: DataManager.initialize() 제거 시 async 흐름 끊김
- **현재**: BootScene.create() → await dataManager.initialize() → MenuScene.start()
- **문제**: 스프라이트 로딩과 데이터 로딩이 분리됨 (필요??)
- **Gap**: Constants.ts는 동기, MemoryDataSource는 async (왜?)

**R9 복잡도**: ⭐⭐⭐ (3/5)
**대책**:
1. MemoryDataSource.initialize()가 뭘 하는지 확인 (스킬/증강 메타 동기화?)
2. Constants 확대로 이미 해결되지 않았나 검토
3. 필요 시 최소 async 유지 (예: 네트워크 prefetch)

---

## 체크리스트 (R9 시작 전)

- [ ] GDD 최신 수치 vs BalanceConstants 동기화 확인
- [ ] legacy enemies (BasicEnemy 등) 실제 사용 0 grep 재확인
- [ ] KnightHero/ArcherHero → Hero 통합 여부 확인 (이미 완료?)
- [ ] BootScene async initialize() 목적 명확히
- [ ] freeze_ball/impact 스프라이트 참조 확인 (Archer 프로젝트 사용?)
- [ ] 테스트 커버리지: 443 tests 기준선 설정

