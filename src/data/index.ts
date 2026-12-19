// Single source of truth: every number, item, timing and piece of feel tuning lives in src/data.
// Code reads these; it never repeats them.

import { app } from './app';
import { foals } from './foals';
import { crops, greenhouse } from './greenhouse';
import { hero } from './hero';
import { holidays } from './holidays';
import { home } from './home';
import { apples, frames, herd, marks } from './herd';
import { levels } from './levels';
import { logs } from './logs';
import { naming } from './naming';
import { guides } from './guides';
import { opening } from './opening';
import { rest, stable } from './stable';
import { palette } from './palette';
import { photos } from './photos';
import { planting } from './planting';
import { ranch } from './ranch';
import { recorder } from './recorder';
import { scene, timing } from './scene';
import { seasons } from './seasons';
import { settings } from './settings';
import { skyline } from './skyline';
import { school } from './school';
import { sounds } from './sounds';
import { stickers } from './stickers';
import { title } from './title';
import type { GameData, GameDataInput } from './schema';
import { umbrella } from './umbrella';
import { unicorn } from './unicorn';
import { voice } from './voice';
import { weather } from './weather';
import { wedding } from './wedding';
import { parseGameData } from './validate';
import { attention, brush, camera, care, hay, orchard, save, treats, walk, water } from './walk';
import { wardrobe } from './wardrobe';
import { wild } from './wild';

export * from './schema';
export { everydayPrizes, prizeKey } from './prizes';
export { GameDataError, parseGameData } from './validate';

export const rawGameData: GameDataInput = {
  hero,
  palette,
  wardrobe,
  holidays,
  seasons,
  herd,
  foals,
  wedding,
  photos,
  marks,
  apples,
  crops,
  greenhouse,
  frames,
  levels,
  stable,
  rest,
  home,
  unicorn,
  ranch,
  walk,
  care,
  water,
  hay,
  treats,
  orchard,
  planting,
  attention,
  brush,
  wild,
  voice,
  school,
  naming,
  opening,
  guides,
  stickers,
  save,
  settings,
  camera,
  scene,
  skyline,
  weather,
  umbrella,
  timing,
  title,
  logs,
  app,
  recorder,
  sounds,
};

/** The validated game data. Throws a GameDataError if anything in src/data is wrong. */
export function loadGameData(): GameData {
  return parseGameData(rawGameData);
}
