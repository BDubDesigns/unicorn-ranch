import { describe, expect, it } from 'vitest';
import { fromSave, toSave } from '../src/core/save';
import { dress, newGame, step } from '../src/core/state';
import { loadGameData } from '../src/data';

const data = loadGameData();

describe('game state', () => {
  it('starts her in her starting clothes, with one unicorn in the starting horn', () => {
    const state = newGame(data);
    expect(state.hero).toMatchObject({ hair: data.hero.hair, shirt: data.hero.shirt });
    expect(state.unicorns).toHaveLength(1);
    expect(state.unicorns[0]?.horn).toBe(data.herd[data.unicorn.start]?.horn);
    expect(state.unicorns[0]?.look).toBe(data.unicorn.start);
    expect(state.frame).toBe(data.hero.frame);
  });

  it('tries on another unicorn from the herd, with its own horn unless one is named', () => {
    const { state } = dress(newGame(data), { look: 'midnight' }, data);
    expect(state.unicorns[0]).toMatchObject({
      look: 'midnight',
      horn: data.herd['midnight']?.horn,
    });
    const gold = dress(newGame(data), { look: 'midnight', horn: 'gold' }, data).state;
    expect(gold.unicorns[0]).toMatchObject({ look: 'midnight', horn: 'gold' });
    const nobody = dress(newGame(data), { look: 'pegasus', frame: 'velvet' }, data);
    expect(nobody.state.unicorns[0]?.look).toBe(data.unicorn.start);
    expect(nobody.state.frame).toBe(data.hero.frame);
    expect(nobody.unknown).toEqual(['pegasus', 'velvet']);
  });

  it('saves who each unicorn is and the frame, and throws away a save naming one that is gone', () => {
    const { state } = dress(newGame(data), { look: 'midnight' }, data);
    const loaded = fromSave(toSave(state), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.unicorns[0]?.look).toBe('midnight');
    expect(loaded.state.frame).toBe(state.frame);
    const gone = toSave(state).replace('"midnight"', '"pegasus"');
    expect(fromSave(gone, data)).toEqual({ problem: 'no unicorn pegasus in the herd' });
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
