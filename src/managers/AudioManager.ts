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

const STORAGE_KEY_VOLUME = 'chowol_defense_volume';
const STORAGE_KEY_MUTED = 'chowol_defense_muted';

class AudioManager {
  private scene: Phaser.Scene | null = null;
  private sounds: Map<SoundKey, Phaser.Sound.BaseSound> = new Map();
  private bgm: Phaser.Sound.BaseSound | null = null;
  private isMuted: boolean = false;
  private masterVolume: number = 0.7;
  private isInitialized: boolean = false;

  private static instance: AudioManager;

  private constructor() {
    // Load settings from localStorage
    this.loadSettings();
  }

  static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  private loadSettings(): void {
    try {
      const savedVolume = localStorage.getItem(STORAGE_KEY_VOLUME);
      const savedMuted = localStorage.getItem(STORAGE_KEY_MUTED);

      if (savedVolume !== null) {
        this.masterVolume = parseFloat(savedVolume);
      }
      if (savedMuted !== null) {
        this.isMuted = savedMuted === 'true';
      }
    } catch (error) {
      console.warn('[AudioManager] Failed to load settings from localStorage:', error);
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY_VOLUME, this.masterVolume.toString());
      localStorage.setItem(STORAGE_KEY_MUTED, this.isMuted.toString());
    } catch (error) {
      console.warn('[AudioManager] Failed to save settings to localStorage:', error);
    }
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

    // Initialize BGM if loaded
    if (scene.cache.audio.exists('bgm')) {
      this.bgm = scene.sound.add('bgm', {
        loop: true,
        volume: this.masterVolume,
      });
    }

    // Apply saved settings
    if (this.scene) {
      this.scene.sound.volume = this.masterVolume;
      this.scene.sound.mute = this.isMuted;
    }

    this.isInitialized = true;
    console.log('[AudioManager] Initialized - BGM ready');
  }

  playBGM(): void {
    if (!this.isInitialized || !this.bgm || this.isMuted) return;

    if (!this.bgm.isPlaying) {
      this.bgm.play();
      console.log('[AudioManager] BGM started');
    }
  }

  pauseBGM(): void {
    if (this.bgm && this.bgm.isPlaying) {
      (this.bgm as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).pause();
      console.log('[AudioManager] BGM paused');
    }
  }

  resumeBGM(): void {
    if (this.bgm && !this.isMuted) {
      (this.bgm as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).resume();
      console.log('[AudioManager] BGM resumed');
    }
  }

  stopBGM(): void {
    if (this.bgm && this.bgm.isPlaying) {
      this.bgm.stop();
      console.log('[AudioManager] BGM stopped');
    }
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
    this.stopBGM();
  }

  setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));

    if (this.scene) {
      this.scene.sound.volume = this.masterVolume;
    }

    if (this.bgm) {
      (this.bgm as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).setVolume(this.masterVolume);
    }

    this.saveSettings();
    console.log(`[AudioManager] Volume set to ${Math.round(this.masterVolume * 100)}%`);
  }

  getVolume(): number {
    return this.masterVolume;
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.scene) {
      this.scene.sound.mute = muted;
    }

    if (muted && this.bgm && this.bgm.isPlaying) {
      this.pauseBGM();
    } else if (!muted && this.bgm && !this.bgm.isPlaying) {
      this.resumeBGM();
    }

    this.saveSettings();
    console.log(`[AudioManager] Muted: ${muted}`);
  }

  toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  setMasterVolume(volume: number): void {
    this.setVolume(volume);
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
    this.bgm = null;
    this.scene = null;
    this.isInitialized = false;
  }
}

export const audioManager = AudioManager.getInstance();
export default AudioManager;
