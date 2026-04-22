import type {
  StoryScript,
  StoryNode,
  StoryLine,
  ChoiceOption,
  NarrationNode,
  ChoiceNode,
  ObjectiveNode,
} from './StoryNode';

export type StoryPhase = 'typing' | 'waiting' | 'choosing' | 'objective' | 'done';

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
  // 타자기 서브-문자 시간 누적. 매 프레임 deltaMs 가 msPerChar 보다 작아도
  // 누적되어 결국 char 단위로 진행되도록 함.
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
        return {
          nodeId,
          lineIndex: 0,
          charIndex: 0,
          phase: 'choosing',
          lineLength: 0,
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
    }
  }

  private transitionTo(nodeId: string): void {
    const node = this.script.nodes[nodeId];
    if (!node) {
      // If missing, go done safely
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

    if (phase === 'typing') {
      // Snap to end of current line
      this.state = { ...this.state, charIndex: this.state.lineLength, phase: 'waiting' };
      this.notify();
      return;
    }

    if (phase === 'waiting') {
      const node = this.currentNode() as NarrationNode;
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
        // Advance to next node
        this.transitionTo(node.next);
      }
      return;
    }

    if (phase === 'objective') {
      const node = this.currentNode() as ObjectiveNode;
      this.transitionTo(node.next);
      return;
    }

    // choosing and done: no-op
  }

  moveCursor(dir: -1 | 1): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode() as ChoiceNode;
    const len = node.options.length;
    const current = this.state.cursor ?? 0;
    const next = ((current + dir) + len) % len;
    if (next === current) return;
    this.state = { ...this.state, cursor: next };
    this.notify();
  }

  confirmChoice(): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode() as ChoiceNode;
    const cursor = this.state.cursor ?? 0;
    const option = node.options[cursor];
    if (!option) return;
    this.selectChoice(option.key);
  }

  selectChoice(key: 'Y' | 'N'): void {
    if (this.state.phase !== 'choosing') return;
    const node = this.currentNode() as ChoiceNode;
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

  getState(): Readonly<StoryState> {
    return { ...this.state };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getVisibleLineText(): string {
    const node = this.currentNode();
    if (node.type !== 'narration') return '';
    const line = node.lines[this.state.lineIndex];
    if (!line) return '';
    if (this.state.phase === 'waiting' || this.state.phase === 'done') {
      return line.text;
    }
    return line.text.slice(0, this.state.charIndex);
  }

  getCurrentLine(): StoryLine | null {
    const node = this.currentNode();
    if (node.type !== 'narration') return null;
    const { phase } = this.state;
    if (phase !== 'typing' && phase !== 'waiting') return null;
    return node.lines[this.state.lineIndex] ?? null;
  }

  getChoiceOptions(): readonly ChoiceOption[] | null {
    if (this.state.phase !== 'choosing') return null;
    const node = this.currentNode();
    if (node.type !== 'choice') return null;
    return node.options;
  }

  /** choosing phase 에서 노출할 prompt 라인 (예: "창을 연다."). 다른 phase 는 null */
  getChoicePrompt(): StoryLine | null {
    if (this.state.phase !== 'choosing') return null;
    const node = this.currentNode();
    if (node.type !== 'choice') return null;
    return node.prompt;
  }

  getObjective(): { title: string; body: string } | null {
    if (this.state.phase !== 'objective') return null;
    const node = this.currentNode();
    if (node.type !== 'objective') return null;
    return { title: node.title, body: node.body };
  }
}
