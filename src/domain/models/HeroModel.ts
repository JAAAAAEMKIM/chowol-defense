import type { HeroType, Lane, SkillKey, HeroBaseStats, ActiveBuff, AttackType } from '../interfaces/types';
import { HERO_CONFIGS } from '../constants/BalanceConstants';

export class HeroModel {
  readonly heroType: HeroType;
  private stats: HeroBaseStats & { maxHp: number };
  private lane: Lane;
  private cooldowns: Record<SkillKey, number>;
  private buffs: ActiveBuff[];
  private readonly attackType: AttackType;
  private readonly aoeRadius: number;

  constructor(heroType: HeroType) {
    this.heroType = heroType;
    const config = HERO_CONFIGS[heroType];
    this.stats = { ...config.baseStats, maxHp: config.baseStats.hp };
    this.lane = 'mid';
    this.cooldowns = { Q: 0, W: 0, E: 0, R: 0 };
    this.buffs = [];
    this.attackType = config.attackType;
    this.aoeRadius = config.aoeRadius ?? 0;
  }

  getStats(): Readonly<HeroBaseStats & { maxHp: number }> {
    return { ...this.stats };
  }

  getLane(): Lane {
    return this.lane;
  }

  getAttackType(): AttackType {
    return this.attackType;
  }

  getAoeRadius(): number {
    return this.aoeRadius;
  }

  setLane(lane: Lane): void {
    this.lane = lane;
  }

  getAttackInterval(): number {
    return Math.floor(1000 / this.getEffectiveAtkSpeed());
  }

  getEffectiveAtkSpeed(): number {
    let base = this.stats.atkSpeed;
    let additive = 0;
    let multiplier = 1;
    for (const buff of this.buffs) {
      for (const effect of buff.effects) {
        if (effect.stat === 'atkSpeed') {
          if (effect.isMultiplier) {
            multiplier += effect.value;
          } else {
            additive += effect.value;
          }
        }
      }
    }
    return (base + additive) * multiplier;
  }

  getEffectiveAtk(): number {
    let base = this.stats.atk;
    let additive = 0;
    let multiplier = 1;
    for (const buff of this.buffs) {
      for (const effect of buff.effects) {
        if (effect.stat === 'atk') {
          if (effect.isMultiplier) {
            multiplier += effect.value;
          } else {
            additive += effect.value;
          }
        }
      }
    }
    return Math.floor((base + additive) * multiplier);
  }

  private static readonly VALID_STATS: ReadonlySet<string> = new Set<string>([
    'hp', 'atk', 'atkSpeed', 'critChance', 'critDamage', 'def', 'range',
  ]);

  private static readonly STAT_MINS: Partial<Record<keyof HeroBaseStats, number>> = {
    atkSpeed: 0.1,
    critChance: 0,
    critDamage: 1,
    hp: 1,
    atk: 0,
    def: 0,
    range: 0,
  };

  applyStat(stat: string, value: number, isPercent: boolean): void {
    if (!HeroModel.VALID_STATS.has(stat)) {
      console.warn(`[HeroModel] Unknown stat: "${stat}"`);
      return;
    }
    const key = stat as keyof HeroBaseStats;
    const current = this.stats[key];
    const newValue = isPercent ? current * (1 + value) : current + value;
    const min = HeroModel.STAT_MINS[key] ?? 0;
    this.stats[key] = Math.max(min, newValue);
    if (key === 'hp') {
      this.stats.maxHp = Math.max(this.stats.maxHp, this.stats.hp);
    }
  }

  isSkillReady(key: SkillKey): boolean {
    return this.cooldowns[key] <= 0;
  }

  startCooldown(key: SkillKey, durationMs: number): void {
    this.cooldowns[key] = durationMs;
  }

  tickCooldowns(deltaMs: number): void {
    for (const key of Object.keys(this.cooldowns) as SkillKey[]) {
      this.cooldowns[key] = Math.max(0, this.cooldowns[key] - deltaMs);
    }
  }

  getCooldown(key: SkillKey): number {
    return this.cooldowns[key];
  }

  addBuff(buff: ActiveBuff): void {
    this.buffs.push({ ...buff, effects: buff.effects.map(e => ({ ...e })) });
  }

  tickBuffs(deltaMs: number): ActiveBuff[] {
    const expired: ActiveBuff[] = [];
    const remaining: ActiveBuff[] = [];
    for (const buff of this.buffs) {
      buff.remainingMs -= deltaMs;
      if (buff.remainingMs <= 0) {
        expired.push(buff);
      } else {
        remaining.push(buff);
      }
    }
    this.buffs = remaining;
    return expired;
  }
}
