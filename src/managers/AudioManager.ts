// Audio Manager - Phaser.Sound wrapper (stub for Phase 1, implement SFX in Phase 9)

import Phaser from 'phaser';

export type SoundKey =
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'enemy_death'
  | 'level_up'
  | 'augment_select'
  | 'gate_hit'
  | 'game_over'
  | 'button_click';

interface SoundConfig {
  key: SoundKey;
  path: string;
  volume?: number;
}

// Sound configurations - paths will be filled when audio assets are added (Phase 9)
export const SOUND_CONFIGS: SoundConfig[] = [
  { key: 'attack', path: 'assets/audio/attack.mp3', volume: 0.5 },
  { key: 'skill1', path: 'assets/audio/skill1.mp3', volume: 0.7 },
  { key: 'skill2', path: 'assets/audio/skill2.mp3', volume: 0.7 },
  { key: 'skill3', path: 'assets/audio/skill3.mp3', volume: 0.8 },
  { key: 'enemy_death', path: 'assets/audio/enemy_death.mp3', volume: 0.4 },
  { key: 'level_up', path: 'assets/audio/level_up.mp3', volume: 0.8 },
  { key: 'augment_select', path: 'assets/audio/augment.mp3', volume: 0.6 },
  { key: 'gate_hit', path: 'assets/audio/gate_hit.mp3', volume: 0.6 },
  { key: 'game_over', path: 'assets/audio/game_over.mp3', volume: 0.8 },
  { key: 'button_click', path: 'assets/audio/click.mp3', volume: 0.3 },
];

class AudioManager {
  private scene: Phaser.Scene | null = null;
  private sounds: Map<SoundKey, Phaser.Sound.BaseSound> = new Map();
  private isMuted: boolean = false;
  private masterVolume: number = 1.0;
  private isInitialized: boolean = false;

  private static instance: AudioManager;

  private constructor() {}

  static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  // Call this from BootScene to preload audio assets
  preload(_scene: Phaser.Scene): void {
    // Stub: Audio files will be added in Phase 9
    // SOUND_CONFIGS.forEach((config) => {
    //   _scene.load.audio(config.key, config.path);
    // });
    console.log('[AudioManager] Preload stub - audio will be added in Phase 9');
  }

  // Call this after preload completes
  init(scene: Phaser.Scene): void {
    this.scene = scene;

    // Stub: Sound objects will be created in Phase 9
    // SOUND_CONFIGS.forEach((config) => {
    //   const sound = scene.sound.add(config.key, { volume: config.volume ?? 1.0 });
    //   this.sounds.set(config.key, sound);
    // });

    this.isInitialized = true;
    console.log('[AudioManager] Initialized (stub mode)');
  }

  play(key: SoundKey): void {
    if (!this.isInitialized || this.isMuted) return;

    const sound = this.sounds.get(key);
    if (sound) {
      sound.play();
    } else {
      // Stub mode: just log
      console.log(`[AudioManager] Would play: ${key}`);
    }
  }

  stop(key: SoundKey): void {
    const sound = this.sounds.get(key);
    if (sound && sound.isPlaying) {
      sound.stop();
    }
  }

  stopAll(): void {
    this.sounds.forEach((sound) => {
      if (sound.isPlaying) {
        sound.stop();
      }
    });
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.scene) {
      this.scene.sound.mute = muted;
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.scene) {
      this.scene.sound.volume = this.masterVolume;
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  isSoundMuted(): boolean {
    return this.isMuted;
  }

  // Clean up when changing scenes
  destroy(): void {
    this.stopAll();
    this.sounds.clear();
    this.scene = null;
    this.isInitialized = false;
  }
}

export const audioManager = AudioManager.getInstance();
export default AudioManager;
