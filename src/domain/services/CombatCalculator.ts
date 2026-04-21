export interface CombatInput {
  atk: number;
  critChance: number;
  critDamage: number;
  targetHpPercent?: number;       // default 1.0
  momentumStacks?: number;        // default 0
  momentumStackPercent?: number;  // default 0.03
  hasExecutioner?: boolean;       // default false
  executeThreshold?: number;      // default 0.3
  executeDamageBonus?: number;    // default 1.0
}

export interface CombatOutput {
  damage: number;
  isCrit: boolean;
  isExecute: boolean;
}

export class CombatCalculator {
  calculate(input: CombatInput, rng: () => number = Math.random): CombatOutput {
    const {
      atk,
      critChance,
      critDamage,
      targetHpPercent = 1.0,
      momentumStacks = 0,
      momentumStackPercent = 0.03,
      hasExecutioner = false,
      executeThreshold = 0.3,
      executeDamageBonus = 1.0,
    } = input;

    const roll = rng();
    const isCrit = roll < critChance;

    let damage = isCrit ? atk * critDamage : atk;

    // Momentum multiplier
    if (momentumStacks > 0) {
      damage = damage * (1 + momentumStacks * momentumStackPercent);
    }

    // Executioner bonus
    const isExecute = hasExecutioner && targetHpPercent < executeThreshold;
    if (isExecute) {
      damage = damage * (1 + executeDamageBonus);
    }

    return {
      damage: Math.floor(damage),
      isCrit,
      isExecute,
    };
  }
}
