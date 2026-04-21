// Phaser Game Configuration

import Phaser from 'phaser';
import { GAME_CONFIG } from './Constants';

import BootScene from '../scenes/BootScene';
import MenuScene from '../scenes/MenuScene';
import HeroSelectScene from '../scenes/HeroSelectScene';
import GameScene from '../scenes/GameScene';
import UIScene from '../scenes/UIScene';
import GameOverScene from '../scenes/GameOverScene';
import PracticeScene from '../scenes/PracticeScene';
import { GamePhaserScene } from '../presentation/GamePhaserScene';
import { PracticeScene as PresentationPracticeScene } from '../presentation/PracticeScene';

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
  scene: [BootScene, MenuScene, HeroSelectScene, GameScene, UIScene, GameOverScene, PracticeScene, GamePhaserScene, PresentationPracticeScene],
  render: {
    pixelArt: false,
    antialias: true,
  },
  input: {
    activePointers: 3, // Support multi-touch
  },
};

export default phaserConfig;
