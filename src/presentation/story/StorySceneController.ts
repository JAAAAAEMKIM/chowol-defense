import type { StoryLine, ChoiceOption } from '../../domain/story/StoryNode';
import type { StoryState } from '../../domain/story/StoryPlayer';

/**
 * UI 에 보낼 명령. StoryScene 은 이를 받아 실제 Phaser 컴포넌트 호출로 매핑한다.
 * Pure TypeScript 만으로 테스트 가능하게 의도적으로 Phaser 참조 제거.
 */
export type SlotIndex = 0 | 1;

export type UIAction =
  | { type: 'dialog.show' }
  | { type: 'dialog.hide' }
  | { type: 'dialog.beginLineInSlot'; slot: SlotIndex; line: StoryLine }
  | { type: 'dialog.setTextInSlot'; slot: SlotIndex; text: string }
  | { type: 'dialog.showIndicator' }
  | { type: 'dialog.hideIndicator' }
  | { type: 'choice.show'; options: readonly ChoiceOption[] }
  | { type: 'choice.setCursor'; index: number }
  | { type: 'choice.hide' }
  | { type: 'objective.show'; title: string; body: string }
  | { type: 'objective.hide' }
  | { type: 'gameOver.show'; title: string; body: string; retryLabel: string }
  | { type: 'gameOver.hide' }
  | { type: 'route'; target: 'HeroSelectScene' | 'MenuScene' };

/** StoryPlayer 가 제공하는 파생 정보의 shape (테스트용 인터페이스) */
export interface StoryViewSnapshot {
  /** 현재 보이는 텍스트 (타자기 slice 또는 전체) */
  visibleText: string;
  /** 현재 라인 (narration 라인 또는 choice prompt). typing/waiting 이외 null */
  currentLine: StoryLine | null;
  /** choosing 시 제시할 옵션들 */
  choiceOptions: readonly ChoiceOption[] | null;
  /** objective 노드의 타이틀/본문 */
  objective: { title: string; body: string } | null;
  /** game_over 노드의 데이터 */
  gameOver: { title: string; body: string; retryLabel: string } | null;
}

/**
 * 이전 상태와 현재 상태를 비교해 필요한 UI 변경 액션을 생성.
 *
 * 설계 원칙:
 * - **Pure**: 동일 입력 동일 출력. Phaser 참조 없음.
 * - **Minimal diff**: 변화가 있을 때만 액션 emit (중복 show/hide 방지).
 * - **2-슬롯 DialogBox**: lineIndex % 2 로 위/아래 슬롯 분배.
 *   slot=0 진입 = pair 시작 = 두 슬롯 모두 초기화 (beginLineInSlot 0 에 구현).
 *   slot=1 진입 = 위 슬롯 유지, 아래만 초기화.
 *
 * StoryScene 에서 구독 콜백으로 호출:
 *   const actions = deriveUIActions(current, this.prevState, view);
 *   actions.forEach(apply);
 */
export function deriveUIActions(
  current: Readonly<StoryState>,
  previous: Readonly<StoryState> | null,
  view: StoryViewSnapshot,
): UIAction[] {
  const actions: UIAction[] = [];
  const prevPhase = previous?.phase;
  const currPhase = current.phase;
  const phaseChanged = prevPhase !== currPhase;

  // typing/waiting 은 "narration 그룹" — 둘 사이 전환은 phase 전환으로 취급하지 않음
  const isNarrationPhase = (p: string | undefined): boolean =>
    p === 'typing' || p === 'waiting';
  const narrationEntry = !isNarrationPhase(prevPhase) && isNarrationPhase(currPhase);

  switch (currPhase) {
    case 'typing':
    case 'waiting': {
      // narration 그룹으로 새로 진입한 경우에만 dialog 재표시 + 다른 UI 숨기기
      if (narrationEntry) {
        actions.push({ type: 'dialog.show' });
        actions.push({ type: 'choice.hide' });
        actions.push({ type: 'objective.hide' });
        actions.push({ type: 'gameOver.hide' });
      }

      // 새 라인 진입 (노드 전이 또는 라인 진행 또는 narration 그룹 재진입)
      const newLine =
        previous === null ||
        previous.nodeId !== current.nodeId ||
        previous.lineIndex !== current.lineIndex ||
        narrationEntry;

      // 2-슬롯: lineIndex % 2 로 slot 결정
      const slot: SlotIndex = (current.lineIndex % 2) as SlotIndex;

      if (newLine && view.currentLine) {
        actions.push({ type: 'dialog.beginLineInSlot', slot, line: view.currentLine });
      }

      actions.push({ type: 'dialog.setTextInSlot', slot, text: view.visibleText });

      if (currPhase === 'waiting') {
        actions.push({ type: 'dialog.showIndicator' });
      } else {
        actions.push({ type: 'dialog.hideIndicator' });
      }
      break;
    }

    case 'choosing': {
      // prompt 는 이미 typing/waiting 단계에서 DialogBox 슬롯에 그려짐.
      // choosing 진입 시 dialog 유지 + ChoiceBox 표시.
      if (phaseChanged) {
        actions.push({ type: 'dialog.show' });
        actions.push({ type: 'dialog.hideIndicator' });
        actions.push({ type: 'objective.hide' });
        actions.push({ type: 'gameOver.hide' });
        if (view.choiceOptions) {
          actions.push({ type: 'choice.show', options: view.choiceOptions });
        }
      }
      actions.push({ type: 'choice.setCursor', index: current.cursor ?? 0 });
      break;
    }

    case 'objective': {
      if (phaseChanged) {
        actions.push({ type: 'dialog.hide' });
        actions.push({ type: 'choice.hide' });
        actions.push({ type: 'gameOver.hide' });
        if (view.objective) {
          actions.push({
            type: 'objective.show',
            title: view.objective.title,
            body: view.objective.body,
          });
        }
      }
      break;
    }

    case 'game_over': {
      if (phaseChanged) {
        actions.push({ type: 'dialog.hide' });
        actions.push({ type: 'choice.hide' });
        actions.push({ type: 'objective.hide' });
        if (view.gameOver) {
          actions.push({
            type: 'gameOver.show',
            title: view.gameOver.title,
            body: view.gameOver.body,
            retryLabel: view.gameOver.retryLabel,
          });
        }
      }
      break;
    }

    case 'done': {
      if (phaseChanged) {
        actions.push({ type: 'dialog.hide' });
        actions.push({ type: 'choice.hide' });
        actions.push({ type: 'objective.hide' });
        actions.push({ type: 'gameOver.hide' });
        actions.push({
          type: 'route',
          target: current.doneTarget ?? 'HeroSelectScene',
        });
      }
      break;
    }
  }

  return actions;
}
