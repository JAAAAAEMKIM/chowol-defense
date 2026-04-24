// GameWorld - Game shell: continuous spawning, scoring, level-up/augment triggering.
//
// ADR-013 (task-006 Phase 6d) 원칙을 완성 (task-008 hotfix C1~C4):
//  - UIScene 이 HUD / 모달(pause/stats/levelup/augment) / skill buttons / lane controls / augment slots 의
//    **단일 소유자**. GameWorld 는 중복해서 그리지 않는다.
//  - GameWorld 는 game mode 고유 경로 (초기 augment 트리거, level-up 연출 텍스트, ESC pause,
//    visibility pause, game_over scene 전이) 만 담당한다.
//  - pause/resume 은 반드시 IWorld.pause() / resume() 경유. `isPausedState` 필드 직접 세팅 금지 (C4).
//  - 초기 increment 흐름:
//      create() 끝 → this.pause() (C3) → eventManager.emit('game:initial_augment', {level:1}) →
//      UIScene 이 showAugmentModal(1) → 선택 후 world.resume().
//  - level_up 은 UIScene 이 `level_up_choices_offered` 이벤트를 단독 처리.
//    GameWorld 는 연출용 "LEVEL N!" 텍스트만 추가.

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, LANE_DIVIDER_Y, LAYOUT } from '../config/Constants';
import { audioManager } from '../managers/AudioManager';
import { eventManager } from '../managers/EventManager';
import type { SkillKey } from '../domain/data/SkillData';
import type { Lane } from '../domain/interfaces/types';
import { BaseGameWorld } from './BaseGameWorld';

export class GameWorld extends BaseGameWorld {
  // Phase tracking for console log only (no UI)
  private lastPhase: number = 0;
  private lastCycle: number = 0;

  constructor() {
    super({ key: 'GamePhaserScene' }); // Keep scene key for routing
  }

  init(data: { heroType?: 'knight' | 'archer' }) {
    this.gameController = new GameController({ heroType: data.heroType || 'knight' });
    // task-008 hotfix C4: 런타임 경로(pause/resume)는 this.pause()/this.resume() 경유. 여기의
    //   `isPausedState = false` 는 scene restart 시 재사용되는 instance 의 라이프사이클 reset 이므로 유지한다.
    //   (새 게임 진입 시 이전 세션의 paused=true 상태가 남아있으면 tick 이 얼어붙음)
    this.isPausedState = false;
    this.totalKills = 0;
    this.lastPhase = 0;
    this.lastCycle = 0;
    this.isMovingLane = false;
  }

  create() {
    super.create();

    // Input (game-specific: ESC pause, touch lane movement)
    this.setupInput();

    // Visibility handler
    this.setupVisibilityHandler();

    // Audio
    audioManager.init(this);
    audioManager.playBGM();

    // task-006 Phase 6d (ADR-013): UIScene 을 여기서 launch — world 페이로드 안전 주입.
    this.scene.launch('UIScene', { world: this });

    // task-008 hotfix C3: 초기 증강 선택 완료 전까지 tick 정지.
    //   이 호출로 isPausedState=true → BaseGameWorld.update() 의 early return 으로 tick 차단.
    //   UIScene 이 game:initial_augment 를 구독하여 showAugmentModal(1) 을 열고,
    //   선택 완료 시 world.resume() 으로 재개한다.
    this.pause();

    // UIScene.create() 가 launch 직후 바로 실행되지 않을 수 있으므로 1 tick 지연 후 emit.
    // delayedCall(0) 은 다음 event loop 에 호출 — UIScene 의 setupEventListeners 가 등록된 이후 보장.
    this.time.delayedCall(0, () => {
      eventManager.emit('game:initial_augment', { level: 1 });
    });
  }

  // =============================================
  // INPUT (game-specific extensions)
  // =============================================

  protected setupInput(): void {
    super.setupInput();

    // ESC to toggle pause — UIScene 이 showPauseModal 을 이미 띄우므로,
    // 여기서는 world.pause() / resume() 만 호출한다 (UIScene 은 자체 pauseButton 에서 모달을 띄운다).
    // 단, ESC 는 pause 모달 띄우기가 아닌 단순 토글로 한정 — 모달 자체는 pauseButton 경유가 UX 일관.
    //   (C1 정리 이후: ESC 는 pause 모달을 띄우지 않고 상태만 토글 — 차후 UIScene hook 화할 여지.)
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.isPausedState) this.resume();
      else this.pause();
    });

    // Touch/click lane movement (bottom UI bar 영역 제외)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPausedState || this.isGameOver()) return;
      if (pointer.y > LAYOUT.BOTTOM_UI_START_Y - 10) return;

      const y = pointer.y;
      if (y < LANE_DIVIDER_Y[0]) {
        this.moveToLane('top');
      } else if (y < LANE_DIVIDER_Y[1]) {
        this.moveToLane('mid');
      } else if (y < LAYOUT.BOTTOM_UI_START_Y - 10) {
        this.moveToLane('bottom');
      }
    });
  }

  // R skill level gate (game only)
  protected tryUseSkill(key: SkillKey): void {
    if (key === 'R' && this.gameController.getLevel() < 6) return;
    super.tryUseSkill(key);
  }

  private moveToLane(lane: Lane): void {
    if (this.isMovingLane) return;
    const currentLane = this.gameController.getHeroLane();
    if (lane === currentLane) return;

    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    const currentIdx = lanes.indexOf(currentLane);
    const targetIdx = lanes.indexOf(lane);

    if (targetIdx < currentIdx) {
      for (let i = 0; i < currentIdx - targetIdx; i++) {
        this.gameController.moveHeroUp();
      }
    } else {
      for (let i = 0; i < targetIdx - currentIdx; i++) {
        this.gameController.moveHeroDown();
      }
    }
    this.animateHeroMove();
  }

  private setupVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.isPausedState) {
        this.pause();
      }
    });
  }

  // =============================================
  // GAME-SPECIFIC EVENT HANDLING
  // =============================================

  protected onGameEvent(event: GameEvent): void {
    switch (event.type) {
      case 'level_up':
        // 연출 텍스트만 추가. 스탯 업그레이드 모달은 UIScene 이
        // `level_up_choices_offered` 이벤트로 처리한다 (ADR-015).
        this.showLevelUpAnnouncement(event.newLevel);
        break;
      case 'game_over':
        // GameOverScene 은 scene.start payload 로 session 스냅샷을 받는다 (ADR-013).
        this.scene.start('GameOverScene', {
          sessionStats: this.getSessionSnapshot(),
          augments: this.getAugmentSnapshot().slice(),
        });
        break;
    }
  }

  // =============================================
  // HUD (UIScene 단독 소유 — Base 의 abstract 계약만 충족)
  // =============================================

  protected createHUD(): void {
    // task-008 hotfix C1: HUD 는 UIScene 이 단독으로 그린다.
    // GameWorld 는 createHUD 를 no-op 으로 제공하여 BaseGameWorld 의 abstract 계약만 충족한다.
  }

  protected updateHUD(): void {
    // task-008 hotfix C1: HUD 는 UIScene 이 polling. GameWorld 는 phase/cycle 로깅만.
    const ctrl = this.gameController;
    const elapsed = ctrl.getElapsedMs();
    const cycle = Math.floor(elapsed / 120000) + 1;
    const phase = Math.floor((elapsed % 120000) / 20000) + 1;

    if (phase !== this.lastPhase || cycle !== this.lastCycle) {
      if (this.lastPhase !== 0) {
        console.log(`[Cycle ${cycle} Phase ${phase}]`);
      }
      this.lastPhase = phase;
      this.lastCycle = cycle;
    }
  }

  // =============================================
  // LEVEL UP 연출 (모달은 UIScene 담당)
  // =============================================

  private showLevelUpAnnouncement(newLevel: number): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2 - 100;
    const text = this.add.text(centerX, centerY, `LEVEL ${newLevel}!`, {
      font: 'bold 48px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 4,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(200);
    text.setAlpha(0);

    this.tweens.add({
      targets: text,
      alpha: 1,
      scale: { from: 0.5, to: 1.2 },
      duration: 300,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: text,
          alpha: 0,
          y: centerY - 50,
          duration: 800,
          delay: 500,
          ease: 'Power2',
          onComplete: () => text.destroy(),
        });
      },
    });
  }
}
