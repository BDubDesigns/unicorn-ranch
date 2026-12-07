import { describe, expect, it } from 'vitest';
import { dress, newGame, step } from '../src/core/state';
import { loadGameData } from '../src/data';

const data = loadGameData();

describe('game state', () => {
  it('starts her in her starting clothes, with one unicorn in the starting horn', () => {
    const state = newGame(data);
    expect(state.hero).toMatchObject({ hair: data.hero.hair, shirt: data.hero.shirt });
    expect(state.unicorns).toHaveLength(1);
    expect(state.unicorns[0]?.horn).toBe(data.unicorn.startHorn);
  });

  it('clamps a long frame to the data step', () => {
    const after = step(newGame(data), 5, data);
    expect(after.elapsedS).toBe(data.timing.maxStepS);
  });

  it('puts on what the wardrobe has and keeps the rest', () => {
    const { state, unknown } = dress(newGame(data), { hair: 'loose', horn: 'rainbow' }, data);
    expect(state.hero).toMatchObject({ hair: 'loose', shirt: data.hero.shirt });
    expect(state.unicorns[0]?.horn).toBe('rainbow');
    expect(unknown).toEqual([]);
  });

  it('leaves out names the wardrobe does not have', () => {
    const start = newGame(data);
    const { state, unknown } = dress(start, { shirt: 'tuxedo', horn: 'gold' }, data);
    expect(state.hero.shirt).toBe(start.hero.shirt);
    expect(state.unicorns[0]?.horn).toBe('gold');
    expect(unknown).toEqual(['tuxedo']);
  });
});
