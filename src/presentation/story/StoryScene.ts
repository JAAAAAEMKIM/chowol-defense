import Phaser from 'phaser';
import { StoryPlayer } from '../../domain/story/StoryPlayer';
import type { StoryState } from '../../domain/story/StoryPlayer';
import { INTRO_SCRIPT } from '../../domain/story/StoryScript';
import type { StoryScript } from '../../domain/story/StoryNode';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { DialogBox } from './DialogBox';
import { ChoiceBox } from './ChoiceBox';
import { ObjectiveModal } from './ObjectiveModal';
import { SkipButton } from './SkipButton';
import { GameOverOverlay } from './GameOverOverlay';
import { deriveUIActions } from './StorySceneController';
import type { UIAction, StoryViewSnapshot } from './StorySceneController';
import { WipeTransition } from './WipeTransition';

// 스크립트 레지스트리 (MVP 는 intro 1종)
const SCRIPTS: Record<string, StoryScript> = {
  intro: INTRO_SCRIPT,
};

interface StoryInitData {
  scriptId?: string;
}

export class StoryScene extends Phaser.Scene {
  private player!: StoryPlayer;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private objective!: ObjectiveModal;
  private gameOver!: GameOverOverlay;
  private skip!: SkipButton;
  private wipe!: WipeTransition;
  private unsubscribe?: () => void;
  private prevState: StoryState | null = null;
  private completed = false;

  constructor() {
    super({ key: 'StoryScene' });
  }

  init(data: StoryInitData = {}) {
    const script = SCRIPTS[data.scriptId ?? 'intro'] ?? INTRO_SCRIPT;
    this.player = new StoryPlayer(script);
    this.completed = false;
    this.prevState = null;
    this.wipeDone = false;
  }

  create() {
    this.cameras.main.setBackgroundColor('#1a1a2e');

    // 컴포넌트 인스턴스화
    this.dialog = new DialogBox(this);
    this.choice = new ChoiceBox(this);
    this.objective = new ObjectiveModal(this);
    this.gameOver = new GameOverOverlay(this);
    this.skip = new SkipButton(this, () => this.handleSkip());
    this.wipe = new WipeTransition(this);

    // 선택지 클릭 바인딩
    this.choice.onOptionClick((key) => this.player.selectChoice(key));

    // 키보드 바인딩
    this.input.keyboard?.on('keydown-SPACE', () => this.handleAdvance());
    this.input.keyboard?.on('keydown-ENTER', () => this.handleAdvance());
    this.input.keyboard?.on('keydown-UP',    () => this.player.moveCursor(-1));
    this.input.keyboard?.on('keydown-DOWN',  () => this.player.moveCursor(1));

    // 빈 공간 클릭 = advance (ChoiceBox 옵션 클릭은 우선 처리됨)
    this.input.on('pointerdown', () => this.handleAdvance());

    // 플레이어 상태 구독 (렌더는 wipe 완료 후 첫 render 부터)
    this.unsubscribe = this.player.subscribe(() => {
      if (this.wipeDone) this.render();
    });

    // 진입 wipe — 걷힘이 끝나야 UI 첫 렌더 (대화상자 즉시 노출 방지)
    this.wipe.revealFromLeft(STORY_CONSTANTS.WIPE_MS, () => {
      this.wipeDone = true;
      this.render();
    });
  }

  /** wipe 가 끝나기 전엔 UI 렌더 금지 (커튼 뒤에서 대화가 보이는 문제 방지) */
  private wipeDone = false;

  update(_time: number, deltaMs: number) {
    if (this.completed) return;
    const state = this.player.getState();
    if (state.phase === 'typing') {
      this.player.tick(deltaMs, STORY_CONSTANTS.TYPEWRITER_MS_PER_CHAR);
    }
  }

  shutdown() {
    this.unsubscribe?.();
    this.dialog?.destroy();
    this.choice?.destroy();
    this.objective?.destroy();
    this.gameOver?.destroy();
    this.skip?.destroy();
    this.wipe?.destroy();
    this.input.keyboard?.off('keydown-SPACE');
    this.input.keyboard?.off('keydown-ENTER');
    this.input.keyboard?.off('keydown-UP');
    this.input.keyboard?.off('keydown-DOWN');
    this.input.off('pointerdown');
  }

  // ========== Input handlers ==========

  private handleAdvance() {
    const state = this.player.getState();
    if (state.phase === 'typing' || state.phase === 'waiting') {
      this.player.advance();
    } else if (state.phase === 'choosing') {
      this.player.confirmChoice();
    } else if (state.phase === 'objective') {
      this.player.advance();
    }
    // game_over: 오직 다시하기 버튼으로만 진행 (빈 공간 클릭 무시)
  }

  private handleSkip() {
    this.player.skipAll();
  }

  // ========== Pure state → UI ==========

  private render() {
    if (this.completed) return;
    const state = this.player.getState();
    const view: StoryViewSnapshot = {
      visibleText: this.player.getVisibleLineText(),
      currentLine: this.player.getCurrentLine(),
      choiceOptions: this.player.getChoiceOptions(),
      objective: this.player.getObjective(),
      gameOver: this.player.getGameOver(),
    };
    const actions = deriveUIActions(state, this.prevState, view);
    for (const action of actions) {
      this.applyAction(action);
    }
    this.prevState = { ...state };
  }

  private applyAction(action: UIAction) {
    switch (action.type) {
      case 'dialog.show':
        this.dialog.show();
        break;
      case 'dialog.hide':
        this.dialog.hide();
        break;
      case 'dialog.beginLineInSlot':
        this.dialog.beginLineInSlot(action.slot, action.line);
        break;
      case 'dialog.setTextInSlot':
        this.dialog.setTextInSlot(action.slot, action.text);
        break;
      case 'dialog.showIndicator':
        this.dialog.showContinueIndicator();
        break;
      case 'dialog.hideIndicator':
        this.dialog.hideContinueIndicator();
        break;
      case 'choice.show':
        this.choice.show(action.options);
        break;
      case 'choice.setCursor':
        this.choice.setCursor(action.index);
        break;
      case 'choice.hide':
        this.choice.hide();
        break;
      case 'objective.show':
        this.objective.show(action.title, action.body, () => this.player.advance());
        break;
      case 'objective.hide':
        this.objective.hide();
        break;
      case 'gameOver.show':
        // "다시하기" → 메인 메뉴로 복귀 (wipe 전환 포함)
        this.gameOver.show(action.title, action.body, action.retryLabel, () => {
          if (this.completed) return;
          this.completed = true;
          this.routeToNext('MenuScene');
        });
        break;
      case 'gameOver.hide':
        this.gameOver.hide();
        break;
      case 'route':
        if (!this.completed) {
          this.completed = true;
          this.routeToNext(action.target);
        }
        break;
    }
  }

  // ========== Scene routing with wipe transition ==========

  private routeToNext(target: 'HeroSelectScene' | 'MenuScene') {
    this.wipe.coverFromRight(STORY_CONSTANTS.WIPE_MS, () => {
      if (target === 'HeroSelectScene') {
        this.scene.start('HeroSelectScene', { targetScene: 'GamePhaserScene' });
      } else {
        this.scene.start('MenuScene');
      }
    });
  }
}
