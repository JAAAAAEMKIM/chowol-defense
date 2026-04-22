import type { StoryLine, ChoiceOption } from '../../domain/story/StoryNode';
import type { StoryState } from '../../domain/story/StoryPlayer';

/**
 * UI 에 보낼 명령. StoryScene 은 이를 받아 실제 Phaser 컴포넌트 호출로 매핑한다.
 * Pure TypeScript 만으로 테스트 가능하게 의도적으로 Phaser 참조 제거.
 */
export type UIAction =
  | { type: 'dialog.show' }
  | { type: 'dialog.hide' }
  | { type: 'dialog.beginLine'; line: StoryLine }
  | { type: 'dialog.setText'; text: string }
  | { type: 'dialog.showIndicator' }
  | { type: 'dialog.hideIndicator' }
  | { type: 'choice.show'; options: readonly ChoiceOption[] }
  | { type: 'choice.setCursor'; index: number }
  | { type: 'choice.hide' }
  | { type: 'objective.show'; title: string; body: string }
  | { type: 'objective.hide' }
  | { type: 'route'; target: 'HeroSelectScene' | 'MenuScene' };

/** StoryPlayer 가 제공하는 파생 정보의 shape (테스트용 인터페이스) */
export interface StoryViewSnapshot {
  /** narration/choosing 에서 DialogBox 에 들어갈 현재 보이는 텍스트 */
  visibleText: string;
  /** narration 현재 라인 (없으면 null) */
  currentLine: StoryLine | null;
  /** choosing 시 제시할 옵션들 */
  choiceOptions: readonly ChoiceOption[] | null;
  /** choosing 시 DialogBox 에 표시할 prompt */
  choicePrompt: StoryLine | null;
  /** objective 노드의 타이틀/본문 */
  objective: { title: string; body: string } | null;
}

/**
 * 이전 상태와 현재 상태를 비교해 필요한 UI 변경 액션을 생성.
 *
 * 설계 원칙:
 * - **Pure**: 동일 입력 동일 출력. Phaser 참조 없음.
 * - **Minimal diff**: 변화가 있을 때만 액션 emit (중복 dialog.show 방지).
 * - **안전 기본값**: prev 가 null (초기 진입) 일 때 올바른 초기 UI 세팅.
 *
 * StoryScene 에서 구독 콜백으로 호출:
 *   const actions = deriveUIActions(current, this.lastState, view);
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

  // typing/waiting 은 동일 "narration 그룹" — 둘 사이 전환은 phase 전환으로 취급하지 않음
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
      }

      // 새 라인 진입 (노드 전이 또는 라인 진행 또는 narration 그룹 재진입)
      const newLine =
        previous === null ||
        previous.nodeId !== current.nodeId ||
        previous.lineIndex !== current.lineIndex ||
        narrationEntry;

      if (newLine && view.currentLine) {
        actions.push({ type: 'dialog.beginLine', line: view.currentLine });
      }

      // 보이는 텍스트는 매 상태 변화마다 갱신 (타자기 효과)
      actions.push({ type: 'dialog.setText', text: view.visibleText });

      // 인디케이터: waiting 이면 표시, typing 이면 숨김
      if (currPhase === 'waiting') {
        actions.push({ type: 'dialog.showIndicator' });
      } else {
        actions.push({ type: 'dialog.hideIndicator' });
      }
      break;
    }

    case 'choosing': {
      // DialogBox 는 prompt 표시용으로 유지
      if (phaseChanged) {
        actions.push({ type: 'dialog.show' });
        if (view.choicePrompt) {
          actions.push({ type: 'dialog.beginLine', line: view.choicePrompt });
          actions.push({ type: 'dialog.setText', text: view.choicePrompt.text });
        }
        actions.push({ type: 'dialog.hideIndicator' });
        actions.push({ type: 'objective.hide' });
        if (view.choiceOptions) {
          actions.push({ type: 'choice.show', options: view.choiceOptions });
        }
      }

      // 커서 위치 갱신
      actions.push({ type: 'choice.setCursor', index: current.cursor ?? 0 });
      break;
    }

    case 'objective': {
      // DialogBox 숨기고 Objective 모달 표시, choice 도 정리
      if (phaseChanged) {
        actions.push({ type: 'dialog.hide' });
        actions.push({ type: 'choice.hide' });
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

    case 'done': {
      // 모든 UI 정리 후 라우팅
      if (phaseChanged) {
        actions.push({ type: 'dialog.hide' });
        actions.push({ type: 'choice.hide' });
        actions.push({ type: 'objective.hide' });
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
