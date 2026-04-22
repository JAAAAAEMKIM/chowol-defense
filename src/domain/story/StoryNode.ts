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

export type StoryNode = NarrationNode | ChoiceNode | ObjectiveNode | EndNode;

export interface StoryScript {
  startId: string;
  nodes: Record<string, StoryNode>;
}
