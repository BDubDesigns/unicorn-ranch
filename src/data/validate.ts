import { z } from 'zod';
import { gameDataShape, type GameData } from './schema';

type Path = (string | number)[];

/**
 * Checks across data files that one field's schema can't: references point at things that exist,
 * and numbers that depend on each other agree.
 */
function checkConsistency(data: GameData, ctx: z.RefinementCtx): void {
  const issue = (path: Path, message: string): void => {
    ctx.addIssue({ code: 'custom', path, message });
  };
  const known = (table: Record<string, unknown>, key: string, path: Path, what: string): void => {
    if (!(key in table)) {
      issue(path, `No ${what} called "${key}" (there are: ${Object.keys(table).join(', ')})`);
    }
  };
  const colour = (key: string, path: Path): void => {
    known(data.palette, key, path, 'palette colour');
  };

  // What she and the unicorns start wearing must be in the wardrobe.
  const { wardrobe } = data;
  known(wardrobe.hair, data.hero.hair, ['hero', 'hair'], 'hairstyle');
  known(wardrobe.shirts, data.hero.shirt, ['hero', 'shirt'], 'shirt');
  known(wardrobe.horns, data.unicorn.startHorn, ['unicorn', 'startHorn'], 'horn');

  // Every colour named anywhere must be in the palette.
  for (const key of ['sky', 'ground', 'shadow'] as const) colour(data.scene[key], ['scene', key]);
  for (const [material, key] of Object.entries(data.unicorn.materials)) {
    colour(key, ['unicorn', 'materials', material]);
  }
  for (const [hornName, look] of Object.entries(wardrobe.horns)) {
    if (look.kind === 'solid') colour(look.colour, ['wardrobe', 'horns', hornName, 'colour']);
  }
  for (const [shirtName, look] of Object.entries(wardrobe.shirts)) {
    colour(look.colour, ['wardrobe', 'shirts', shirtName, 'colour']);
  }
  for (const [index, key] of data.hero.doll.rainbow.arcs.entries()) {
    colour(key, ['hero', 'doll', 'rainbow', 'arcs', index]);
  }

  // One puff size per mane and tail bone.
  for (const part of ['mane', 'tail'] as const) {
    const { bones, radius } = data.unicorn[part];
    if (radius.length !== bones.length) {
      issue(
        ['unicorn', part, 'radius'],
        `${String(radius.length)} puff sizes for ${String(bones.length)} bones`,
      );
    }
  }

  // The horn roots on the forehead, behind where the face's line is measured to.
  const { horn } = data.unicorn;
  if (horn.face <= horn.at) {
    issue(['unicorn', 'horn', 'face'], `face (${horn.face}) must be past at (${horn.at})`);
  }
}

const gameDataSchema = gameDataShape.superRefine(checkConsistency);

export class GameDataError extends Error {
  override name = 'GameDataError';
}

/** Validates raw game data. Bad data throws with every problem listed, so it fails loudly at startup. */
export function parseGameData(raw: unknown): GameData {
  const result = gameDataSchema.safeParse(raw);
  if (!result.success) {
    throw new GameDataError(`Game data is invalid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
