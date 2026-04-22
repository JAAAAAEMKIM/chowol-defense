import { describe, it, expect, vi } from 'vitest';
import { StoryPlayer } from '../../story/StoryPlayer';
import type { StoryScript } from '../../story/StoryNode';
import { INTRO_SCRIPT } from '../../story/StoryScript';

// ─── Minimal scripts ───────────────────────────────────────────────────────────

const narrationScript: StoryScript = {
  startId: 'n1',
  nodes: {
    n1: {
      id: 'n1', type: 'narration', next: 'end',
      lines: [
        { text: 'Hello world', style: 'narration' },
        { text: 'Second line', style: 'speech' },
      ],
    },
    end: { id: 'end', type: 'end', target: 'MenuScene' },
  },
};

const choiceScript: StoryScript = {
  startId: 'c1',
  nodes: {
    c1: {
      id: 'c1', type: 'choice',
      prompt: { text: 'Choose?', style: 'narration' },
      options: [
        { key: 'Y', label: '예', next: 'yesEnd' },
        { key: 'N', label: '아니오', next: 'noEnd' },
      ],
    },
    yesEnd: { id: 'yesEnd', type: 'end', target: 'HeroSelectScene' },
    noEnd:  { id: 'noEnd',  type: 'end', target: 'MenuScene' },
  },
};

const objectiveScript: StoryScript = {
  startId: 'obj',
  nodes: {
    obj: {
      id: 'obj', type: 'objective',
      title: 'OBJECTIVE',
      body: 'Do something.',
      next: 'end',
    },
    end: { id: 'end', type: 'end', target: 'HeroSelectScene' },
  },
};

const endScript: StoryScript = {
  startId: 'end',
  nodes: {
    end: { id: 'end', type: 'end', target: 'HeroSelectScene' },
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Advances through all lines in a narration node until the node transitions */
function drainNarration(player: StoryPlayer, expectedLines: number): void {
  for (let i = 0; i < expectedLines; i++) {
    // typing → waiting
    player.advance();
    // waiting → next line (or next node)
    player.advance();
  }
}

/**
 * Advances through a choice node's prompt (typing → waiting → choosing).
 * After this call, phase is 'choosing'.
 */
function reachChoosing(player: StoryPlayer): void {
  // typing (prompt) → waiting
  player.advance();
  // waiting (prompt) → choosing
  player.advance();
}

// ══════════════════════════════════════════════════════════════════════════════
// 1. 초기화
// ══════════════════════════════════════════════════════════════════════════════

describe('초기화', () => {
  it('빈 nodes 객체 → throw', () => {
    expect(() => new StoryPlayer({ startId: 'x', nodes: {} })).toThrow();
  });

  it('startId 미스 → throw', () => {
    expect(() => new StoryPlayer({
      startId: 'missing',
      nodes: { other: { id: 'other', type: 'end', target: 'MenuScene' } },
    })).toThrow();
  });

  it('narration 시작 → phase=typing, charIndex=0, lineLength=첫 라인 길이', () => {
    const player = new StoryPlayer(narrationScript);
    const state = player.getState();
    expect(state.phase).toBe('typing');
    expect(state.charIndex).toBe(0);
    expect(state.lineLength).toBe('Hello world'.length);
  });

  it('choice 시작 → phase=typing (prompt 타이핑), cursor=0, lineLength=prompt 길이', () => {
    const player = new StoryPlayer(choiceScript);
    const state = player.getState();
    expect(state.phase).toBe('typing');
    expect(state.cursor).toBe(0);
    expect(state.lineLength).toBe('Choose?'.length);
  });

  it('choice prompt advance 2번 → phase=choosing', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    expect(player.getState().phase).toBe('choosing');
    expect(player.getState().cursor).toBe(0);
  });

  it('objective 시작 → phase=objective', () => {
    const player = new StoryPlayer(objectiveScript);
    expect(player.getState().phase).toBe('objective');
  });

  it('end 시작 → phase=done, doneTarget 반영', () => {
    const player = new StoryPlayer(endScript);
    const state = player.getState();
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('HeroSelectScene');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 2. typing / waiting
// ══════════════════════════════════════════════════════════════════════════════

describe('typing / waiting', () => {
  it('tick(100ms, 30ms) → charIndex 3 증가 (floor(100/30)=3)', () => {
    const player = new StoryPlayer(narrationScript);
    player.tick(100, 30);
    expect(player.getState().charIndex).toBe(3);
    expect(player.getState().phase).toBe('typing');
  });

  it('tick으로 lineLength 정확히 도달 → phase=waiting', () => {
    const player = new StoryPlayer(narrationScript);
    // 'Hello world' = 11 chars, tick 330ms → 11 chars
    player.tick(330, 30);
    const state = player.getState();
    expect(state.charIndex).toBe(11);
    expect(state.phase).toBe('waiting');
  });

  it('tick 오버슈트 → charIndex == lineLength, phase=waiting', () => {
    const player = new StoryPlayer(narrationScript);
    player.tick(9999, 30);
    const state = player.getState();
    expect(state.charIndex).toBe(state.lineLength);
    expect(state.phase).toBe('waiting');
  });

  it('advance() during typing → 즉시 charIndex=lineLength, phase=waiting', () => {
    const player = new StoryPlayer(narrationScript);
    player.tick(60, 30); // charIndex=2
    player.advance();
    const state = player.getState();
    expect(state.charIndex).toBe(state.lineLength);
    expect(state.phase).toBe('waiting');
  });

  it('advance() during waiting (라인 남음) → 다음 라인 typing, charIndex=0', () => {
    const player = new StoryPlayer(narrationScript);
    player.advance(); // typing → waiting
    player.advance(); // waiting → next line typing
    const state = player.getState();
    expect(state.phase).toBe('typing');
    expect(state.charIndex).toBe(0);
    expect(state.lineIndex).toBe(1);
    expect(state.lineLength).toBe('Second line'.length);
  });

  it('advance() during waiting (마지막 라인) → next 노드로 전이 (end)', () => {
    const player = new StoryPlayer(narrationScript);
    // drain line 0: typing→waiting→next line
    player.advance();
    player.advance();
    // drain line 1: typing→waiting→next node
    player.advance();
    player.advance();
    const state = player.getState();
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('MenuScene');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 3. choice
// ══════════════════════════════════════════════════════════════════════════════

describe('choice', () => {
  it('selectChoice(Y) → Y branch next 노드로 점프 (choosing 도달 후)', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.selectChoice('Y');
    const state = player.getState();
    expect(state.nodeId).toBe('yesEnd');
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('HeroSelectScene');
  });

  it('selectChoice(N) → N branch', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.selectChoice('N');
    const state = player.getState();
    expect(state.nodeId).toBe('noEnd');
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('MenuScene');
  });

  it('selectChoice 존재하지 않는 키 → 무시', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    // @ts-expect-error testing invalid key
    player.selectChoice('Z');
    expect(player.getState().phase).toBe('choosing');
  });

  it('prompt typing/waiting 단계에서 selectChoice → 무시', () => {
    const player = new StoryPlayer(choiceScript);
    // choice node 진입 직후 typing phase
    player.selectChoice('Y');
    expect(player.getState().phase).toBe('typing');
  });

  it('moveCursor(+1) → cursor 0→1 (choosing 에서만)', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.moveCursor(1);
    expect(player.getState().cursor).toBe(1);
  });

  it('moveCursor(-1) → cursor 1→0', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.moveCursor(1); // 0→1
    player.moveCursor(-1); // 1→0
    expect(player.getState().cursor).toBe(0);
  });

  it('moveCursor 경계 wrap: cursor=0, dir=-1 → options.length-1', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.moveCursor(-1);
    expect(player.getState().cursor).toBe(1);
  });

  it('moveCursor 경계 wrap: 마지막 cursor에서 +1 → 0', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.moveCursor(1);
    player.moveCursor(1);
    expect(player.getState().cursor).toBe(0);
  });

  it('prompt typing 중 moveCursor → 무시', () => {
    const player = new StoryPlayer(choiceScript);
    const before = player.getState().cursor;
    player.moveCursor(1);
    expect(player.getState().cursor).toBe(before);
  });

  it('confirmChoice() cursor=0 → Y 확정', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.confirmChoice();
    expect(player.getState().nodeId).toBe('yesEnd');
  });

  it('confirmChoice() cursor=1 → N 확정', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.moveCursor(1);
    player.confirmChoice();
    expect(player.getState().nodeId).toBe('noEnd');
  });

  it('advance() during choosing → 무반응', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.advance();
    expect(player.getState().phase).toBe('choosing');
  });

  it('getCurrentLine() typing 중 choice prompt 반환', () => {
    const player = new StoryPlayer(choiceScript);
    const l = player.getCurrentLine();
    expect(l).not.toBeNull();
    expect(l!.text).toBe('Choose?');
  });

  it('getVisibleLineText() choice prompt typing slice', () => {
    const player = new StoryPlayer(choiceScript);
    player.tick(60, 30); // 2 chars
    expect(player.getVisibleLineText()).toBe('Ch');
  });

  it('getVisibleLineText() choice prompt waiting → 전체', () => {
    const player = new StoryPlayer(choiceScript);
    player.advance(); // typing → waiting
    expect(player.getVisibleLineText()).toBe('Choose?');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 4. objective
// ══════════════════════════════════════════════════════════════════════════════

describe('objective', () => {
  it('objective 노드 진입 시 phase=objective', () => {
    const player = new StoryPlayer(objectiveScript);
    expect(player.getState().phase).toBe('objective');
  });

  it('advance() → next 노드 (end)', () => {
    const player = new StoryPlayer(objectiveScript);
    player.advance();
    const state = player.getState();
    expect(state.nodeId).toBe('end');
    expect(state.phase).toBe('done');
  });

  it('getObjective() 반환값 검증', () => {
    const player = new StoryPlayer(objectiveScript);
    const obj = player.getObjective();
    expect(obj).not.toBeNull();
    expect(obj!.title).toBe('OBJECTIVE');
    expect(obj!.body).toBe('Do something.');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 5. end / done
// ══════════════════════════════════════════════════════════════════════════════

describe('end / done', () => {
  it('end 노드 도달 시 phase=done, doneTarget 반영', () => {
    const player = new StoryPlayer(endScript);
    const state = player.getState();
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('HeroSelectScene');
  });

  it('done 상태에서 advance() 호출해도 상태 변경 없음', () => {
    const player = new StoryPlayer(endScript);
    const before = player.getState();
    player.advance();
    expect(player.getState()).toEqual(before);
  });

  it('done 상태에서 tick() 호출해도 상태 변경 없음', () => {
    const player = new StoryPlayer(endScript);
    const before = player.getState();
    player.tick(999, 30);
    expect(player.getState()).toEqual(before);
  });

  it('done 상태에서 moveCursor() 호출해도 상태 변경 없음', () => {
    const player = new StoryPlayer(endScript);
    const before = player.getState();
    player.moveCursor(1);
    expect(player.getState()).toEqual(before);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 6. skipAll
// ══════════════════════════════════════════════════════════════════════════════

describe('skipAll', () => {
  it('typing phase에서 skipAll → phase=done, target=HeroSelectScene', () => {
    const player = new StoryPlayer(narrationScript);
    expect(player.getState().phase).toBe('typing');
    player.skipAll();
    const state = player.getState();
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('HeroSelectScene');
  });

  it('waiting phase에서 skipAll → done', () => {
    const player = new StoryPlayer(narrationScript);
    player.advance(); // typing→waiting
    player.skipAll();
    expect(player.getState().phase).toBe('done');
    expect(player.getState().doneTarget).toBe('HeroSelectScene');
  });

  it('choosing phase에서 skipAll → done', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    player.skipAll();
    expect(player.getState().phase).toBe('done');
    expect(player.getState().doneTarget).toBe('HeroSelectScene');
  });

  it('objective phase에서 skipAll → done', () => {
    const player = new StoryPlayer(objectiveScript);
    player.skipAll();
    expect(player.getState().phase).toBe('done');
    expect(player.getState().doneTarget).toBe('HeroSelectScene');
  });

  it('done에서 skipAll 호출해도 안전', () => {
    const player = new StoryPlayer(endScript);
    expect(() => player.skipAll()).not.toThrow();
    expect(player.getState().phase).toBe('done');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 7. 옵저버
// ══════════════════════════════════════════════════════════════════════════════

describe('옵저버', () => {
  it('subscribe() 후 상태 변경 시 listener 호출됨', () => {
    const player = new StoryPlayer(narrationScript);
    const listener = vi.fn();
    player.subscribe(listener);
    player.advance();
    expect(listener).toHaveBeenCalled();
  });

  it('unsub 호출 시 더 이상 listener 호출 안 됨', () => {
    const player = new StoryPlayer(narrationScript);
    const listener = vi.fn();
    const unsub = player.subscribe(listener);
    unsub();
    player.advance();
    expect(listener).not.toHaveBeenCalled();
  });

  it('여러 리스너 동시 등록 지원', () => {
    const player = new StoryPlayer(narrationScript);
    const l1 = vi.fn();
    const l2 = vi.fn();
    player.subscribe(l1);
    player.subscribe(l2);
    player.advance();
    expect(l1).toHaveBeenCalled();
    expect(l2).toHaveBeenCalled();
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 8. 도우미 메서드
// ══════════════════════════════════════════════════════════════════════════════

describe('도우미 메서드', () => {
  it('getVisibleLineText() typing 중 slice 반환', () => {
    const player = new StoryPlayer(narrationScript);
    player.tick(60, 30); // 2 chars
    expect(player.getVisibleLineText()).toBe('He');
  });

  it('getVisibleLineText() waiting 시 전체 반환', () => {
    const player = new StoryPlayer(narrationScript);
    player.advance(); // → waiting
    expect(player.getVisibleLineText()).toBe('Hello world');
  });

  it('getCurrentLine() typing/waiting narration → StoryLine 반환', () => {
    const player = new StoryPlayer(narrationScript);
    const line = player.getCurrentLine();
    expect(line).not.toBeNull();
    expect(line!.text).toBe('Hello world');
    expect(line!.style).toBe('narration');
  });

  it('getCurrentLine() choosing phase → null', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    expect(player.getCurrentLine()).toBeNull();
  });

  it('getChoiceOptions() choosing → 옵션 배열 반환', () => {
    const player = new StoryPlayer(choiceScript);
    reachChoosing(player);
    const opts = player.getChoiceOptions();
    expect(opts).not.toBeNull();
    expect(opts!.length).toBe(2);
    expect(opts![0].key).toBe('Y');
    expect(opts![1].key).toBe('N');
  });

  it('getChoiceOptions() non-choosing → null', () => {
    const player = new StoryPlayer(narrationScript);
    expect(player.getChoiceOptions()).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 9. INTRO_SCRIPT 통합 테스트
// ══════════════════════════════════════════════════════════════════════════════

describe('INTRO_SCRIPT 통합 테스트', () => {
  it('전체 N 경로: n1(4줄) → n2(prompt→choosing) → N → no1(1줄) → bad_end → phase=game_over', () => {
    const player = new StoryPlayer(INTRO_SCRIPT);

    // n1: 4 lines
    drainNarration(player, 4);
    expect(player.getState().nodeId).toBe('n2');

    // n2 prompt 타이핑
    reachChoosing(player);
    expect(player.getState().phase).toBe('choosing');

    // n2: select N
    player.selectChoice('N');
    expect(player.getState().nodeId).toBe('no1');

    // no1: 1 line
    drainNarration(player, 1);
    const state = player.getState();
    expect(state.nodeId).toBe('bad_end');
    expect(state.phase).toBe('game_over');
  });

  it('전체 Y 경로: n1(4줄) → n2 → Y → yes1(9줄) → obj → advance → end_play → done(HeroSelectScene)', () => {
    const player = new StoryPlayer(INTRO_SCRIPT);

    // n1: 4 lines
    drainNarration(player, 4);
    expect(player.getState().nodeId).toBe('n2');

    // n2: prompt 진행 후 Y
    reachChoosing(player);
    player.selectChoice('Y');
    expect(player.getState().nodeId).toBe('yes1');

    // yes1: 9 lines
    drainNarration(player, 9);
    expect(player.getState().nodeId).toBe('obj');
    expect(player.getState().phase).toBe('objective');

    // obj → end_play
    player.advance();
    const state = player.getState();
    expect(state.nodeId).toBe('end_play');
    expect(state.phase).toBe('done');
    expect(state.doneTarget).toBe('HeroSelectScene');
  });

  it('game_over 후 restart() → startId 처음부터 재시작', () => {
    const player = new StoryPlayer(INTRO_SCRIPT);
    drainNarration(player, 4);
    reachChoosing(player);
    player.selectChoice('N');
    drainNarration(player, 1);
    expect(player.getState().phase).toBe('game_over');

    // 다시하기
    player.restart();
    const state = player.getState();
    expect(state.nodeId).toBe('n1');
    expect(state.phase).toBe('typing');
    expect(state.lineIndex).toBe(0);
    expect(state.charIndex).toBe(0);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 10. game_over phase
// ══════════════════════════════════════════════════════════════════════════════

describe('game_over phase', () => {
  const gameOverScript: StoryScript = {
    startId: 'bad',
    nodes: {
      bad: {
        id: 'bad', type: 'game_over',
        title: 'GAME OVER', body: '망했다', retryLabel: '다시하기',
      },
    },
  };

  it('game_over 노드 진입 시 phase=game_over', () => {
    const p = new StoryPlayer(gameOverScript);
    expect(p.getState().phase).toBe('game_over');
  });

  it('getGameOver() 반환값 검증', () => {
    const p = new StoryPlayer(gameOverScript);
    const go = p.getGameOver();
    expect(go).not.toBeNull();
    expect(go!.title).toBe('GAME OVER');
    expect(go!.body).toBe('망했다');
    expect(go!.retryLabel).toBe('다시하기');
  });

  it('game_over 에서 advance/tick 는 상태 변경 없음', () => {
    const p = new StoryPlayer(gameOverScript);
    const before = p.getState();
    p.advance();
    p.tick(999, 30);
    expect(p.getState()).toEqual(before);
  });

  it('restart() 호출 시 startId 로 리셋', () => {
    const p = new StoryPlayer(gameOverScript);
    p.restart();
    // bad 는 single-node script 라 restart → 다시 game_over
    expect(p.getState().phase).toBe('game_over');
    expect(p.getState().nodeId).toBe('bad');
  });

  it('non-game_over phase 에서 getGameOver() → null', () => {
    const p = new StoryPlayer(narrationScript);
    expect(p.getGameOver()).toBeNull();
  });
});
