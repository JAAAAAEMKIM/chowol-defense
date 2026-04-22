import type {
  StoryScript,
  StoryNode,
  StoryLine,
  ChoiceOption,
  NarrationNode,
  ChoiceNode,
  ObjectiveNode,
  GameOverNode,
} from './StoryNode';

export type StoryPhase =
  | 'typing'      // 라인/프롬프트 문자 단위 출현
  | 'waiting'     // 라인/프롬프트 완료, Enter 대기
  | 'choosing'    // 선택지 표시 (prompt 이미 완료된 상태)
  | 'objective'   // 목표 모달
  | 'game_over'   // GAME OVER + 다시하기
  | 'done';       // 씬 종료, 다음 씬 라우팅

export interface StoryState {
  nodeId: string;
  lineIndex: number;
  charIndex: number;
  phase: StoryPhase;
  lineLength: number;
  doneTarget?: 'HeroSelectScene' | 'MenuScene';
  cursor?: number;
}

type StateListener = (state: Readonly<StoryState>) => void;

export class StoryPlayer {
  private readonly script: StoryScript;
  private state: StoryState;
  private listeners: Set<StateListener> = new Set();
  // 타자기 서브-문자 시간 누적.
  private typingAccumMs: number = 0;

  constructor(script: StoryScript) {
    if (!script.nodes || Object.keys(script.nodes).length === 0) {
      throw new Error('StoryScript has no nodes');
    }
    const startNode = script.nodes[script.startId];
    if (!startNode) {
      throw new Error(`StoryScript startId "${script.startId}" not found in nodes`);
    }
    this.script = script;
    this.state = this.buildInitialState(script.startId, startNode);
  }

  // ------------------------------------------------------------------ helpers

  private buildInitialState(nodeId: string, node: StoryNode): StoryState {
    switch (node.type) {
      case 'narration': {
        const firstLine = node.lines[0];
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'typing',
          lineLength: firstLine.text.length,
        };
      }
      case 'choice':
        // prompt 를 타자기 효과로 표시. typing 완료 → waiting → advance → choosing
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'typing',
          lineLength: node.prompt.text.length,
          cursor: 0,
        };
      case 'objective':
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'objective',
          lineLength: 0,
        };
      case 'end':
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'done',
          lineLength: 0,
          doneTarget: node.target,
        };
      case 'game_over':
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'game_over',
          lineLength: 0,
        };
    }
  }

  private transitionTo(nodeId: string): void {
    const node = this.script.nodes[nodeId];
    if (!node) {
      this.state = {
        ...this.state,
        nodeId,
        phase: 'done',
        lineLength: 0,
      };
      this.notify();
      return;
    }
    this.state = this.buildInitialState(nodeId, node);
    this.notify();
  }

  private notify(): void {
    const snap = this.getState();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private currentNode(): StoryNode {
    return this.script.nodes[this.state.nodeId];
  }

  // ------------------------------------------------------------------ public API

  tick(deltaMs: number, msPerChar: number): void {
    if (this.state.phase !== 'typing') {
      this.typingAccumMs = 0;
      return;
    }
    if (msPerChar <= 0) return;

    this.typingAccumMs += deltaMs;
    const charsToAdd = Math.floor(this.typingAccumMs / msPerChar);
    if (charsToAdd <= 0) return;
    this.typingAccumMs -= charsToAdd * msPerChar;

    const prev = this.state.charIndex;
    const next = Math.min(prev + charsToAdd, this.state.lineLength);
    if (next === prev) return;

    if (next >= this.state.lineLength) {
      this.state = { ...this.state, charIndex: this.state.lineLength, phase: 'waiting' };
      this.typingAccumMs = 0;
    } else {
      this.state = { ...this.state, charIndex: next };
    }
    this.notify();
  }

  advance(): void {
    const { phase } = this.state;
    const node = this.currentNode();

    if (phase === 'typing') {
      // 라인 즉시 완료
      this.state = { ...this.state, charIndex: this.state.lineLength, phase: 'waiting' };
      this.notify();
      return;
    }

    if (phase === 'waiting') {
      // narration: 다음 라인 또는 다음 노드
      if (node.type === 'narration') {
        const nextLineIndex = this.state.lineIndex + 1;
        if (nextLineIndex < node.lines.length) {
          const nextLine = node.lines[nextLineIndex];
          this.state = {
            ...this.state,
            lineIndex: nextLineIndex,
            charIndex: 0,
            phase: 'typing',
            lineLength: nextLine.text.length,
          };
          this.notify();
        } else {
          this.transitionTo(node.next);
        }
        return;
      }
      // choice prompt 완료 → 선택 UI 진입
      if (node.type === 'choice') {
        this.state = { ...this.state, phase: 'choosing', cursor: this.state.cursor ?? 0 };
        this.notify();
        return;
      }
      return;
    }

    if (phase === 'objective') {
      if (node.type === 'objective') {
        this.transitionTo(node.next);
      }
      return;
    }

    // choosing, game_over, done: no-op
  }

  moveCursor(dir: -1 | 1): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode();
    if (node.type !== 'choice') return;
    const len = node.options.length;
    const current = this.state.cursor ?? 0;
    const next = ((current + dir) + len) % len;
    if (next === current) return;
    this.state = { ...this.state, cursor: next };
    this.notify();
  }

  confirmChoice(): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode();
    if (node.type !== 'choice') return;
    const cursor = this.state.cursor ?? 0;
    const option = node.options[cursor];
    if (!option) return;
    this.selectChoice(option.key);
  }

  selectChoice(key: 'Y' | 'N'): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode();
    if (node.type !== 'choice') return;
    const option = node.options.find(o => o.key === key);
    if (!option) return;
    this.transitionTo(option.next);
  }

  skipAll(): void {
    this.state = {
      ...this.state,
      phase: 'done',
      lineLength: this.state.lineLength,
      doneTarget: 'HeroSelectScene',
    };
    this.notify();
  }

  /** GAME OVER 다시하기 — 스크립트 startId 로 리셋 */
  restart(): void {
    const startNode = this.script.nodes[this.script.startId];
    if (!startNode) return;
    this.typingAccumMs = 0;
    this.state = this.buildInitialState(this.script.startId, startNode);
    this.notify();
  }

  getState(): Readonly<StoryState> {
    return { ...this.state };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * 현재 표시되어야 할 가시 텍스트:
   * - narration: 현재 라인의 slice(0, charIndex) (waiting/done 시 전체)
   * - choice typing/waiting: prompt 의 slice (waiting 시 전체)
   * - 나머지: ''
   */
  getVisibleLineText(): string {
    const node = this.currentNode();
    const { phase, charIndex } = this.state;

    if (node.type === 'narration') {
      const line = node.lines[this.state.lineIndex];
      if (!line) return '';
      if (phase === 'waiting') return line.text;
      if (phase === 'typing') return line.text.slice(0, charIndex);
      return '';
    }

    if (node.type === 'choice') {
      if (phase === 'waiting') return node.prompt.text;
      if (phase === 'typing') return node.prompt.text.slice(0, charIndex);
      return '';
    }

    return '';
  }

  /**
   * 현재 render 중인 StoryLine. typing/waiting 시점에 narration/choice 모두 지원.
   */
  getCurrentLine(): StoryLine | null {
    const node = this.currentNode();
    const { phase } = this.state;
    if (phase !== 'typing' && phase !== 'waiting') return null;
    if (node.type === 'narration') return node.lines[this.state.lineIndex] ?? null;
    if (node.type === 'choice') return node.prompt;
    return null;
  }

  getChoiceOptions(): readonly ChoiceOption[] | null {
    if (this.state.phase !== 'choosing') return null;
    const node = this.currentNode();
    if (node.type !== 'choice') return null;
    return node.options;
  }

  getObjective(): { title: string; body: string } | null {
    if (this.state.phase !== 'objective') return null;
    const node = this.currentNode();
    if (node.type !== 'objective') return null;
    return { title: node.title, body: node.body };
  }

  /** GAME OVER 모달 데이터 */
  getGameOver(): { title: string; body: string; retryLabel: string } | null {
    if (this.state.phase !== 'game_over') return null;
    const node = this.currentNode();
    if (node.type !== 'game_over') return null;
    return { title: node.title, body: node.body, retryLabel: node.retryLabel };
  }
}

// 재export (외부 사용 편의)
export type { StoryLine, ChoiceOption, StoryNode, NarrationNode, ChoiceNode, ObjectiveNode, GameOverNode };
