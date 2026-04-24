// Phaser Game Configuration

import Phaser from 'phaser';
import { GAME_CONFIG } from './Constants';

import BootScene from '../scenes/BootScene';
import MenuScene from '../scenes/MenuScene';
import { StoryScene } from '../presentation/story/StoryScene';
import HeroSelectScene from '../scenes/HeroSelectScene';
import GameOverScene from '../scenes/GameOverScene';
import { GameWorld } from '../presentation/GameWorld';
import UIScene from '../scenes/UIScene';
import { PracticeWorld } from '../presentation/PracticeWorld';

export const phaserConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#1a1a2e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_CONFIG.WIDTH,
    height: GAME_CONFIG.HEIGHT,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: import.meta.env.DEV,
    },
  },
  // task-006 Phase 6d (ADR-013): UIScene 은 자체 constructor 에서 `active: false, visible: false` 로 선언됨.
  // - auto-start 방지: HeroSelect 종료 후 GameWorld.create() 가 `scene.launch('UIScene', { world: this })` 로 명시 활성화.
  // - init data payload (world: IWorld) 를 받기 전에 create() 가 먼저 실행되어 crash 하는 race 를 차단.
  scene: [BootScene, MenuScene, StoryScene, HeroSelectScene, GameWorld, UIScene, GameOverScene, PracticeWorld],
  render: {
    pixelArt: false,
    antialias: true,
  },
  input: {
    activePointers: 3, // Support multi-touch
  },
};

export default phaserConfig;
