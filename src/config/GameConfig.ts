// Phaser Game Configuration

import Phaser from 'phaser';
import { GAME_CONFIG } from './Constants';

import BootScene from '../scenes/BootScene';
import MenuScene from '../scenes/MenuScene';
import { StoryScene } from '../presentation/story/StoryScene';
import HeroSelectScene from '../scenes/HeroSelectScene';
import GameOverScene from '../scenes/GameOverScene';
import { GameWorld } from '../presentation/GameWorld';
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
  // task-009 UI 복원: UIScene 제거. HUD/모달은 GameWorld 단독 소유 (27a3e84 원 의도 복귀).
  scene: [BootScene, MenuScene, StoryScene, HeroSelectScene, GameWorld, GameOverScene, PracticeWorld],
  render: {
    pixelArt: false,
    antialias: true,
  },
  input: {
    activePointers: 3, // Support multi-touch
  },
};

export default phaserConfig;
