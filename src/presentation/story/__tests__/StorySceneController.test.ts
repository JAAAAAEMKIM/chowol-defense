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
    choicePrompt: null,
    objective: null,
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
  it('typing phase 초기 진입: dialog.show + beginLine + setText + hideIndicator', () => {
    const current = makeState({ phase: 'typing', charIndex: 3 });
    const view = makeView({ visibleText: 'Hel', currentLine: line('Hello world') });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.show',
      'choice.hide',
      'objective.hide',
      'dialog.beginLine',
      'dialog.setText',
      'dialog.hideIndicator',
    ]);
    const setText = actions.find(a => a.type === 'dialog.setText');
    expect(setText).toEqual({ type: 'dialog.setText', text: 'Hel' });
  });

  it('waiting phase 초기 진입: showIndicator 포함', () => {
    const current = makeState({ phase: 'waiting', charIndex: 11 });
    const view = makeView({ visibleText: 'Hello world', currentLine: line('Hello world') });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toContain('dialog.showIndicator');
    expect(typesOf(actions)).not.toContain('dialog.hideIndicator');
  });

  it('choosing phase 초기 진입: dialog.show + prompt 표시 + choice.show + setCursor', () => {
    const current = makeState({ phase: 'choosing', nodeId: 'n2', cursor: 0, lineLength: 0 });
    const view = makeView({
      choiceOptions: options,
      choicePrompt: line('창을 연다.'),
    });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.show',
      'dialog.beginLine',
      'dialog.setText',
      'dialog.hideIndicator',
      'objective.hide',
      'choice.show',
      'choice.setCursor',
    ]);
    const setText = actions.find(a => a.type === 'dialog.setText');
    expect(setText).toEqual({ type: 'dialog.setText', text: '창을 연다.' });
    const showChoice = actions.find(a => a.type === 'choice.show');
    if (showChoice && showChoice.type === 'choice.show') {
      expect(showChoice.options).toBe(options);
    }
  });

  it('choosing phase 에 choicePrompt 가 없으면 prompt 액션 생략', () => {
    const current = makeState({ phase: 'choosing', cursor: 1 });
    const view = makeView({ choiceOptions: options, choicePrompt: null });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).not.toContain('dialog.beginLine');
    expect(typesOf(actions)).toContain('choice.show');
  });

  it('objective phase 초기 진입: dialog.hide + choice.hide + objective.show', () => {
    const current = makeState({ phase: 'objective', nodeId: 'obj', lineLength: 0 });
    const view = makeView({ objective: { title: 'OBJECTIVE', body: 'Body' } });
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.show',
    ]);
    const showObj = actions.find(a => a.type === 'objective.show');
    if (showObj && showObj.type === 'objective.show') {
      expect(showObj.title).toBe('OBJECTIVE');
      expect(showObj.body).toBe('Body');
    }
  });

  it('done phase 초기 진입: 모두 hide + route', () => {
    const current = makeState({ phase: 'done', doneTarget: 'MenuScene', lineLength: 0 });
    const view = makeView();
    const actions = deriveUIActions(current, null, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'route',
    ]);
    const route = actions.find(a => a.type === 'route');
    if (route && route.type === 'route') {
      expect(route.target).toBe('MenuScene');
    }
  });

  it('done 에 doneTarget 없으면 기본 HeroSelectScene 으로 라우팅', () => {
    const current = makeState({ phase: 'done', lineLength: 0 });
    const view = makeView();
    const actions = deriveUIActions(current, null, view);
    const route = actions.find(a => a.type === 'route');
    if (route && route.type === 'route') {
      expect(route.target).toBe('HeroSelectScene');
    }
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// 진행 중 상태 변화 (phase unchanged)
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — phase 불변 진행', () => {
  it('typing 중 charIndex 증가만: setText + hideIndicator. show 중복 없음', () => {
    const prev = makeState({ phase: 'typing', charIndex: 3 });
    const curr = makeState({ phase: 'typing', charIndex: 4 });
    const view = makeView({ visibleText: 'Hell', currentLine: line('Hello') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual(['dialog.setText', 'dialog.hideIndicator']);
  });

  it('waiting 유지: setText + showIndicator', () => {
    const prev = makeState({ phase: 'waiting', charIndex: 5, lineLength: 5 });
    const curr = makeState({ phase: 'waiting', charIndex: 5, lineLength: 5 });
    const view = makeView({ visibleText: 'Hello', currentLine: line('Hello') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual(['dialog.setText', 'dialog.showIndicator']);
  });

  it('choosing 커서만 이동: setCursor 만 emit', () => {
    const prev = makeState({ phase: 'choosing', cursor: 0 });
    const curr = makeState({ phase: 'choosing', cursor: 1 });
    const view = makeView({ choiceOptions: options, choicePrompt: line('창을 연다.') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual(['choice.setCursor']);
    const sc = actions[0];
    if (sc.type === 'choice.setCursor') expect(sc.index).toBe(1);
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// phase 전환
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — phase 전환', () => {
  it('typing → waiting (같은 라인): 진입 플래그 없음. setText + showIndicator', () => {
    const prev = makeState({ phase: 'typing', charIndex: 4, lineLength: 5 });
    const curr = makeState({ phase: 'waiting', charIndex: 5, lineLength: 5 });
    const view = makeView({ visibleText: 'Hello', currentLine: line('Hello') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual(['dialog.setText', 'dialog.showIndicator']);
  });

  it('waiting → typing (다음 라인): newLine=true 이므로 beginLine 포함', () => {
    const prev = makeState({ phase: 'waiting', lineIndex: 0 });
    const curr = makeState({ phase: 'typing', lineIndex: 1, charIndex: 1 });
    const view = makeView({ visibleText: 'H', currentLine: line('Hi', 'speech') });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toContain('dialog.beginLine');
    expect(typesOf(actions)).toContain('dialog.setText');
  });

  it('waiting → choosing 전환: dialog 재표시 + prompt 출력 + choice 표시', () => {
    const prev = makeState({ phase: 'waiting', nodeId: 'n1' });
    const curr = makeState({ phase: 'choosing', nodeId: 'n2', cursor: 0, lineLength: 0 });
    const view = makeView({
      choiceOptions: options,
      choicePrompt: line('창을 연다.'),
    });
    const actions = deriveUIActions(curr, prev, view);
    const types = typesOf(actions);
    expect(types).toContain('dialog.show');
    expect(types).toContain('dialog.beginLine');
    expect(types).toContain('dialog.setText');
    expect(types).toContain('choice.show');
    expect(types).toContain('choice.setCursor');
  });

  it('choosing → typing (Y 분기 진입): narration 재시작, choice 숨김', () => {
    const prev = makeState({ phase: 'choosing', nodeId: 'n2' });
    const curr = makeState({ phase: 'typing', nodeId: 'yes1', lineIndex: 0, charIndex: 2 });
    const view = makeView({ visibleText: '"아', currentLine: line('"아-!', 'speech') });
    const actions = deriveUIActions(curr, prev, view);
    const types = typesOf(actions);
    expect(types).toContain('dialog.show');
    expect(types).toContain('choice.hide');
    expect(types).toContain('dialog.beginLine');
    expect(types).toContain('dialog.setText');
    expect(types).toContain('dialog.hideIndicator');
  });

  it('waiting → objective: dialog 숨김 + choice 정리 + objective 표시', () => {
    const prev = makeState({ phase: 'waiting', nodeId: 'yes1' });
    const curr = makeState({ phase: 'objective', nodeId: 'obj', lineLength: 0 });
    const view = makeView({ objective: { title: 'T', body: 'B' } });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.show',
    ]);
  });

  it('objective → done: 모두 숨김 + route', () => {
    const prev = makeState({ phase: 'objective', nodeId: 'obj' });
    const curr = makeState({ phase: 'done', nodeId: 'end_play', doneTarget: 'HeroSelectScene', lineLength: 0 });
    const view = makeView();
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).toEqual([
      'dialog.hide',
      'choice.hide',
      'objective.hide',
      'route',
    ]);
    const r = actions[3];
    if (r.type === 'route') expect(r.target).toBe('HeroSelectScene');
  });

  it('아무 phase 에서든 done 진입 시 skip 결과 HeroSelectScene 라우팅', () => {
    for (const from of ['typing', 'waiting', 'choosing', 'objective'] as const) {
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
// 멱등성 / 중복 호출 안전
// ──────────────────────────────────────────────────────────────────────────────

describe('deriveUIActions — 중복/엣지', () => {
  it('동일 상태 두 번 derive: 같은 액션 반환 (side-effect 없음)', () => {
    const prev = makeState({ phase: 'typing', charIndex: 3 });
    const curr = makeState({ phase: 'typing', charIndex: 3 });
    const view = makeView({ visibleText: 'Hel', currentLine: line('Hello') });
    const a1 = deriveUIActions(curr, prev, view);
    const a2 = deriveUIActions(curr, prev, view);
    expect(a1).toEqual(a2);
  });

  it('currentLine 이 null 이면 beginLine 액션 skip', () => {
    const prev = makeState({ phase: 'choosing' });
    const curr = makeState({ phase: 'typing', charIndex: 0 });
    const view = makeView({ visibleText: '', currentLine: null });
    const actions = deriveUIActions(curr, prev, view);
    expect(typesOf(actions)).not.toContain('dialog.beginLine');
  });
});
