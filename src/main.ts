// Main Entry Point - 지켜라! 초월 (Defend the Transcendence)

import Phaser from 'phaser';
import phaserConfig from './config/GameConfig';

// Create game instance
const game = new Phaser.Game(phaserConfig);

// Export for debugging in console
if (import.meta.env.DEV) {
  (window as unknown as { game: Phaser.Game }).game = game;
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  game.destroy(true);
});

export default game;
