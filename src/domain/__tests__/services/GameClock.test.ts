import { describe, it, expect } from 'vitest';
import { GameClock } from '../../services/GameClock';

describe('GameClock', () => {
  const clock = new GameClock();

  describe('getCycle', () => {
    it('getCycle(0) === 1 (game start = cycle 1)', () => {
      expect(clock.getCycle(0)).toBe(1);
    });
    it('getCycle(119999) === 1 (still cycle 1 at 1:59.999)', () => {
      expect(clock.getCycle(119999)).toBe(1);
    });
    it('getCycle(120000) === 2 (cycle 2 starts at 2:00)', () => {
      expect(clock.getCycle(120000)).toBe(2);
    });
    it('getCycle(240000) === 3', () => {
      expect(clock.getCycle(240000)).toBe(3);
    });
  });

  describe('getPhase', () => {
    it('getPhase(0) === 1', () => {
      expect(clock.getPhase(0)).toBe(1);
    });
    it('getPhase(19999) === 1 (still phase 1 at 0:19.999)', () => {
      expect(clock.getPhase(19999)).toBe(1);
    });
    it('getPhase(20000) === 2 (phase 2 at 0:20)', () => {
      expect(clock.getPhase(20000)).toBe(2);
    });
    it('getPhase(100000) === 6 (phase 6 at 1:40)', () => {
      expect(clock.getPhase(100000)).toBe(6);
    });
    it('getPhase(120000) === 1 (new cycle, back to phase 1)', () => {
      expect(clock.getPhase(120000)).toBe(1);
    });
  });

  describe('getConceptualWave', () => {
    it('getConceptualWave(0) === 1', () => {
      expect(clock.getConceptualWave(0)).toBe(1);
    });
    it('getConceptualWave(20000) === 2', () => {
      expect(clock.getConceptualWave(20000)).toBe(2);
    });
    it('getConceptualWave(120000) === 7 (cycle 2, phase 1)', () => {
      expect(clock.getConceptualWave(120000)).toBe(7);
    });
    it('getConceptualWave(140000) === 8 (cycle 2, phase 2)', () => {
      expect(clock.getConceptualWave(140000)).toBe(8);
    });
  });

  describe('getElapsedInPhase', () => {
    it('getElapsedInPhase(0) === 0', () => {
      expect(clock.getElapsedInPhase(0)).toBe(0);
    });
    it('getElapsedInPhase(10000) === 10000 (10s into phase 1)', () => {
      expect(clock.getElapsedInPhase(10000)).toBe(10000);
    });
    it('getElapsedInPhase(25000) === 5000 (5s into phase 2)', () => {
      expect(clock.getElapsedInPhase(25000)).toBe(5000);
    });
  });
});
