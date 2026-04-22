export type LineStyle = 'speech' | 'thought' | 'narration';

export interface StoryLine {
  text: string;
  style: LineStyle;
}

export type NarrationNode = {
  id: string;
  type: 'narration';
  lines: StoryLine[];
  next: string;
};

export type ChoiceOption = {
  key: 'Y' | 'N';
  label: string;
  next: string;
};

export type ChoiceNode = {
  id: string;
  type: 'choice';
  prompt: StoryLine;
  options: ChoiceOption[];
};

export type ObjectiveNode = {
  id: string;
  type: 'objective';
  title: string;
  body: string;
  next: string;
};

export type EndNode = {
  id: string;
  type: 'end';
  target: 'HeroSelectScene' | 'MenuScene';
};

/** "나쁜 엔딩" — GAME OVER 모달 표시 후 "다시하기" 로 스토리 재시작 */
export type GameOverNode = {
  id: string;
  type: 'game_over';
  title: string;
  body: string;
  retryLabel: string;
};

export type StoryNode = NarrationNode | ChoiceNode | ObjectiveNode | EndNode | GameOverNode;

export interface StoryScript {
  startId: string;
  nodes: Record<string, StoryNode>;
}
