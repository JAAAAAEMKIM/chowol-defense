import { AUGMENT_CONFIG } from '../constants/BalanceConstants';
import { MILESTONE_LEVELS } from '../interfaces/types';
import type { Augment, AugmentTier } from '../interfaces/types';
import { getAugmentsByTier } from '../../data/AugmentData';

export class AugmentService {
  private augments: Augment[] = [];

  selectTier(milestoneLevel: number, rng: () => number = Math.random): AugmentTier {
    const probs = AUGMENT_CONFIG.probabilities[milestoneLevel];
    if (!probs) throw new Error(`No augment probability for milestone level ${milestoneLevel}`);

    const roll = rng();
    if (roll < probs.silver) return 'silver';
    if (roll < probs.silver + probs.gold) return 'gold';
    return 'platinum';
  }

  getChoices(milestoneLevel: number, ownedIds: string[] = [], rng: () => number = Math.random): Augment[] {
    const tier = this.selectTier(milestoneLevel, rng);
    const pool = getAugmentsByTier(tier).filter(a => !ownedIds.includes(a.id));
    // Shuffle using Fisher-Yates with rng
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, Math.min(3, shuffled.length)) as unknown as Augment[];
  }

  canAddAugment(): boolean {
    return this.augments.length < AUGMENT_CONFIG.maxSlots;
  }

  addAugment(augment: Augment): number {
    if (!this.canAddAugment()) return -1;
    this.augments.push(augment);
    return this.augments.length - 1;
  }

  getAugments(): readonly Augment[] {
    return this.augments;
  }

  getAugmentTiers(): AugmentTier[] {
    return this.augments.map(a => a.tier);
  }

  isMilestoneLevel(level: number): boolean {
    return (MILESTONE_LEVELS as readonly number[]).includes(level);
  }

  removeAugment(id: string): boolean {
    const idx = this.augments.findIndex(a => a.id === id);
    if (idx === -1) return false;
    this.augments.splice(idx, 1);
    return true;
  }

  reset(): void {
    this.augments = [];
  }
}
