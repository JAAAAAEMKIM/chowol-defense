import Phaser from 'phaser';
import { StoryPlayer } from '../../domain/story/StoryPlayer';
import { INTRO_SCRIPT } from '../../domain/story/StoryScript';
import type { StoryScript } from '../../domain/story/StoryNode';
import { STORY_CONSTANTS } from '../../config/StoryConstants';
import { DialogBox } from './DialogBox';
import { ChoiceBox } from './ChoiceBox';
import { ObjectiveModal } from './ObjectiveModal';
import { SkipButton } from './SkipButton';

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
  private skip!: SkipButton;
  private unsubscribe?: () => void;
  private lastPhase: string = '';
  private lastNodeId: string = '';
  private lastLineIndex: number = -1;
  private completed = false;

  constructor() {
    super({ key: 'StoryScene' });
  }

  init(data: StoryInitData = {}) {
    const script = SCRIPTS[data.scriptId ?? 'intro'] ?? INTRO_SCRIPT;
    this.player = new StoryPlayer(script);
    this.completed = false;
    this.lastPhase = '';
    this.lastNodeId = '';
    this.lastLineIndex = -1;
  }

  create() {
    // 배경: 단색
    this.cameras.main.setBackgroundColor('#1a1a2e');

    // 컴포넌트 인스턴스화
    this.dialog = new DialogBox(this);
    this.choice = new ChoiceBox(this);
    this.objective = new ObjectiveModal(this);
    this.skip = new SkipButton(this, () => this.handleSkip());

    // 선택지 클릭 바인딩
    this.choice.onOptionClick((key) => this.player.selectChoice(key));

    // 키보드 바인딩
    this.input.keyboard?.on('keydown-SPACE', () => this.handleAdvance());
    this.input.keyboard?.on('keydown-ENTER', () => this.handleAdvance());
    this.input.keyboard?.on('keydown-UP',    () => this.player.moveCursor(-1));
    this.input.keyboard?.on('keydown-DOWN',  () => this.player.moveCursor(1));
    // ESC 는 SkipButton 내부에서 처리

    // 빈 공간 클릭 = advance (ChoiceBox 옵션 클릭은 따로 처리되어 우선)
    this.input.on('pointerdown', () => this.handleAdvance());

    // 플레이어 상태 구독
    this.unsubscribe = this.player.subscribe(() => this.onStateChange());

    // 초기 렌더
    this.onStateChange();
  }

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
    this.skip?.destroy();
    this.input.keyboard?.off('keydown-SPACE');
    this.input.keyboard?.off('keydown-ENTER');
    this.input.keyboard?.off('keydown-UP');
    this.input.keyboard?.off('keydown-DOWN');
    this.input.off('pointerdown');
  }

  // ========== Input handlers ==========

  private handleAdvance() {
    const state = this.player.getState();
    if (state.phase === 'typing') {
      this.player.advance(); // skip typing
    } else if (state.phase === 'waiting') {
      this.player.advance();
    } else if (state.phase === 'choosing') {
      this.player.confirmChoice();
    } else if (state.phase === 'objective') {
      // Enter/Space 로도 넘어가게
      this.player.advance();
    }
  }

  private handleSkip() {
    this.player.skipAll();
  }

  // ========== State change handler ==========

  private onStateChange() {
    if (this.completed) return;
    const state = this.player.getState();

    switch (state.phase) {
      case 'typing':
      case 'waiting':
        if (state.nodeId !== this.lastNodeId || state.lineIndex !== this.lastLineIndex) {
          const line = this.player.getCurrentLine();
          if (line) {
            this.dialog.beginLine(line);
          }
          this.lastNodeId = state.nodeId;
          this.lastLineIndex = state.lineIndex;
        }
        this.dialog.renderVisibleText(this.player.getVisibleLineText());
        if (state.phase === 'waiting') {
          this.dialog.showContinueIndicator();
        } else {
          this.dialog.hideContinueIndicator();
        }
        this.choice.hide();
        this.objective.hide();
        break;

      case 'choosing': {
        const opts = this.player.getChoiceOptions();
        if (opts) {
          if (this.lastPhase !== 'choosing') {
            this.choice.show(opts);
          }
          this.choice.setCursor(state.cursor ?? 0);
        }
        break;
      }

      case 'objective': {
        const obj = this.player.getObjective();
        if (obj && this.lastPhase !== 'objective') {
          this.objective.show(obj.title, obj.body, () => this.player.advance());
        }
        // DialogBox 이전 라인 잔존 방지 — 텍스트 비우기
        this.dialog.renderVisibleText('');
        this.dialog.hideContinueIndicator();
        this.choice.hide();
        break;
      }

      case 'done': {
        if (!this.completed) {
          this.completed = true;
          this.routeToNext(state.doneTarget ?? 'HeroSelectScene');
        }
        break;
      }
    }

    this.lastPhase = state.phase;
  }

  // ========== Scene routing ==========

  private routeToNext(target: 'HeroSelectScene' | 'MenuScene') {
    this.cameras.main.fadeOut(STORY_CONSTANTS.FADE_MS, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (target === 'HeroSelectScene') {
        this.scene.start('HeroSelectScene', { targetScene: 'GamePhaserScene' });
      } else {
        this.scene.start('MenuScene');
      }
    });
  }
}
