import { describe, it, expect } from 'vitest';
import { pickAnimKey } from '../renderers/EnemyRenderer';

const sm = {
  idleKey: 'bandit_idle',
  walkKey: 'bandit_walk',
  attackKey: 'bandit_attack',
  attackedKey: 'bandit_attacked',
  deathKey: 'bandit_death',
};

describe('pickAnimKey', () => {
  it('returns walkKey for walking state', () => {
    expect(pickAnimKey('walking', sm)).toBe('bandit_walk');
  });

  it('returns attackKey for attacking state', () => {
    expect(pickAnimKey('attacking', sm)).toBe('bandit_attack');
  });

  it('returns attackedKey for attacked state', () => {
    expect(pickAnimKey('attacked', sm)).toBe('bandit_attacked');
  });

  it('returns deathKey for dying state', () => {
    expect(pickAnimKey('dying', sm)).toBe('bandit_death');
  });
});
