import { describe, it, expect, beforeEach, vi } from 'vitest';
import GameStateManager from '../GameStateManager';

// Mock Hero entity for testing skill cooldowns
const createMockHero = () => {
  const cooldowns: Record<'Q' | 'W' | 'E' | 'R', number> = { Q: 0, W: 0, E: 0, R: 0 };
  return {
    getSkillCooldown: vi.fn((key: 'Q' | 'W' | 'E' | 'R') => cooldowns[key]),
    setSkillCooldown: vi.fn((key: 'Q' | 'W' | 'E' | 'R', value: number) => {
      cooldowns[key] = Math.max(0, value);
    }),
    getStats: vi.fn(() => ({
      hp: 500,
      maxHp: 500,
      atk: 40,
      atkSpeed: 0.8,
      critChance: 0.1,
      critDamage: 1.5,
      def: 10,
      range: 200,
    })),
    updateStat: vi.fn(),
    getLane: vi.fn(() => 'mid' as const),
    setLane: vi.fn(),
  };
};

describe('GameStateManager - Skill Cooldown Functions', () => {
  let gameStateManager: GameStateManager;
  let mockHero: ReturnType<typeof createMockHero>;

  beforeEach(() => {
    // Get singleton instance and reset it before each test
    gameStateManager = GameStateManager.getInstance();
    gameStateManager.reset();
    // Create and register mock hero
    mockHero = createMockHero();
    gameStateManager.registerHero(mockHero as unknown as import('../../entities/Hero').Hero);
  });

  describe('Initial State', () => {
    it('should have all individual skill cooldowns at 0 when hero is registered', () => {
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });

    it('should return 0 when no hero is registered', () => {
      gameStateManager.reset(); // This clears the hero registration
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
    });
  });

  describe('getSkillCooldown(key)', () => {
    it('should return 0 for Q skill initially', () => {
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
    });

    it('should return 0 for W skill initially', () => {
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
    });

    it('should return 0 for E skill initially', () => {
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
    });

    it('should return 0 for R skill initially', () => {
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });

    it('should return correct cooldown value after setting', () => {
      gameStateManager.setSkillCooldown('Q', 5000);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(5000);
    });

    it('should return independent cooldown values for different skills', () => {
      gameStateManager.setSkillCooldown('Q', 1000);
      gameStateManager.setSkillCooldown('W', 2000);
      gameStateManager.setSkillCooldown('E', 3000);
      gameStateManager.setSkillCooldown('R', 4000);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(1000);
      expect(gameStateManager.getSkillCooldown('W')).toBe(2000);
      expect(gameStateManager.getSkillCooldown('E')).toBe(3000);
      expect(gameStateManager.getSkillCooldown('R')).toBe(4000);
    });
  });

  describe('setSkillCooldown(key, cooldown)', () => {
    it('should set Q skill cooldown to positive value', () => {
      gameStateManager.setSkillCooldown('Q', 3000);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(3000);
    });

    it('should set W skill cooldown to positive value', () => {
      gameStateManager.setSkillCooldown('W', 5000);
      expect(gameStateManager.getSkillCooldown('W')).toBe(5000);
    });

    it('should set E skill cooldown to positive value', () => {
      gameStateManager.setSkillCooldown('E', 7000);
      expect(gameStateManager.getSkillCooldown('E')).toBe(7000);
    });

    it('should set R skill cooldown to positive value', () => {
      gameStateManager.setSkillCooldown('R', 10000);
      expect(gameStateManager.getSkillCooldown('R')).toBe(10000);
    });

    it('should update existing cooldown value', () => {
      gameStateManager.setSkillCooldown('Q', 3000);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(3000);

      gameStateManager.setSkillCooldown('Q', 1500);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(1500);
    });

    it('should clamp negative cooldown values to 0', () => {
      gameStateManager.setSkillCooldown('Q', -1000);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
    });

    it('should handle zero cooldown value', () => {
      gameStateManager.setSkillCooldown('Q', 5000);
      gameStateManager.setSkillCooldown('Q', 0);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
    });

    it('should handle decimal cooldown values', () => {
      gameStateManager.setSkillCooldown('Q', 3500.75);
      expect(gameStateManager.getSkillCooldown('Q')).toBe(3500.75);
    });

    it('should not affect other skills when setting one skill', () => {
      gameStateManager.setSkillCooldown('Q', 1000);
      gameStateManager.setSkillCooldown('W', 2000);

      gameStateManager.setSkillCooldown('Q', 5000);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(5000);
      expect(gameStateManager.getSkillCooldown('W')).toBe(2000);
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });
  });

  describe('getSelectedHeroType()', () => {
    it('should return default hero type "knight"', () => {
      expect(gameStateManager.getSelectedHeroType()).toBe('knight');
    });

    it('should return the correct hero type from state', () => {
      const state = gameStateManager.getState();
      expect(state.selectedHeroType).toBe('knight');
      expect(gameStateManager.getSelectedHeroType()).toBe(state.selectedHeroType);
    });
  });

  describe('Cooldown Reset Behavior', () => {
    it('should reset cooldowns when hero is re-registered after reset', () => {
      gameStateManager.setSkillCooldown('Q', 5000);
      gameStateManager.setSkillCooldown('W', 3000);
      gameStateManager.setSkillCooldown('E', 7000);
      gameStateManager.setSkillCooldown('R', 10000);

      gameStateManager.reset();
      // Re-register a fresh mock hero
      mockHero = createMockHero();
      gameStateManager.registerHero(mockHero as unknown as import('../../entities/Hero').Hero);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very large cooldown values', () => {
      const largeCooldown = 999999999;
      gameStateManager.setSkillCooldown('R', largeCooldown);
      expect(gameStateManager.getSkillCooldown('R')).toBe(largeCooldown);
    });

    it('should handle rapid consecutive updates', () => {
      gameStateManager.setSkillCooldown('Q', 5000);
      gameStateManager.setSkillCooldown('Q', 4000);
      gameStateManager.setSkillCooldown('Q', 3000);
      gameStateManager.setSkillCooldown('Q', 2000);
      gameStateManager.setSkillCooldown('Q', 1000);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(1000);
    });

    it('should maintain state consistency across multiple operations', () => {
      gameStateManager.setSkillCooldown('Q', 2000);
      gameStateManager.setSkillCooldown('W', 3000);

      const cooldownQ1 = gameStateManager.getSkillCooldown('Q');
      const cooldownW1 = gameStateManager.getSkillCooldown('W');

      gameStateManager.setSkillCooldown('E', 4000);

      const cooldownQ2 = gameStateManager.getSkillCooldown('Q');
      const cooldownW2 = gameStateManager.getSkillCooldown('W');

      expect(cooldownQ1).toBe(cooldownQ2);
      expect(cooldownW1).toBe(cooldownW2);
      expect(gameStateManager.getSkillCooldown('E')).toBe(4000);
    });
  });

  describe('Hero Entity Delegation', () => {
    it('should delegate getSkillCooldown to hero entity', () => {
      gameStateManager.getSkillCooldown('Q');
      expect(mockHero.getSkillCooldown).toHaveBeenCalledWith('Q');
    });

    it('should delegate setSkillCooldown to hero entity', () => {
      gameStateManager.setSkillCooldown('W', 3000);
      expect(mockHero.setSkillCooldown).toHaveBeenCalledWith('W', 3000);
    });

    it('should delegate getHero stats to hero entity', () => {
      const stats = gameStateManager.getHero();
      expect(mockHero.getStats).toHaveBeenCalled();
      expect(stats.atk).toBe(40);
      expect(stats.range).toBe(200);
    });
  });
});
