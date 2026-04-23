import type { UnitEntry } from './types';

/**
 * 유닛 스프라이트 등록 테이블.
 *
 * 새 유닛 추가 절차:
 *   1) 스프라이트 시트를 `public/assets/...` 에 배치
 *   2) 여기 UnitEntry 항목 추가 — states 에 필요한 상태만 채우면 됨 (모두 채울 필요 없음)
 *   3) `public/assets/` 기준 상대 경로로 sheetPath 작성
 *
 * frames = endFrame - (startFrame ?? 0) + 1
 */
export const UNITS: readonly UnitEntry[] = [
  // ──────────────── 적 ────────────────
  {
    kind: 'unit',
    id: 'bandit',
    displayName: '밴딧 (LF2)',
    group: '적 / LF2',
    scale: 1.5,
    origin: { x: 0.5, y: 0.75 },
    note: '80×80, idle/walk 6프레임 핑퐁(1→2→3→4→3→2), attack/attacked/death 4-5프레임.',
    states: {
      idle:     { sheetPath: 'assets/sprites/lf2/bandit/idle.png',     frameWidth: 80, frameHeight: 80, endFrame: 5, fps: 10, loop: true },
      walk:     { sheetPath: 'assets/sprites/lf2/bandit/walk.png',     frameWidth: 80, frameHeight: 80, endFrame: 5, fps: 10, loop: true },
      attack:   { sheetPath: 'assets/sprites/lf2/bandit/attack.png',   frameWidth: 80, frameHeight: 80, endFrame: 3, fps: 10, loop: false },
      attacked: { sheetPath: 'assets/sprites/lf2/bandit/attacked.png', frameWidth: 80, frameHeight: 80, endFrame: 3, fps: 10, loop: false },
      death:    { sheetPath: 'assets/sprites/lf2/bandit/death.png',    frameWidth: 80, frameHeight: 80, endFrame: 5, fps: 10, loop: false },
    },
  },

  // ─── LF2 enemies (Spriters Resource 기반 자동 추출, 매핑 검증 필요) ───
  ...([
    { id: 'lf2_hunter', displayName: 'Hunter (LF2)', full: true },
    { id: 'lf2_jack',   displayName: 'Jack (LF2)',   full: true },
    { id: 'lf2_jan',    displayName: 'Jan (LF2)',    full: true },
    { id: 'lf2_justin', displayName: 'Justin (LF2)', full: false, hasDeath: false, hasAttacked: false },
    { id: 'lf2_knight', displayName: 'Knight (LF2)', full: false, hasDeath: false, hasAttacked: true  },
    { id: 'lf2_mark',   displayName: 'Mark (LF2)',   full: true },
  ] as const).map((c) => {
    const dir = c.id.replace('lf2_', '');
    const sheet = (name: string) => `assets/sprites/lf2/${dir}/${name}.png`;
    const base = { frameWidth: 80, frameHeight: 80, fps: 10 } as const;
    const states: UnitEntry['states'] = {
      idle:   { sheetPath: sheet('idle'),   ...base, endFrame: 5, loop: true },
      walk:   { sheetPath: sheet('walk'),   ...base, endFrame: 5, loop: true },
      attack: { sheetPath: sheet('attack'), ...base, endFrame: 3, loop: false },
    };
    if (c.full || ('hasAttacked' in c && c.hasAttacked)) {
      states.attacked = { sheetPath: sheet('attacked'), ...base, endFrame: 3, loop: false };
    }
    if (c.full || ('hasDeath' in c && c.hasDeath)) {
      states.death = { sheetPath: sheet('death'), ...base, endFrame: 4, loop: false };
    }
    return {
      kind: 'unit' as const,
      id: c.id,
      displayName: c.displayName,
      group: '적 / LF2',
      scale: 1.5,
      origin: { x: 0.5, y: 0.75 },
      note: '자동 추출 (row 매핑 근사치). attack/attacked/death 는 LF2 게임 시퀀스와 다를 수 있음.',
      states,
    };
  }),

  {
    kind: 'unit',
    id: 'red_pawn',
    displayName: 'Red Pawn',
    group: '적 / Tiny Swords',
    scale: 0.9,
    origin: { x: 0.5, y: 0.75 },
    note: '192×192. Run=6프레임, Idle=8프레임.',
    states: {
      idle: {
        sheetPath: 'assets/units/Red Units/Pawn/Pawn_Idle.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 7, fps: 8, loop: true,
      },
      walk: {
        sheetPath: 'assets/units/Red Units/Pawn/Pawn_Run.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 5, fps: 10, loop: true,
      },
    },
  },

  {
    kind: 'unit',
    id: 'red_archer',
    displayName: 'Red Archer',
    group: '적 / Tiny Swords',
    scale: 0.9,
    origin: { x: 0.5, y: 0.75 },
    note: '192×192. Run=4프레임, Idle=6프레임.',
    states: {
      idle: {
        sheetPath: 'assets/units/Red Units/Archer/Archer_Idle.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 5, fps: 8, loop: true,
      },
      walk: {
        sheetPath: 'assets/units/Red Units/Archer/Archer_Run.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 3, fps: 10, loop: true,
      },
    },
  },

  {
    kind: 'unit',
    id: 'red_lancer',
    displayName: 'Red Lancer',
    group: '적 / Tiny Swords',
    scale: 0.6,
    origin: { x: 0.5, y: 0.75 },
    note: '320×320. Run=6프레임, Idle=12프레임. (Tank 계열)',
    states: {
      idle: {
        sheetPath: 'assets/units/Red Units/Lancer/Lancer_Idle.png',
        frameWidth: 320, frameHeight: 320,
        endFrame: 11, fps: 8, loop: true,
      },
      walk: {
        sheetPath: 'assets/units/Red Units/Lancer/Lancer_Run.png',
        frameWidth: 320, frameHeight: 320,
        endFrame: 5, fps: 10, loop: true,
      },
    },
  },

  {
    kind: 'unit',
    id: 'purple_pawn',
    displayName: 'Purple Pawn',
    group: '적 / Tiny Swords',
    scale: 0.9,
    origin: { x: 0.5, y: 0.75 },
    note: 'Split 계열. 192×192.',
    states: {
      idle: {
        sheetPath: 'assets/units/Purple Units/Pawn/Pawn_Idle.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 7, fps: 8, loop: true,
      },
      walk: {
        sheetPath: 'assets/units/Purple Units/Pawn/Pawn_Run.png',
        frameWidth: 192, frameHeight: 192,
        endFrame: 5, fps: 10, loop: true,
      },
    },
  },

  // ──────────────── 영웅 ────────────────
  {
    kind: 'unit',
    id: 'groom',
    displayName: '그룸 (Knight)',
    group: '영웅',
    scale: 1.0,
    origin: { x: 0.5, y: 0.9 },
    note: '111×139. Idle 10프레임 @10fps, Attack 10프레임 @12fps.',
    states: {
      idle: {
        sheetPath: 'assets/sprites/heroes/groom_idle.png',
        frameWidth: 111, frameHeight: 139,
        endFrame: 9, fps: 10, loop: true,
      },
      attack: {
        sheetPath: 'assets/sprites/heroes/groom_attack.png',
        frameWidth: 111, frameHeight: 139,
        endFrame: 9, fps: 12, loop: false,
      },
    },
  },

  {
    kind: 'unit',
    id: 'bride',
    displayName: '브라이드 (Archer)',
    group: '영웅',
    scale: 1.0,
    origin: { x: 0.5, y: 0.9 },
    note: '112×145. Idle 10프레임, Attack 8프레임.',
    states: {
      idle: {
        sheetPath: 'assets/sprites/heroes/bride_idle.png',
        frameWidth: 112, frameHeight: 145,
        endFrame: 9, fps: 10, loop: true,
      },
      attack: {
        sheetPath: 'assets/sprites/heroes/bride_attack.png',
        frameWidth: 112, frameHeight: 145,
        endFrame: 7, fps: 12, loop: false,
      },
    },
  },

  // ──────────────── 아군 (게이트 수비 등) ────────────────
  {
    kind: 'unit',
    id: 'blue_lancer',
    displayName: 'Blue Lancer (게이트 수비)',
    group: '아군',
    scale: 0.6,
    origin: { x: 0.5, y: 0.75 },
    note: '320×320. Idle 12프레임.',
    states: {
      idle: {
        sheetPath: 'assets/units/Blue Units/Lancer/Lancer_Idle.png',
        frameWidth: 320, frameHeight: 320,
        endFrame: 11, fps: 10, loop: true,
      },
    },
  },
];
