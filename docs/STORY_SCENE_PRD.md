# 스토리 씬 PRD (Defend the Transcendence)

## 1. 개요

- **목적**: 게임 시작 전 주인공 부부의 상황·동기를 전달하는 컷씬을 도입하여 몰입감을 높이고, MenuScene→HeroSelectScene 흐름에 서사적 다리를 놓는다.
- **범위**: 새 씬 `StoryScene` 1개, 도메인 레이어 `StoryPlayer` 상태머신, 프레젠테이션 컴포넌트 4종(DialogBox/ChoiceBox/ObjectiveModal/SkipButton), 스토리 스크립트 데이터 1세트.
- **성공 기준**:
  - 포켓몬스터 골드 스타일 하단 40% 대화상자가 타자기 효과로 정상 렌더링.
  - Y 분기 → Objective → HeroSelect, N 분기 → Menu 복귀, SKIP/ESC → HeroSelect 3경로 모두 동작.
  - 도메인 테스트 `src/domain/__tests__/story/*.test.ts` 30+ 케이스 pass, 전체 830+ 테스트 green, TS errors 0, `as any` 0.

## 2. 요구사항

### 기능 요구사항
- 풀스크린 배경 + 하단 40%(288px) 대화상자 오버레이.
- 타자기 효과: 기본 30ms/char, Space/Enter/Click 중 입력 시 즉시 전체 표시로 스킵.
- ▼ 인디케이터 500ms 주기 점멸 (라인 완료 시 표시).
- Y/N 선택: ▶ 커서 + ↑↓ 키보드 + 클릭 양방향 지원.
- 중앙 Objective 모달(특수 페이퍼) + 확인 버튼.
- SKIP 버튼(우상단) + ESC 키 → HeroSelectScene 직행.
- 분기: 창을 연다[Y/N] → Y(본편→Objective→HeroSelect) / N(MenuScene 복귀).

### 비기능 요구사항
- **성능**: 60fps 유지, 텍스트 렌더 중 GC 스파이크 없음(문자열 슬라이스 재사용).
- **반응성**: 입력 레이턴시 ≤1 프레임.
- **접근성**: 키보드 단독 조작 가능(Enter/Space/↑↓/ESC).
- **모바일**: 터치=클릭으로 대응. 포인터 단일 입력.

## 3. 아키텍처

### 파일 구조
```
src/
  domain/
    story/
      StoryScript.ts        # 스토리 데이터 (intro 1종)
      StoryNode.ts          # 노드 타입 정의 (pure TS)
      StoryPlayer.ts        # 상태머신 (Phaser 미포함)
      __tests__/
        StoryPlayer.test.ts
  presentation/
    story/
      StoryScene.ts         # Phaser.Scene, StoryPlayer 구독
      DialogBox.ts          # 하단 대화상자 (타자기 + ▼)
      ChoiceBox.ts          # Y/N 선택박스 (▶ 커서)
      ObjectiveModal.ts     # 중앙 목표 모달
      SkipButton.ts         # 우상단 SKIP
  config/
    StoryConstants.ts       # 색상/타이밍/레이아웃 상수
```

### 클래스 다이어그램 (텍스트)
```
StoryScene (Phaser.Scene)
  ├─ player: StoryPlayer          (domain)
  ├─ dialog: DialogBox
  ├─ choice: ChoiceBox
  ├─ objective: ObjectiveModal
  └─ skip: SkipButton
      └─ on(advance|choose|skip) → player.*  → re-render

StoryPlayer (domain)
  ├─ script: StoryScript
  ├─ state: { nodeId, charIndex, phase: 'typing'|'waiting'|'choosing'|'objective'|'done' }
  ├─ advance(): void           # 다음 라인/노드
  ├─ selectChoice(key): void   # Y/N 선택
  ├─ skipTyping(): void        # 현재 라인 즉시 완료
  ├─ skipAll(): void           # 전체 스킵 → done
  └─ subscribe(fn): unsub      # 옵저버
```

### 상태머신 다이어그램 (텍스트)
```
[start] → typing(line_i)
  ├─(char done)→ waiting(line_i)
  │    └─(advance)→ typing(line_i+1) 또는 next node
  └─(input during typing)→ waiting(line_i) [즉시 완료]

노드 종료 시:
  narration(next) → 다음 노드 typing 시작
  choice → choosing → (Y|N select)→ branches[k] 노드로 점프
  objective → objective phase → (confirm)→ done(target='HeroSelect')
  end(target) → done(target)

skipAll: 어느 phase든 → done(target='HeroSelect')
```

## 4. 스토리 스크립트 데이터 모델

### 노드 타입 (TypeScript)
```ts
export type LineStyle = 'speech' | 'thought' | 'narration';
export interface StoryLine { text: string; style: LineStyle; }

export type StoryNode =
  | { id: string; type: 'narration'; lines: StoryLine[]; next: string }
  | { id: string; type: 'choice'; prompt: StoryLine; options: Array<{ key: 'Y'|'N'; label: string; next: string }> }
  | { id: string; type: 'objective'; title: string; body: string; next: string }
  | { id: string; type: 'end'; target: 'HeroSelectScene' | 'MenuScene' };

export interface StoryScript { startId: string; nodes: Record<string, StoryNode>; }
```

### 실제 스크립트 (intro) 발췌
```ts
export const INTRO_SCRIPT: StoryScript = {
  startId: 'n1',
  nodes: {
    n1: { id:'n1', type:'narration', next:'n2', lines:[
      { text:'"..아 ... 습 경..."', style:'speech' },
      { text:'평화로운 초월의 어느 주말.', style:'narration' },
      { text:'밖에서 시끄러운 소리가 들린다.', style:'narration' },
      { text:"'시위라도 하는건가...?'", style:'thought' },
    ]},
    n2: { id:'n2', type:'choice',
      prompt:{ text:'창을 연다.', style:'narration' },
      options:[
        { key:'Y', label:'네',   next:'yes1' },
        { key:'N', label:'아니오', next:'no1'  },
      ]},
    yes1: { id:'yes1', type:'narration', next:'obj', lines:[
      { text:'"아-! 아-! 공습경보! 경찰력 총동원-!"', style:'speech' },
      { text:"'데엣-! 뭐야 저 미친놈들은!!'", style:'thought' },
      { text:'"황금 올리브를 내놓지 않으면 침략하겠다!"', style:'speech' },
      { text:'저 녀석들 틀림없이 그녀석들이다.', style:'narration' },
      { text:'울산에서부터 악명높은 황올사랑단.', style:'narration' },
      { text:'"우리가 나가서 황올 사랑단을 막지 않으면..."', style:'speech' },
      { text:'"전 세계 가금류 공급망 시스템이 붕괴되고 말거야."', style:'speech' },
      { text:'"... 출동하자. 공주!"', style:'speech' },
      { text:'"응! 가자! 출동 시퀀스 ON-!"', style:'speech' },
    ]},
    obj: { id:'obj', type:'objective', next:'end_play',
      title:'OBJECTIVE',
      body:'초월을 지키는 영웅부부가 되어\n황올사랑단의 습격으로부터 초월역을\n안전하게 지켜내세요.' },
    end_play: { id:'end_play', type:'end', target:'HeroSelectScene' },
    no1: { id:'no1', type:'narration', next:'end_menu', lines:[
      { text:"'뭐...별일 있겠어. 잠이나 자야지.'", style:'thought' },
    ]},
    end_menu: { id:'end_menu', type:'end', target:'MenuScene' },
  }
};
```

## 5. 컴포넌트별 구현 계획

| 컴포넌트 | 책임 | 핵심 API |
|---|---|---|
| **StoryScene** | preload-less(에셋 이미 BootScene에 등록됨), player 인스턴스화, 입력 바인딩, 컴포넌트 lifecycle, 페이드 전환 | `create(data?:{scriptId})`, `private onStateChange(state)`, `private route(target)` |
| **DialogBox** | 페이퍼 배경(RegularPaper 9-slice), 타자기 텍스트, ▼ 인디케이터, style별 색상/이탤릭 | `showLine(line, style)`, `appendChar(ch)`, `completeLine()`, `blinkIndicator(on)`, `clear()` |
| **ChoiceBox** | Y/N 라벨, ▶ 커서(Cursor_01) 이동, 선택 이벤트 | `show(options)`, `moveCursor(dir)`, `confirm(): 'Y'\|'N'`, `hide()` |
| **ObjectiveModal** | 중앙 SpecialPaper 배경, 타이틀+본문, 확인 버튼(ui_btn_2) | `show(title, body, onConfirm)`, `hide()` |
| **SkipButton** | 우상단 작은 버튼(ui_btn_sm_1), 클릭/ESC 모두 처리 | `constructor(scene, onSkip)` |

스타일(`StoryConstants.ts`):
- speech: `#ffffff`, bold
- thought: `#b0b0b0`, italic(폰트 후보 없으면 prefix `～` + 회색으로 대체)
- narration: `#e8e8d8`, plain
- 타이밍: `TYPEWRITER_MS=30`, `INDICATOR_BLINK_MS=500`, `FADE_MS=300`
- 레이아웃: `DIALOG_HEIGHT_RATIO=0.4`, `DIALOG_PADDING=32`, `LINE_SPACING=8`

## 6. 씬 흐름 통합

1. **GameConfig.ts**: `scene` 배열에 `StoryScene` 추가(MenuScene 뒤, HeroSelectScene 앞).
2. **MenuScene.startGame()**: `scene.start('HeroSelectScene',...)` → `scene.start('StoryScene', { scriptId: 'intro' })`로 교체.
3. **StoryScene 종료 라우팅**:
   - `target==='HeroSelectScene'` → `scene.start('HeroSelectScene', { targetScene: 'GamePhaserScene' })`
   - `target==='MenuScene'` → `scene.start('MenuScene')`
4. **재진입 방지**: `GameStateManager`에 `storySeen: boolean` 플래그(이번 PRD에서는 선택, MVP는 매번 재생).
5. **BootScene**: Papers/Cursors/Buttons는 이미 로드됨(`paper_regular`, `paper_special`, `ui_btn_sm_1`). 커서 `Cursor_01`만 추가 로드 필요 시 1줄 추가.

## 7. 에셋 매핑

| 용도 | 에셋 키 | 파일 |
|---|---|---|
| DialogBox 배경 | `paper_regular` | `ui/Papers/RegularPaper.png` |
| ObjectiveModal 배경 | `paper_special` | `ui/Papers/SpecialPaper.png` |
| ChoiceBox 커서 ▶ | `cursor_01` (신규 로드) | `ui/Cursors/Cursor_01.png` |
| SKIP 버튼 | `ui_btn_sm_1` | `UI_Flat_Button02a_1.png` |
| 확인 버튼 | `ui_btn_2` | 기존 |
| 폰트 | `NeoDGM` | 기존 로드됨 |
| 배경 | 단색 `#1a1a2e` + 선택적 `cloud1~3` 파티클 | 기존 |
| ▼ 인디케이터 | `ui_icon_arrow` 또는 텍스트 `▼` | 기존/폰트 글리프 |

캐릭터 포트레이트는 **MVP에서 제외**(텍스트 only). Phase 6에서 `Human Avatars/Avatars_01.png` 도입 검토.

## 8. 테스트 전략

### StoryPlayer 단위 테스트 (도메인, Vitest)
- 초기화 후 startId 노드 진입, phase=typing.
- `advance()` 타이핑 중 → 즉시 완료(skipTyping 효과).
- `advance()` waiting → 다음 라인/다음 노드 전이.
- choice 노드 `selectChoice('Y')` → branches.Y.next로 점프, `selectChoice('N')` → branches.N.next.
- objective 노드 진입 후 `advance()` → end 노드.
- end 노드 도달 시 phase='done' + `target` 노출.
- `skipAll()` 어느 phase에서도 즉시 done + target='HeroSelectScene'.
- 옵저버 구독/해지, 중복 통지 없음.
- 잘못된 nodeId/선택키 방어.

### 프레젠테이션 수동 QA 체크리스트
- [ ] Menu → PLAY 클릭 시 StoryScene 진입.
- [ ] 첫 라인 "..아 ... 습 경..." 타자기 출력.
- [ ] 타이핑 중 Space → 즉시 완료, ▼ 점멸 시작.
- [ ] Enter × N → 모든 내레이션 진행, 마지막에 Y/N 선택박스 등장.
- [ ] ↑↓로 ▶ 이동, Enter 확정.
- [ ] Y → 본편 9라인 → Objective 모달 중앙 표시.
- [ ] Objective 확인 → HeroSelectScene 페이드 전환.
- [ ] N → MenuScene 복귀.
- [ ] 어느 지점에서든 ESC/SKIP → HeroSelect 직행.
- [ ] 클릭 단독으로 전체 흐름 가능.

## 9. 작업 단계 (Phase)

| Phase | 내용 | 크기 | 의존성 | 병렬 가능 |
|---|---|---|---|---|
| **P1** | 노드 타입·스크립트 데이터·StoryPlayer 상태머신 + 단위 테스트 | M | 없음 | 독립 |
| **P2** | DialogBox 컴포넌트(타자기, ▼) | M | P1 타입 | **P3/P4와 병렬** |
| **P3** | ChoiceBox 컴포넌트(▶ 커서, 키/마우스) | S | P1 타입 | **P2/P4와 병렬** |
| **P4** | ObjectiveModal + SkipButton | S | P1 타입 | **P2/P3와 병렬** |
| **P5** | StoryScene 통합(Player↔UI 바인딩), GameConfig/MenuScene 수정 | M | P1-P4 | 순차 |
| **P6** | 폴리시: 페이드 전환, 선택 사운드(옵션), 캐릭터 아바타 후속 검토 | S | P5 | 독립 |

**병렬 작업 구간**: P2, P3, P4는 P1 완료 후 **동시 착수 가능**. 단, StoryConstants.ts는 P1과 P2 사이에서 한 번 작성.

## 10. 리스크 & 결정 사항

- **모바일/터치**: 클릭=Enter로 통일. SKIP 버튼 터치영역 44px 이상 보장(`GAME_CONFIG.MIN_TOUCH_TARGET`).
- **i18n**: 현재 코드베이스가 한글 하드코딩 다수 → MVP 하드코딩 유지. 데이터가 JSON화되어 있어 후속 i18n 용이.
- **페이퍼 에셋 검증**: RegularPaper.png가 와이드 9-slice로 스케일 가능한지 Phase 2 착수 전 1회 시각 확인(As-is 스케일 or `TileSprite`). 불가 시 MenuScene처럼 `Graphics.fillRoundedRect`로 대체.
- **포트레이트 부재**: MVP는 텍스트 only. 후속 Phase 6에서 아바타 도입.
- **이탤릭 폰트**: NeoDGM에 이탤릭 글리프 미포함 가능성 → thought는 회색+인용부호로 시각 구분, 스타일 옵션은 상수화하여 추후 교체 용이.
- **스펙 퇴화 방지**: 스토리 텍스트는 `StoryScript.ts`의 `INTRO_SCRIPT`에만 존재(SSOT). 씬/컴포넌트는 읽기만.

## 11. 체크리스트 (실행 전)

- [ ] 이 플랜에 폐하 승인
- [ ] Papers/Cursors 에셋 실제 크기·스케일 적합성 1회 확인
- [ ] `INTRO_SCRIPT` 텍스트 초안(§4) 폐하 리뷰 — 줄바꿈/따옴표 형식 확정
- [ ] 분기 라벨 '네/아니오' vs '예/아니오' 확정
- [ ] 타이핑 속도 30ms 체감 후 조정 여부 결정
