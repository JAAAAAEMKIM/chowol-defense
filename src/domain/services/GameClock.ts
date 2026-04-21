import { CYCLE } from '../constants/BalanceConstants';

const { phaseDuration, phaseCount, cycleDuration } = CYCLE;

export class GameClock {
  getCycle(elapsedMs: number): number {
    return Math.floor(elapsedMs / cycleDuration) + 1;
  }

  getPhase(elapsedMs: number): number {
    const elapsedInCycle = elapsedMs % cycleDuration;
    return Math.floor(elapsedInCycle / phaseDuration) + 1;
  }

  getConceptualWave(elapsedMs: number): number {
    const cycle = this.getCycle(elapsedMs);
    const phase = this.getPhase(elapsedMs);
    return (cycle - 1) * phaseCount + phase;
  }

  getElapsedInPhase(elapsedMs: number): number {
    return elapsedMs % phaseDuration;
  }

  getElapsedInCycle(elapsedMs: number): number {
    return elapsedMs % cycleDuration;
  }
}
