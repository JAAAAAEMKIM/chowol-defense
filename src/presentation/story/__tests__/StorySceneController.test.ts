import { describe, it, expect } from 'vitest';
import { deriveUIActions } from '../StorySceneController';
import type { StoryState } from '../../../domain/story/StoryPlayer';
import type { StoryViewSnapshot, UIAction } from '../StorySceneController';
import type { StoryLine, ChoiceOption } from '../../../domain/story/StoryNode';

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────

function makeState(overrides: Partial<StoryState> = {}): StoryState {
  return {
    nodeId: 'n1',
    lineIndex: 0,
    charIndex: 0,
    phase: 'typing',
    lineLength: 10,
    ...overrides,
  };
}

function makeView(overrides: Partial<StoryViewSnapshot> = {}): StoryViewSnapshot {
  return {
    visibleText: '',
    currentLine: null,
    choiceOptions: null,
    objective: null,
    gameOver: null,
    ...overrides,
  };
}

const line = (text: string, style: StoryLine['style'] = 'narration'): StoryLine => ({ text, style });
const options: ChoiceOption[] = [
  { key: 'Y', label: '예', next: 'yes' },
  { key: 'N', label: '아니오', next: 'no' },
];

function typesOf(actions: UIAction[]): string[] {
  return actions.map(a => a.type);
}

// ──────────────────────────────────────────────────────────────────────────────
// 초기 진입 (prev=null)
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — 초기 진입 (prev=null)', () => {
  it('typing 초기 진입 (lineIndex=0): 모든 UI hide + dialog.show + slot=0 beginLine + setText + hideIndicator', () => {
    const current = makeState({ phase: 'typing', charIndex: 3 });
    const view = makeView({ visibleText: 'Hel', currentLine: line('Hello world') });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.show',
      'choice.hide',
      'objective.hide',
      'gameOver.hide',
      'dialog.beginLineInSlot',
      'dialog.setTextInSlot',
      'dialog.hideIndicator',
    ]);
    const begin = actions.find(a => a.type === 'dialog.beginLineInSlot');
    if (begin && begin.type === 'dialog.beginLineInSlot') expect(begin.slot).toBe(0);
    const setText = actions.find(a => a.type === 'dialog.setTextInSlot');
    if (setText && setText.type === 'dialog.setTextInSlot') {
      expect(setText.slot).toBe(0);
      expect(setText.text).toBe('Hel');
    }
  });

  it('waiting 초기 진입: showIndicator 포함', () => {
    const current = makeState({ phase: 'waiting', charIndex: 11 });
    const view = makeView({ visibleText: 'Hello world', currentLine: line('Hello world') });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toContain('dialog.showIndicator');
    expect(typesOf(actions)).not.toContain('dialog.hideIndicator');
  });

  it('choosing 초기 진입: dialog 유지 + 다른 UI hide + choice.show + setCursor', () => {
    const current = makeState({ phase: 'choosing', nodeId: 'n2', cursor: 0, lineLength: 0 });
    const view = makeView({ choiceOptions: options });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.show',
      'dialog.hideIndicator',
      'objective.hide',
      'gameOver.hide',
      'choice.show',
      'choice.setCursor',
    ]);
    const showChoice = actions.find(a => a.type === 'choice.show');
    if (showChoice && showChoice.type === 'choice.show') {
      expect(showChoice.options).toBe(options);
    }
  });

  it('objective 초기 진입: dialog/choice/gameOver hide + objective.show', () => {
    const current = makeState({ phase: 'objective', nodeId: 'obj', lineLength: 0 });
    const view = makeView({ objective: { title: 'OBJECTIVE', body: 'Body' } });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'gameOver.hide',
      'objective.show',
    ]);
  });

  it('game_over 초기 진입: dialog/choice/objective hide + gameOver.show', () => {
    const current = makeState({ phase: 'game_over', nodeId: 'bad_end', lineLength: 0 });
    const view = makeView({
      gameOver: { title: 'GAME OVER', body: '...망', retryLabel: '다시하기' },
    });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'gameOver.show',
    ]);
    const show = actions.find(a => a.type === 'gameOver.show');
    if (show && show.type === 'gameOver.show') {
      expect(show.title).toBe('GAME OVER');
      expect(show.retryLabel).toBe('다시하기');
    }
  });

  it('done 초기 진입: 모두 hide + route', () => {
    const current = makeState({ phase: 'done', doneTarget: 'MenuScene', lineLength: 0 });
    const actions = deriveUIActions(current, null, makeView());
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'gameOver.hide',
      'route',
    ]);
    const route = actions.find(a => a.type === 'route');
    if (route && route.type === 'route') expect(route.target).toBe('MenuScene');
  });

  it('done 에 doneTarget 없으면 기본 HeroSelectScene 라우팅', () => {
    const current = makeState({ phase: 'done', lineLength: 0 });
    const actions = deriveUIActions(current, null, makeView());
    const route = actions.find(a => a.type === 'route');
    if (route && route.type === 'route') expect(route.target).toBe('HeroSelectScene');
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// 진행 중 상태 변화 (phase unchanged)
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — phase 불변 진행', () => {
  it('typing 중 charIndex 증가: setTextInSlot(slot=0) + hideIndicator', () => {
    const prev = makeState({ phase: 'typing', charIndex: 3 });
    const curr = makeState({ phase: 'typing', charIndex: 4 });
    const view = makeView({ visibleText: 'Hell', currentLine: line('Hello') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual(['dialog.setTextInSlot', 'dialog.hideIndicator']);
    const s = actions[0];
    if (s.type === 'dialog.setTextInSlot') expect(s.slot).toBe(0);
  });

  it('choosing 커서 이동만: setCursor 만 emit', () => {
    const prev = makeState({ phase: 'choosing', cursor: 0 });
    const curr = makeState({ phase: 'choosing', cursor: 1 });
    const actions = deriveUIActions(curr, prev, makeView({ choiceOptions: options }));
    expect(typesOf(actions)).toEqual(['choice.setCursor']);
    const sc = actions[0];
    if (sc.type === 'choice.setCursor') expect(sc.index).toBe(1);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// 2-슬롯 라인 쌍 진행
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — 2-슬롯 라인 쌍 진행', () => {
  it('라인 1 진입: slot=1 beginLineInSlot', () => {
    const prev = makeState({ phase: 'waiting', lineIndex: 0 });
    const curr = makeState({ phase: 'typing', lineIndex: 1, charIndex: 1 });
    const view = makeView({ visibleText: 'H', currentLine: line('Hi') });
    const actions = deriveUIActions(curr, prev, view);
    const begin = actions.find(a => a.type === 'dialog.beginLineInSlot');
    if (begin && begin.type === 'dialog.beginLineInSlot') expect(begin.slot).toBe(1);
    const setText = actions.find(a => a.type === 'dialog.setTextInSlot');
    if (setText && setText.type === 'dialog.setTextInSlot') expect(setText.slot).toBe(1);
  });

  it('라인 2 진입: slot=0 beginLineInSlot (DialogBox 내부에서 두 슬롯 clear)', () => {
    const prev = makeState({ phase: 'waiting', lineIndex: 1 });
    const curr = makeState({ phase: 'typing', lineIndex: 2, charIndex: 1 });
    const view = makeView({ visibleText: 'A', currentLine: line('Abc') });
    const actions = deriveUIActions(curr, prev, view);
    const begin = actions.find(a => a.type === 'dialog.beginLineInSlot');
    if (begin && begin.type === 'dialog.beginLineInSlot') expect(begin.slot).toBe(0);
  });

  it('라인 3 진입: slot=1', () => {
    const prev = makeState({ phase: 'waiting', lineIndex: 2 });
    const curr = makeState({ phase: 'typing', lineIndex: 3, charIndex: 0 });
    const view = makeView({ visibleText: '', currentLine: line('x') });
    const actions = deriveUIActions(curr, prev, view);
    const begin = actions.find(a => a.type === 'dialog.beginLineInSlot');
    if (begin && begin.type === 'dialog.beginLineInSlot') expect(begin.slot).toBe(1);
  });

  it('lineIndex 유지 시 beginLineInSlot 없음 (같은 라인 내 charIndex 진행)', () => {
    const prev = makeState({ phase: 'typing', lineIndex: 1, charIndex: 0 });
    const curr = makeState({ phase: 'typing', lineIndex: 1, charIndex: 3 });
    const view = makeView({ visibleText: 'abc', currentLine: line('abcdef') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).not.toContain('dialog.beginLineInSlot');
    expect(typesOf(actions)).toContain('dialog.setTextInSlot');
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// phase 전환
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — phase 전환', () => {
  it('waiting → typing (다음 라인): beginLineInSlot(slot=1) 포함', () => {
    const prev = makeState({ phase: 'waiting', lineIndex: 0 });
    const curr = makeState({ phase: 'typing', lineIndex: 1, charIndex: 0 });
    const view = makeView({ visibleText: '', currentLine: line('다음', 'speech') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toContain('dialog.beginLineInSlot');
  });

  it('waiting → choosing: dialog 유지 + choice.show', () => {
    const prev = makeState({ phase: 'waiting', nodeId: 'n2' });
    const curr = makeState({ phase: 'choosing', nodeId: 'n2', cursor: 0, lineLength: 0 });
    const view = makeView({ choiceOptions: options });
    const actions = deriveUIActions(curr, prev, view);
    const types = typesOf(actions);
    expect(types).toContain('dialog.show');
    expect(types).toContain('choice.show');
    expect(types).toContain('choice.setCursor');
    expect(types).not.toContain('dialog.hide');
  });

  it('choosing → typing (분기 진입, 다른 노드): dialog.show + choice.hide + slot=0 beginLineInSlot', () => {
    const prev = makeState({ phase: 'choosing', nodeId: 'n2' });
    const curr = makeState({ phase: 'typing', nodeId: 'yes1', lineIndex: 0, charIndex: 2 });
    const view = makeView({ visibleText: '"아', currentLine: line('"아-!', 'speech') });
    const actions = deriveUIActions(curr, prev, view);
    const types = typesOf(actions);
    expect(types).toContain('dialog.show');
    expect(types).toContain('choice.hide');
    expect(types).toContain('dialog.beginLineInSlot');
  });

  it('waiting → objective: dialog/choice/gameOver hide + objective.show', () => {
    const prev = makeState({ phase: 'waiting', nodeId: 'yes1' });
    const curr = makeState({ phase: 'objective', nodeId: 'obj', lineLength: 0 });
    const view = makeView({ objective: { title: 'T', body: 'B' } });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'gameOver.hide',
      'objective.show',
    ]);
  });

  it('waiting → game_over (N 분기): gameOver.show', () => {
    const prev = makeState({ phase: 'waiting', nodeId: 'no1' });
    const curr = makeState({ phase: 'game_over', nodeId: 'bad_end', lineLength: 0 });
    const view = makeView({ gameOver: { title: 'GAME OVER', body: 'body', retryLabel: '다시' } });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'gameOver.show',
    ]);
  });

  it('game_over → typing (restart): narrationEntry 처리로 gameOver.hide + dialog.show', () => {
    const prev = makeState({ phase: 'game_over', nodeId: 'bad_end' });
    const curr = makeState({ phase: 'typing', nodeId: 'n1', lineIndex: 0, charIndex: 0 });
    const view = makeView({ visibleText: '', currentLine: line('..') });
    const actions = deriveUIActions(curr, prev, view);
    const types = typesOf(actions);
    expect(types).toContain('dialog.show');
    expect(types).toContain('gameOver.hide');
  });

  it('objective → done: 모두 hide + route', () => {
    const prev = makeState({ phase: 'objective', nodeId: 'obj' });
    const curr = makeState({ phase: 'done', nodeId: 'end_play', doneTarget: 'HeroSelectScene', lineLength: 0 });
    const actions = deriveUIActions(curr, prev, makeView());
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'gameOver.hide',
      'route',
    ]);
  });

  it('skip 은 어느 phase 에서든 done → HeroSelectScene 라우팅', () => {
    for (const from of ['typing', 'waiting', 'choosing', 'objective', 'game_over'] as const) {
      const prev = makeState({ phase: from });
      const curr = makeState({ phase: 'done', doneTarget: 'HeroSelectScene', lineLength: 0 });
      const actions = deriveUIActions(curr, prev, makeView());
      const r = actions.find(a => a.type === 'route');
      expect(r?.type).toBe('route');
      if (r && r.type === 'route') expect(r.target).toBe('HeroSelectScene');
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// 엣지 / 멱등성
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — 엣지', () => {
  it('동일 상태 두 번 derive: 같은 액션 반환', () => {
    const prev = makeState({ phase: 'typing', charIndex: 3 });
    const curr = makeState({ phase: 'typing', charIndex: 3 });
    const view = makeView({ visibleText: 'Hel', currentLine: line('Hello') });
    const a1 = deriveUIActions(curr, prev, view);
    const a2 = deriveUIActions(curr, prev, view);
    expect(a1).toEqual(a2);
  });

  it('currentLine 이 null 이면 beginLineInSlot 액션 skip', () => {
    const prev = makeState({ phase: 'choosing' });
    const curr = makeState({ phase: 'typing', charIndex: 0 });
    const view = makeView({ visibleText: '', currentLine: null });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).not.toContain('dialog.beginLineInSlot');
  });
});
