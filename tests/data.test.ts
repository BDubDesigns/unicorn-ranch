import { describe, expect, it } from 'vitest';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

describe('game data', () => {
  it('is valid as shipped', () => {
    expect(() => loadGameData()).not.toThrow();
  });

  it('fails loudly on a bad field', () => {
    const bad = { ...rawGameData, unicorn: { ...rawGameData.unicorn, height: -1 } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/unicorn\.height/);
  });

  it('fails loudly on a missing area', () => {
    const bad = { hero: rawGameData.hero, scene: rawGameData.scene };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
  });

  it('needs a hero with a name', () => {
    const bad = { ...rawGameData, hero: { ...rawGameData.hero, name: '  ' } };
    expect(() => parseGameData(bad)).toThrow(/hero\.name/);
  });

  it('starts her in clothes that are in the wardrobe', () => {
    const bad = { ...rawGameData, hero: { ...rawGameData.hero, hair: 'mohawk' } };
    expect(() => parseGameData(bad)).toThrow(/No hairstyle called "mohawk"/);
  });

  it('starts unicorns with a horn that is in the wardrobe', () => {
    const bad = { ...rawGameData, unicorn: { ...rawGameData.unicorn, startHorn: 'antler' } };
    expect(() => parseGameData(bad)).toThrow(/unicorn\.startHorn/);
  });

  it('names only colours that are in the palette', () => {
    const shirts = { ...rawGameData.wardrobe.shirts, plaid: { colour: 'tartan', patch: 'none' } };
    const bad = { ...rawGameData, wardrobe: { ...rawGameData.wardrobe, shirts } };
    expect(() => parseGameData(bad)).toThrow(/wardrobe\.shirts\.plaid\.colour/);
  });

  it('sets down only nature models that are shipped', () => {
    const scenery = [{ model: 'tree_palm', at: [0, 0], yaw: 0, scale: 1 }];
    const bad = { ...rawGameData, ranch: { ...rawGameData.ranch, scenery } };
    expect(() => parseGameData(bad)).toThrow(/No model called "tree_palm"/);
  });

  it('colours every part of a building from the palette', () => {
    const { spots } = rawGameData.ranch;
    const stable = { ...spots.stable, colours: { ...spots.stable.colours, roof: 'tartan' } };
    const bad = { ...rawGameData, ranch: { ...rawGameData.ranch, spots: { ...spots, stable } } };
    expect(() => parseGameData(bad)).toThrow(/ranch\.spots\.stable\.colours\.roof/);
  });

  it('has one puff size per mane bone', () => {
    const mane = { ...rawGameData.unicorn.mane, radius: [0.2] };
    const bad = { ...rawGameData, unicorn: { ...rawGameData.unicorn, mane } };
    expect(() => parseGameData(bad)).toThrow(/1 puff sizes for 5 bones/);
  });
});
