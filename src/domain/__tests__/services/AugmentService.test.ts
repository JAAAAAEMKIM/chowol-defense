import { describe, it, expect, beforeEach } from 'vitest';
import { AugmentService } from '../../services/AugmentService';
import { SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS, getAugmentsByTier } from '../../data/AugmentData';

describe('AugmentService', () => {
  let svc: AugmentService;

  beforeEach(() => {
    svc = new AugmentService();
  });

  // ─── selectTier ──────────────────────────────────────────────────────────────

  describe('selectTier', () => {
    // Level 5: silver=0.80, gold=0.20, platinum=0.00

    it('level=5, rng=0.0 → silver (0.0 < 0.80)', () => {
      expect(svc.selectTier(5, () => 0.0)).toBe('silver');
    });

    it('level=5, rng=0.79 → silver', () => {
      expect(svc.selectTier(5, () => 0.79)).toBe('silver');
    });

    it('level=5, rng=0.80 → gold (0.80 >= silver threshold)', () => {
      expect(svc.selectTier(5, () => 0.80)).toBe('gold');
    });

    it('level=5, rng=0.99 → gold', () => {
      expect(svc.selectTier(5, () => 0.99)).toBe('gold');
    });

    // Level 25: silver=0.00, gold=0.00, platinum=1.00

    it('level=25, rng=0.0 → platinum (100% platinum)', () => {
      expect(svc.selectTier(25, () => 0.0)).toBe('platinum');
    });

    it('level=25, rng=0.99 → platinum', () => {
      expect(svc.selectTier(25, () => 0.99)).toBe('platinum');
    });

    // Level 20: silver=0.00, gold=0.30, platinum=0.70

    it('level=20, rng=0.0 → gold (0% silver, 30% gold)', () => {
      expect(svc.selectTier(20, () => 0.0)).toBe('gold');
    });

    it('level=20, rng=0.29 → gold', () => {
      expect(svc.selectTier(20, () => 0.29)).toBe('gold');
    });

    it('level=20, rng=0.30 → platinum', () => {
      expect(svc.selectTier(20, () => 0.30)).toBe('platinum');
    });

    // Level 10: silver=0.40, gold=0.50, platinum=0.10

    it('level=10, rng=0.0 → silver', () => {
      expect(svc.selectTier(10, () => 0.0)).toBe('silver');
    });

    it('level=10, rng=0.39 → silver', () => {
      expect(svc.selectTier(10, () => 0.39)).toBe('silver');
    });

    it('level=10, rng=0.40 → gold', () => {
      expect(svc.selectTier(10, () => 0.40)).toBe('gold');
    });

    it('level=10, rng=0.89 → gold', () => {
      expect(svc.selectTier(10, () => 0.89)).toBe('gold');
    });

    it('level=10, rng=0.90 → platinum', () => {
      expect(svc.selectTier(10, () => 0.90)).toBe('platinum');
    });
  });

  // ─── getChoices ───────────────────────────────────────────────────────────────

  describe('getChoices', () => {
    it('returns 3 augments for level=5, no ownedIds', () => {
      // Use deterministic rng: first call determines tier (0.0 → silver), subsequent for shuffle
      let callCount = 0;
      const rng = () => {
        callCount++;
        return 0.0;
      };
      const choices = svc.getChoices(5, [], rng);
      expect(choices).toHaveLength(3);
    });

    it('returns augments of the selected tier', () => {
      // rng=0.0 at level=5 → silver tier
      const choices = svc.getChoices(5, [], () => 0.0);
      choices.forEach(a => expect(a.tier).toBe('silver'));
    });

    it('excludes already-owned augment IDs', () => {
      // Own all silver augments except 3
      const allSilverIds = SILVER_AUGMENTS.map(a => a.id);
      const keep = allSilverIds.slice(0, 3);
      const ownedIds = allSilverIds.filter(id => !keep.includes(id));

      // rng=0.0 at level=5 → silver tier
      const choices = svc.getChoices(5, ownedIds, () => 0.0);
      choices.forEach(a => {
        expect(ownedIds).not.toContain(a.id);
      });
    });

    it('returns fewer than 3 when pool is very small', () => {
      // Own all silver augments except 1
      const allSilverIds = SILVER_AUGMENTS.map(a => a.id);
      const ownedIds = allSilverIds.slice(1); // keep only first one

      // rng=0.0 at level=5 → silver tier
      const choices = svc.getChoices(5, ownedIds, () => 0.0);
      expect(choices.length).toBeLessThanOrEqual(3);
      expect(choices.length).toBeGreaterThanOrEqual(1);
    });

    it('returns 0 augments when all of the tier are owned', () => {
      const allSilverIds = SILVER_AUGMENTS.map(a => a.id);
      // rng=0.0 at level=5 → silver tier
      const choices = svc.getChoices(5, allSilverIds, () => 0.0);
      expect(choices).toHaveLength(0);
    });
  });

  // ─── slot management ─────────────────────────────────────────────────────────

  describe('canAddAugment', () => {
    it('returns true with 0 augments', () => {
      expect(svc.canAddAugment()).toBe(true);
    });

    it('returns true with 4 augments', () => {
      for (let i = 0; i < 4; i++) {
        svc.addAugment(SILVER_AUGMENTS[i]);
      }
      expect(svc.canAddAugment()).toBe(true);
    });

    it('returns false with 5 augments (max slots)', () => {
      for (let i = 0; i < 5; i++) {
        svc.addAugment(SILVER_AUGMENTS[i]);
      }
      expect(svc.canAddAugment()).toBe(false);
    });
  });

  describe('addAugment', () => {
    it('adds augment and returns slot index', () => {
      const idx = svc.addAugment(SILVER_AUGMENTS[0]);
      expect(idx).toBe(0);
      const idx2 = svc.addAugment(SILVER_AUGMENTS[1]);
      expect(idx2).toBe(1);
    });

    it('returns -1 when slots are full', () => {
      for (let i = 0; i < 5; i++) {
        svc.addAugment(SILVER_AUGMENTS[i]);
      }
      const idx = svc.addAugment(SILVER_AUGMENTS[5]);
      expect(idx).toBe(-1);
    });
  });

  describe('getAugments', () => {
    it('returns current augment list', () => {
      svc.addAugment(SILVER_AUGMENTS[0]);
      svc.addAugment(GOLD_AUGMENTS[0]);
      const augments = svc.getAugments();
      expect(augments).toHaveLength(2);
      expect(augments[0].id).toBe(SILVER_AUGMENTS[0].id);
      expect(augments[1].id).toBe(GOLD_AUGMENTS[0].id);
    });
  });

  describe('getAugmentTiers', () => {
    it('returns array of tiers for score calculation', () => {
      svc.addAugment(SILVER_AUGMENTS[0]);
      svc.addAugment(GOLD_AUGMENTS[0]);
      svc.addAugment(PLATINUM_AUGMENTS[0]);
      expect(svc.getAugmentTiers()).toEqual(['silver', 'gold', 'platinum']);
    });

    it('returns empty array with no augments', () => {
      expect(svc.getAugmentTiers()).toEqual([]);
    });
  });

  // ─── isMilestoneLevel ─────────────────────────────────────────────────────────

  describe('isMilestoneLevel', () => {
    it('level=5 → true', () => {
      expect(svc.isMilestoneLevel(5)).toBe(true);
    });

    it('level=10 → true', () => {
      expect(svc.isMilestoneLevel(10)).toBe(true);
    });

    it('level=15 → true', () => {
      expect(svc.isMilestoneLevel(15)).toBe(true);
    });

    it('level=20 → true', () => {
      expect(svc.isMilestoneLevel(20)).toBe(true);
    });

    it('level=25 → true', () => {
      expect(svc.isMilestoneLevel(25)).toBe(true);
    });

    it('level=7 → false', () => {
      expect(svc.isMilestoneLevel(7)).toBe(false);
    });

    it('level=0 → false', () => {
      expect(svc.isMilestoneLevel(0)).toBe(false);
    });
  });

  // ─── §7.3 증강 선택 중복 제외 ─────────────────────────────────────────────────

  describe('§7.3 getChoices 중복 제외', () => {
    it('silver 전부 소유 시 선택지 0개 반환', () => {
      const allSilver = getAugmentsByTier('silver').map(a => a.id);
      // level=5, rng=0.0 → silver 티어 선택
      const choices = svc.getChoices(5, allSilver, () => 0);
      expect(choices.length).toBe(0);
    });

    it('일부만 소유 시 해당 항목이 선택지에 포함되지 않음', () => {
      const allSilver = getAugmentsByTier('silver').map(a => a.id);
      const owned = allSilver.slice(0, 3);
      const choices = svc.getChoices(5, owned, () => 0);
      for (const c of choices) {
        expect(owned).not.toContain(c.id);
      }
    });

    it('최대 3개 반환', () => {
      const choices = svc.getChoices(5, [], () => 0.1);
      expect(choices.length).toBeLessThanOrEqual(3);
    });
  });
});
