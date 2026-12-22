import { gestureProblems } from '@qcfailed/kit/debug-menu/gesture';
import { z } from 'zod';
import { screens } from './logs';
import { everydayPrizes, prizeKey } from './prizes';
import {
  askTriggers,
  cameraModes,
  gameDataShape,
  gateSwing,
  lessonTriggers,
  lookParts,
  speakers,
  spotNames,
  stallPartitions,
  stallX,
  type GameData,
  type VoiceLine,
} from './schema';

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
  // Every treat: the apples' colours and the crops (queue 34). No crop shares an apple's name.
  const treats: Record<string, unknown> = { ...data.apples, ...data.crops };
  for (const crop of Object.keys(data.crops)) {
    if (crop in data.apples) issue(['crops', crop], `"${crop}" is an apple and a crop`);
  }

  // Her crates (queue 47): a column for every apple colour out on the orchard's lawn and every crop
  // in the greenhouse, each once, and nothing else (what she picks always has crates of its own).
  for (const [path, crates, table, what] of [
    [['ranch', 'appleCrates', 'kinds'], data.ranch.appleCrates, data.apples, 'apple'],
    [['greenhouse', 'crates', 'kinds'], data.greenhouse.crates, data.crops, 'crop'],
  ] as const) {
    crates.kinds.forEach((kind, i) => {
      known(table, kind, [...path, i], what);
      if (crates.kinds.indexOf(kind) !== i) issue([...path, i], `"${kind}" has two columns`);
    });
    for (const kind of Object.keys(table)) {
      if (!crates.kinds.includes(kind)) issue([...path], `No crates for the ${what} "${kind}"`);
    }
  }
  colour(data.ranch.appleCrates.colours.wood, ['ranch', 'appleCrates', 'colours', 'wood']);
  colour(data.ranch.appleCrates.colours.dark, ['ranch', 'appleCrates', 'colours', 'dark']);

  // Each cast unicorn voice is a unicorn in the herd, never her first (hers are the shared takes).
  data.voice.recordings.cast.forEach((look, i) => {
    const at: Path = ['voice', 'recordings', 'cast', i];
    known(data.herd, look, at, 'unicorn');
    if (look === data.unicorn.start) issue(at, 'Her first unicorn’s takes are the shared ones');
  });

  // What she and the unicorns start wearing must be in the wardrobe.
  const { wardrobe } = data;
  known(wardrobe.hair, data.hero.hair, ['hero', 'hair'], 'hairstyle');
  // A style's own colours (its ribbon and tint) are palette colours.
  for (const [name, style] of Object.entries(wardrobe.hair)) {
    const at: Path = ['wardrobe', 'hair', name];
    if (style.ribbon !== undefined) colour(style.ribbon, [...at, 'ribbon']);
    style.tint?.keys.forEach((key, i) => {
      colour(key, [...at, 'tint', 'keys', i]);
    });
  }
  known(wardrobe.shirts, data.hero.shirt, ['hero', 'shirt'], 'shirt');
  // Her starters: each in the wardrobe, hers among them, and never a sticker prize (a prize she
  // already has would be no prize).
  const prizes = new Set(
    data.stickers.prizes.flatMap(({ prize: p }) =>
      p.kind === 'hair' ? [`hair:${p.hair}`] : p.kind === 'shirt' ? [`shirt:${p.shirt}`] : [],
    ),
  );
  for (const [kind, list, own, table] of [
    ['hair', wardrobe.starters.hair, data.hero.hair, wardrobe.hair],
    ['shirts', wardrobe.starters.shirts, data.hero.shirt, wardrobe.shirts],
  ] as const) {
    const at: Path = ['wardrobe', 'starters', kind];
    list.forEach((item, i) => {
      known(table, item, [...at, i], kind === 'hair' ? 'hairstyle' : 'shirt');
      if (prizes.has(`${kind === 'hair' ? 'hair' : 'shirt'}:${item}`)) {
        issue([...at, i], `"${item}" is a sticker prize, not a starter`);
      }
    });
    if (!list.includes(own)) issue(at, `Her own (${own}) is one of her starters`);
  }
  // Sets (her mirror's drawers), for each kind of thing that has them: each id once, drawn by a
  // mark, on a palette colour; everything in one that exists, and every set holds at least one
  // (an empty drawer could never show).
  for (const kind of ['shirts', 'umbrellas'] as const) {
    const ids = new Set<string>();
    const things: Record<string, { set: string }> = wardrobe[kind];
    const noun = kind.slice(0, -1);
    const filled = new Set(Object.values(things).map((look) => look.set));
    const marks = Object.fromEntries(data.marks.map((m) => [m, true]));
    wardrobe.sets[kind].forEach((set, i) => {
      const at: Path = ['wardrobe', 'sets', kind, i];
      if (ids.has(set.id)) issue([...at, 'id'], `Two sets are called "${set.id}"`);
      ids.add(set.id);
      known(marks, set.picture, [...at, 'picture'], 'mark');
      colour(set.colour, [...at, 'colour']);
      if (!filled.has(set.id)) issue(at, `No ${noun} is in the "${set.id}" set`);
    });
    for (const [thing, look] of Object.entries(things)) {
      if (!ids.has(look.set)) {
        issue(['wardrobe', kind, thing, 'set'], `"${look.set}" is not one of the ${noun} sets`);
      }
    }
  }
  // The holidays (core/holidays.ts): each once, its day a real one (a fixed Feb 29 never comes
  // round most years), its shirts in the wardrobe, and each shirt for one holiday only, never a
  // starter or a sticker prize (a shirt she has already would be no present). An empty list is fine.
  const mostDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const given = new Map<string, string>();
  const givenUmbrellas = new Map<string, string>();
  data.holidays.forEach((holiday, h) => {
    const at = (...path: Path): Path => ['holidays', h, ...path];
    if (data.holidays.findIndex((other) => other.id === holiday.id) !== h) {
      issue(at('id'), `Two holidays called "${holiday.id}"`);
    }
    const { arrives } = holiday;
    const when = arrives.kind === 'date' ? arrives.when : null;
    if (when?.rule === 'fixed' && when.day > (mostDays[when.month - 1] ?? 0)) {
      issue(
        at('arrives', 'when', 'day'),
        `Month ${String(when.month)} has no day ${String(when.day)}`,
      );
    }
    if (holiday.mark) {
      colour(holiday.mark.colour, at('mark', 'colour'));
      known(
        Object.fromEntries(data.marks.map((m) => [m, true])),
        holiday.mark.shape,
        at('mark', 'shape'),
        'mark',
      );
    }
    holiday.shirts.forEach((shirt, i) => {
      known(wardrobe.shirts, shirt, at('shirts', i), 'shirt');
      if (wardrobe.starters.shirts.includes(shirt) || prizes.has(`shirt:${shirt}`)) {
        issue(at('shirts', i), `"${shirt}" is a starter or sticker prize, not a holiday present`);
      }
      const other = given.get(shirt);
      if (other !== undefined) issue(at('shirts', i), `"${shirt}" is ${other}'s too`);
      given.set(shirt, holiday.id);
    });
    // Its umbrellas (ids): never a starter, never two holidays' (as the shirts).
    holiday.umbrellas.forEach((umbrella, i) => {
      if (wardrobe.starters.umbrellas.includes(umbrella)) {
        issue(at('umbrellas', i), `"${umbrella}" is a starter, not a holiday present`);
      }
      const other = givenUmbrellas.get(umbrella);
      if (other !== undefined) issue(at('umbrellas', i), `"${umbrella}" is ${other}'s too`);
      givenUmbrellas.set(umbrella, holiday.id);
    });
  });
  // The umbrella designs (data/umbrellas.ts): every colour in the palette, a mark that's one of the
  // marks or an umbrella's own, dots and marks that fit on a panel; none a starter or a holiday's
  // present twice (above); and every list that names one names one there is. Her own (hero.ts) is
  // one of her starters, so a new game's umbrella is always in her closet.
  const umbrellaMarks = new Set([...data.marks, ...data.umbrella.marks]);
  for (const [id, look] of Object.entries(wardrobe.umbrellas)) {
    const at = (...path: Path): Path => ['wardrobe', 'umbrellas', id, ...path];
    look.colours.forEach((key, i) => {
      colour(key, at('colours', i));
    });
    for (const part of ['trim', 'handle', 'tip'] as const) colour(look[part], at(part));
    if (look.dots) {
      colour(look.dots.colour, at('dots', 'colour'));
      if (look.dots.size > 0.12) issue(at('dots', 'size'), 'Dots that big cover a panel');
    }
    if (look.mark) {
      colour(look.mark.colour, at('mark', 'colour'));
      if (look.mark.accent !== undefined) colour(look.mark.accent, at('mark', 'accent'));
      if (!umbrellaMarks.has(look.mark.shape)) {
        issue(
          at('mark', 'shape'),
          `No mark called "${look.mark.shape}" (there are: ${[...umbrellaMarks].join(', ')})`,
        );
      }
      if (look.mark.size > 0.5)
        issue(at('mark', 'size'), 'A mark that big overlaps its neighbours');
    }
  }
  // No umbrella starter is in a holiday's set: her first closet is the everyday ones only.
  {
    const first = wardrobe.sets.umbrellas[0]?.id;
    for (const [i, id] of wardrobe.starters.umbrellas.entries()) {
      const set = wardrobe.umbrellas[id]?.set;
      if (set !== undefined && set !== first) {
        issue(
          ['wardrobe', 'starters', 'umbrellas', i],
          `"${id}" is in the "${set}" set: a starter is an everyday one (the first set)`,
        );
      }
    }
  }
  for (const [i, id] of wardrobe.starters.umbrellas.entries()) {
    known(wardrobe.umbrellas, id, ['wardrobe', 'starters', 'umbrellas', i], 'umbrella');
  }
  data.holidays.forEach((holiday, h) => {
    holiday.umbrellas.forEach((id, i) => {
      known(wardrobe.umbrellas, id, ['holidays', h, 'umbrellas', i], 'umbrella');
    });
  });
  known(wardrobe.umbrellas, data.hero.umbrella, ['hero', 'umbrella'], 'umbrella');
  if (!wardrobe.starters.umbrellas.includes(data.hero.umbrella)) {
    issue(
      ['wardrobe', 'starters', 'umbrellas'],
      `Her own (${data.hero.umbrella}) is one of her starters`,
    );
  }
  // How it opens: the arm is up before the canopy is full, the rain's two marks the right way round.
  const { open, rain } = data.umbrella;
  if (open.popStart >= 1) issue(['umbrella', 'open', 'popStart'], 'The canopy never opens');
  if (rain.closeBelow >= rain.openAt) {
    issue(['umbrella', 'rain', 'closeBelow'], 'It would shut as soon as it opens');
  }
  const { reactions } = data.weather;
  for (const key of ['firstS', 'everyS'] as const) {
    if (reactions[key][1] < reactions[key][0]) {
      issue(['weather', 'reactions', key], 'Its most is under its least');
    }
  }
  // The seasons (core/seasons.ts): each once, its window's days real ones (never a Feb 30), its
  // snow's flurry long enough to ease in and out inside its cycle, and every colour in the palette.
  const { look, card: greeting } = data.seasons;
  look.lights.colours.forEach((key, i) => {
    colour(key, ['seasons', 'look', 'lights', 'colours', i]);
  });
  colour(look.snow.colour, ['seasons', 'look', 'snow', 'colour']);
  for (const key of ['dim', 'paper', 'ink', 'tick'] as const)
    colour(greeting[key], ['seasons', 'card', key]);
  greeting.trim.forEach((key, i) => {
    colour(key, ['seasons', 'card', 'trim', i]);
  });
  if (look.lights.twinkle.hz[1] < look.lights.twinkle.hz[0]) {
    issue(['seasons', 'look', 'lights', 'twinkle', 'hz'], 'Its fastest is under its slowest');
  }
  if (look.lights.bulbM > look.lights.glowM) {
    issue(['seasons', 'look', 'lights', 'bulbM'], 'The bulb is bigger than its glow');
  }
  data.seasons.list.forEach((season, s) => {
    const at = (...path: Path): Path => ['seasons', 'list', s, ...path];
    if (data.seasons.list.findIndex((other) => other.id === season.id) !== s) {
      issue(at('id'), `Two seasons called "${season.id}"`);
    }
    for (const edge of ['from', 'to'] as const) {
      const [month, day] = season[edge];
      if (day > (mostDays[month - 1] ?? 0)) {
        issue(at(edge), `Month ${String(month)} has no day ${String(day)}`);
      }
    }
    const { snow } = season;
    if (snow) {
      if (snow.heavy < snow.light)
        issue(at('snow', 'heavy'), 'Its flurry is lighter than its snow');
      if (snow.heavyS > snow.cycleS) issue(at('snow', 'heavyS'), 'Longer than its cycle');
      if (snow.easeS * 2 > snow.heavyS) issue(at('snow', 'easeS'), 'Longer than half a flurry');
    }
    season.decor.forEach((piece, d) => {
      const own = (...path: Path): Path => at('decor', d, ...path);
      switch (piece.kind) {
        case 'tree':
          if (Math.max(...piece.solid) > piece.radius) {
            issue(own('solid'), "Its footprint is wider than the tree's lowest tier");
          }
          for (const [part, key] of Object.entries(piece.colours))
            colour(key, own('colours', part));
          piece.baubles.colours.forEach((key, i) => {
            colour(key, own('baubles', 'colours', i));
          });
          break;
        case 'presents':
          piece.boxes.forEach((box, b) => {
            colour(box.colour, own('boxes', b, 'colour'));
            colour(box.ribbon, own('boxes', b, 'ribbon'));
          });
          break;
        case 'wreath':
        case 'snowman':
          for (const [part, key] of Object.entries(piece.colours))
            colour(key, own('colours', part));
          break;
        case 'drift':
        case 'roofSnow':
          colour(piece.colour, own('colour'));
          if (piece.kind === 'roofSnow' && piece.eaveY >= piece.apexY) {
            issue(own('eaveY'), 'The eave is as high as the ridge');
          }
          break;
        case 'lights':
          break;
      }
    });
  });
  known(data.frames, data.hero.frame, ['hero', 'frame'], 'frame');
  known(data.herd, data.unicorn.start, ['unicorn', 'start'], 'unicorn in the herd');
  known(data.apples, data.ranch.spots.tree.apple, ['ranch', 'spots', 'tree', 'apple'], 'apple');
  // Every unicorn's traits name a horn, mark and apple there are, and colours in the palette.
  for (const [who, traits] of Object.entries(data.herd)) {
    const at = (...path: Path): Path => ['herd', who, ...path];
    known(wardrobe.horns, traits.horn, at('horn'), 'horn');
    known(
      Object.fromEntries(data.marks.map((m) => [m, true])),
      traits.mark.shape,
      at('mark', 'shape'),
      'mark',
    );
    known(treats, traits.favourite, at('favourite'), 'treat (an apple or a crop)');
    for (const part of ['coat', 'coatLight', 'muzzle', 'hooves', 'sparkle'] as const) {
      colour(traits[part], at(part));
    }
    for (const [index, key] of traits.mane.entries()) colour(key, at('mane', index));
    colour(traits.mark.colour, at('mark', 'colour'));
    if (traits.hoofSparkle) colour(traits.hoofSparkle.colour, at('hoofSparkle', 'colour'));
  }
  // The greenhouse (queue 34): each crop's colours and stages in order; each bed grows a crop
  // there is, inside the glass and clear of the bench; the colours are the palette's; and its
  // camera is a view there is.
  for (const [name, crop] of Object.entries(data.crops)) {
    const at = (...path: Path): Path => ['crops', name, ...path];
    for (const [part, key] of Object.entries(crop.colours)) {
      if (key !== undefined) colour(key, at('colours', part));
    }
    colour(crop.seed, at('seed'));
    for (const [index, stage] of crop.stages.entries()) {
      const before = crop.stages[index - 1];
      if (before && stage.at <= before.at) issue(at('stages', index, 'at'), 'Stages come in order');
      if (['seed', 'ready'].includes(stage.id)) {
        issue(at('stages', index, 'id'), `"${stage.id}" is a stage of its own already`);
      }
    }
    // A crop that stays goes back to one of its stages.
    if (crop.regrows !== undefined && !crop.stages.some((stage) => stage.id === crop.regrows)) {
      issue(at('regrows'), `No stage "${crop.regrows}" to grow back from`);
    }
    // A strawberry bush draws its flowers and its berries' seeds (queue 35).
    if (crop.model === 'strawberry') {
      if (!crop.colours.flower) issue(at('colours', 'flower'), 'A strawberry bush flowers');
      if (!crop.colours.speck) issue(at('colours', 'speck'), 'A strawberry has seeds on it');
    }
    // A tugged crop comes up whole, once.
    if (crop.pick === 'tug' && crop.picks !== 1) issue(at('picks'), 'A tugged crop comes up once');
  }
  const house = data.greenhouse;
  for (const [part, key] of Object.entries(house.colours)) {
    colour(key, ['greenhouse', 'colours', part]);
  }
  const [width, , depth] = house.size;
  const benchFront = house.bench.at[1] + house.bench.size[2] / 2;
  // A bed's spots (x, z), as core/greenhouse's spotIn places them, and how far its footprint reaches
  // from its middle each way: a wooden bed's frame, or its jars' bellies.
  const spotsOf = (bed: (typeof house.beds)[number]): [number, number][] =>
    Array.from({ length: bed.cols * bed.rows }, (_, i) => {
      const col = i % bed.cols;
      const row = Math.floor(i / bed.cols);
      const x = bed.at[0] + (col - (bed.cols - 1) / 2) * bed.apart;
      return [
        x + (row - (bed.rows - 1) / 2) * bed.stagger,
        bed.at[1] + (row - (bed.rows - 1) / 2) * bed.apart,
      ];
    });
  const bedReach = (bed: (typeof house.beds)[number]): [number, number] =>
    bed.look === 'jar'
      ? [
          ((bed.cols - 1) * bed.apart + (bed.rows - 1) * Math.abs(bed.stagger)) / 2 +
            house.jar.radius,
          ((bed.rows - 1) * bed.apart) / 2 + house.jar.radius,
        ]
      : [(bed.cols * bed.apart) / 2, (bed.rows * bed.apart) / 2];
  for (const [index, bed] of house.beds.entries()) {
    const at: Path = ['greenhouse', 'beds', index];
    known(data.crops, bed.crop, [...at, 'crop'], 'crop');
    // Planted at a new game, its crop stays (or the spot would empty with no seeds to replant it);
    // planted by her, its seeds wait on the bench.
    if (bed.planted && data.crops[bed.crop]?.regrows === undefined) {
      issue([...at, 'planted'], 'A bed that comes planted grows a crop that stays');
    }
    if (!bed.planted && bed.seeds === undefined)
      issue([...at, 'seeds'], 'Its seeds go on the bench');
    if (bed.look === 'jar') {
      const spots = spotsOf(bed);
      const tight = spots.some(([x, z], i) =>
        spots.slice(i + 1).some(([u, v]) => Math.hypot(x - u, z - v) < house.jar.radius * 2 + 0.04),
      );
      if (tight) issue([...at, 'apart'], 'Its jars stand closer than they are wide');
      // A berry from the plant in its top and one from each pocket's (Brandon, Dec 13).
      const crop = data.crops[bed.crop];
      if (crop?.pick === 'tap' && crop.picks !== house.jar.pockets.length + 1) {
        issue([...at, 'crop'], 'A jar has a berry from its top and one from each pocket');
      }
    } else if (bed.stagger !== 0) {
      issue([...at, 'stagger'], 'A wooden bed’s rows stand square');
    }
    const [halfW, halfD] = bedReach(bed);
    if (Math.abs(bed.at[0]) + halfW > width / 2 || bed.at[1] + halfD > house.front) {
      issue([...at, 'at'], 'The bed runs through the glass');
    }
    if (bed.at[1] - halfD < benchFront) issue([...at, 'at'], 'The bed runs into the bench');
    if (bed.at[1] - halfD < -depth / 2) issue([...at, 'at'], 'The bed runs through the back wall');
  }
  const baskets = house.beds.flatMap((bed) => (bed.seeds === undefined ? [] : [bed.seeds]));
  const onBench = [...baskets, house.can.x, ...house.pots];
  for (const x of onBench) {
    if (Math.abs(x) > house.bench.size[0] / 2) {
      issue(['greenhouse', 'bench'], `Something on the bench at ${String(x)} is off its end`);
    }
  }
  // Beds stand apart (their planks clear of each other's), and seed baskets don't overlap.
  for (const [i, a] of house.beds.entries()) {
    for (const b of house.beds.slice(i + 1)) {
      const [aW, aD] = bedReach(a);
      const [bW, bD] = bedReach(b);
      const apartX = Math.abs(a.at[0] - b.at[0]) - (aW + bW);
      const apartZ = Math.abs(a.at[1] - b.at[1]) - (aD + bD);
      if (Math.max(apartX, apartZ) < 0) issue(['greenhouse', 'beds', i, 'at'], 'Two beds overlap');
    }
  }
  for (const [i, x] of baskets.entries()) {
    if (baskets.slice(i + 1).some((y) => Math.abs(x - y) < house.seeds.radius * 2)) {
      issue(['greenhouse', 'seeds'], 'Two seed baskets overlap on the bench');
    }
  }
  colour(house.jar.colour, ['greenhouse', 'jar', 'colour']);
  colour(house.jar.deep, ['greenhouse', 'jar', 'deep']);

  // The home-screen app (queue 32): its colours are the palette's, its icon is a unicorn in the
  // herd, the voice's recordings are cached as media, and no folder is both media and network-only.
  const { app } = data;
  colour(app.themeColour, ['app', 'themeColour']);
  colour(app.backgroundColour, ['app', 'backgroundColour']);
  for (const [index, key] of app.icons.look.sky.entries()) {
    colour(key, ['app', 'icons', 'look', 'sky', index]);
  }
  colour(app.icons.look.shadow.colour, ['app', 'icons', 'look', 'shadow', 'colour']);
  for (const [index, key] of app.icons.look.bands.entries()) {
    colour(key, ['app', 'icons', 'look', 'bands', index]);
  }
  known(data.herd, app.icons.look.unicorn, ['app', 'icons', 'look', 'unicorn'], 'unicorn');
  if (!app.offline.media.includes(data.voice.recordings.dir)) {
    issue(
      ['app', 'offline', 'media'],
      `The voice's folder (${data.voice.recordings.dir}) is media`,
    );
  }
  // The title's song streams by range requests: it's media, cut from the kept copy.
  const songFolder = data.title.song.file.split('/')[0] ?? '';
  if (!data.title.song.file.includes('/') || !app.offline.media.includes(songFolder)) {
    issue(
      ['app', 'offline', 'media'],
      `The title's song (${data.title.song.file}) is in a media folder`,
    );
  }
  for (const [index, dir] of app.offline.network.entries()) {
    if (app.offline.media.includes(dir)) {
      issue(['app', 'offline', 'network', index], `${dir} is media too`);
    }
  }
  // A foal's coat always blends (Brandon, Dec 9: pink + blue = lilac), each part named once, and
  // every range runs low to high.
  const { mixing } = data.foals;
  const mixAt = (...path: Path): Path => ['foals', 'mixing', ...path];
  if (!mixing.blend.includes('coat')) issue(mixAt('blend'), "A foal's coat must blend");
  if (new Set(mixing.blend).size !== mixing.blend.length) {
    issue(mixAt('blend'), 'Each body colour once');
  }
  for (const range of ['share', 'stripes'] as const) {
    if (mixing[range].min > mixing[range].max) issue(mixAt(range), 'min is more than max');
  }
  for (const [apple, { colour: key }] of Object.entries(data.apples)) {
    colour(key, ['apples', apple, 'colour']);
  }
  for (const [frame, look] of Object.entries(data.frames)) {
    const at = (...path: Path): Path => ['frames', frame, ...path];
    for (const part of ['window', 'ring', 'meter', 'shine', 'edge', 'badge', 'ink'] as const)
      colour(look[part], at(part));
    for (const [index, key] of look.scallops.colours.entries()) {
      colour(key, at('scallops', 'colours', index));
    }
    // The scallops show past the ring (a few px at least), inside the tab with their edge.
    const past = look.size / 2 - look.edgePx - (look.windowPx / 2 + look.ringPx);
    if (past < 3) issue(at('size'), `Its scallops show only ${String(past)} px past its ring`);
  }

  // Levels: each rung takes more hearts than the last, and gives something there is.
  const { levels } = data;
  for (const [index, rung] of levels.ladder.entries()) {
    const at = (...path: Path): Path => ['levels', 'ladder', index, ...path];
    const before = levels.ladder[index - 1];
    if (before && rung.hearts <= before.hearts) {
      issue(at('hearts'), 'Each level takes more hearts than the one before');
    }
    if (rung.reward.kind === 'horn')
      known(wardrobe.horns, rung.reward.horn, at('reward', 'horn'), 'horn');
    // Its offer is a line said as the offer comes.
    const ask = data.voice.lines.find((line) => line.id === rung.ask);
    if (!ask) issue(at('ask'), `No voice line called "${rung.ask}"`);
    else if (ask.on !== 'offer') issue(at('ask'), `Its line "${rung.ask}" isn't said on an offer`);
  }
  // Every offer line offers some level's reward.
  for (const [index, line] of data.voice.lines.entries()) {
    if (line.on === 'offer' && !levels.ladder.some((rung) => rung.ask === line.id)) {
      issue(['voice', 'lines', index, 'id'], `No level offers its reward with "${line.id}"`);
    }
  }
  for (const [index, key] of levels.celebration.rainbow.entries()) {
    colour(key, ['levels', 'celebration', 'rainbow', index]);
  }
  colour(levels.card.dim, ['levels', 'card', 'dim']);
  // In order: its number, its rear-up over (the new thing goes on a still unicorn), the swap, a
  // whole gleam through its mane, then the offer.
  const { numberAtS, swapS, offerS } = levels.celebration;
  if (numberAtS >= swapS) {
    issue(['levels', 'celebration', 'numberAtS'], 'Its number comes in before the swap');
  }
  // Every building with a door (the barn's two, the schoolhouse's and her house's one): its doorway fits its front
  // wall, each leaf swings in clear of the doorway's back, and her step in ends inside the doorway.
  const doors = [
    { building: 'stable', door: data.stable.door, leaves: 2, at: ['stable', 'door'] },
    { building: 'school', door: data.school.door, leaves: 1, at: ['school', 'door'] },
    { building: 'house', door: data.home.door, leaves: 1, at: ['home', 'door'] },
  ] as const;
  for (const { building, door, leaves, at } of doors) {
    const spot = data.ranch.spots[building];
    const [width, height, depth] = spot.size;
    const [ow, oh] = spot.doorway.size;
    const where: Path = ['ranch', 'spots', building, 'doorway'];
    if (ow >= width || oh >= height) issue([...where, 'size'], 'Wider or taller than its wall');
    if (spot.doorway.depth >= depth) issue([...where, 'depth'], 'Deeper than the building');
    if ((ow / leaves) * Math.sin(Math.min(door.openRad, Math.PI / 2)) > spot.doorway.depth) {
      issue([...at, 'openRad'], 'The door swings into the back of its doorway');
    }
    const into = door.stepM - data.walk.standGap;
    if (into <= 0 || into > spot.doorway.depth) {
      issue([...at, 'stepM'], 'Her step in ends outside the doorway');
    }
  }
  // Her room: its colours, and the camera, the mirror, her place at it and the furniture inside it.
  const { home } = data;
  for (const [part, key] of Object.entries(home.colours)) colour(key, ['home', 'colours', part]);
  for (const [i, key] of home.quiltPatches.entries()) colour(key, ['home', 'quiltPatches', i]);
  for (const [i, key] of home.rug.rings.entries()) colour(key, ['home', 'rug', 'rings', i]);
  for (const [i, key] of home.bunting.colours.entries()) {
    colour(key, ['home', 'bunting', 'colours', i]);
  }
  // Her dance poses: each its own name (for ?pose= links), and she's into one before her turn ends.
  for (const [i, pose] of home.poses.entries()) {
    if (home.poses.findIndex((other) => other.id === pose.id) !== i) {
      issue(['home', 'poses', i, 'id'], `Two poses called "${pose.id}"`);
    }
  }
  if (home.pose.inS > home.twirlS) {
    issue(['home', 'pose', 'inS'], 'She must be into her pose before her turn ends');
  }
  colour(home.mirror.frameColour, ['home', 'mirror', 'frameColour']);
  colour(home.mirror.glass, ['home', 'mirror', 'glass']);
  {
    const [w, h, d] = home.size;
    const inHome = (x: number, y: number, z: number): boolean =>
      Math.abs(x) < w / 2 && y > 0 && y < h && z > -d / 2 && z < home.front;
    for (const [view, { eye }] of Object.entries(home.camera)) {
      if (!inHome(...eye)) issue(['home', 'camera', view, 'eye'], 'The camera is outside the room');
    }
    const [mx, my, mz] = home.mirror.at;
    if (!inHome(mx, my + home.mirror.size[1] / 2, mz) || my - home.mirror.size[1] / 2 <= 0) {
      issue(['home', 'mirror', 'at'], 'The mirror is outside the room');
    }
    for (const part of ['spot', 'rug'] as const) {
      const [x, z] = part === 'spot' ? home.spot : home.rug.at;
      if (!inHome(x, 0.01, z)) issue(['home', part], 'Outside the room');
    }
    for (const part of ['wardrobe', 'bed', 'table'] as const) {
      const [x, z] = home[part].at;
      if (!inHome(x, home[part].size[1], z)) issue(['home', part, 'at'], 'Outside the room');
    }
    if (home.planks.wainscot >= h) issue(['home', 'planks', 'wainscot'], 'Over the ceiling');
    if (home.bunting.y >= h) issue(['home', 'bunting', 'y'], 'Over the ceiling');
  }
  // Inside the stable: its colours, the stall row inside the room (the lean-to holds it), and the
  // mirror inside the room.
  const { stable } = data;
  for (const [part, key] of Object.entries(stable.colours))
    colour(key, ['stable', 'colours', part]);
  colour(stable.mirror.frameColour, ['stable', 'mirror', 'frameColour']);
  colour(stable.mirror.glass, ['stable', 'mirror', 'glass']);
  const { stalls } = stable;
  colour(stalls.door.colour, ['stable', 'stalls', 'door', 'colour']);
  colour(stalls.door.board, ['stable', 'stalls', 'door', 'board']);
  colour(stalls.plate.rimColour, ['stable', 'stalls', 'plate', 'rimColour']);
  if (stalls.least > stalls.most) issue(['stable', 'stalls', 'least'], 'More than `most`');
  const farWall = -stable.size[0] / 2 - stable.wing;
  const lastEdge = Math.min(...stallPartitions(stalls));
  if (lastEdge - stalls.partition[2] / 2 <= farWall) {
    issue(
      ['stable', 'wing'],
      `Too narrow for ${String(stalls.most)} stalls (to x ${String(lastEdge)})`,
    );
  }
  // Upright, the view can settle with the last stall in its middle (the lean-to runs on past it
  // at least half the width the view shows there: Brandon, Dec 10, a whole stall in the middle).
  const rowDepth = stable.camera.inside.eye[2] - stalls.z;
  const uprightHalf = rowDepth * Math.tan((data.scene.fit.horizontalDeg * Math.PI) / 360);
  const lastStall = stallX(stalls, stalls.most - 1);
  if (lastStall - uprightHalf < farWall - 1e-6) {
    issue(
      ['stable', 'wing'],
      `Too narrow to show the last stall in the middle (to x ${String(lastStall - uprightHalf)})`,
    );
  }
  if (stalls.door.height >= stalls.partition[1]) {
    issue(['stable', 'stalls', 'door', 'height'], 'Over the partitions');
  }
  if (stalls.plate.y + stalls.plate.radius + stalls.plate.rim > stalls.door.height) {
    issue(['stable', 'stalls', 'plate', 'y'], 'Its plate sticks up over its door');
  }
  if ((stalls.plate.radius + stalls.plate.rim) * 2 >= stalls.apart) {
    issue(['stable', 'stalls', 'plate', 'radius'], 'Wider than a stall');
  }
  if (stable.spots.door[1] <= stable.camera.inside.eye[2]) {
    issue(['stable', 'spots', 'door'], 'The way out is behind the camera');
  }
  if (stable.wingDrop >= stable.size[1] - stable.stalls.partition[1]) {
    issue(['stable', 'wingDrop'], 'The lean-to comes down onto the partitions');
  }
  const [roomWidth, roomHeight, roomDepth] = stable.size;
  const [mx, my, mz] = stable.mirror.at;
  const glassHeight = stable.mirror.size[1];
  if (
    Math.abs(mx) > roomWidth / 2 ||
    my + glassHeight / 2 > roomHeight ||
    Math.abs(mz) > roomDepth / 2
  ) {
    issue(['stable', 'mirror', 'at'], 'The mirror is outside the room');
  }
  // The camera stands inside the room (Brandon, Dec 9: no sky above or below), so the floor, walls
  // and roof run past it every way it looks; and the room's furniture is in the room.
  const inRoom = (x: number, y: number, z: number): boolean =>
    Math.abs(x) < roomWidth / 2 &&
    y > 0 &&
    y < roomHeight + stable.roofRise * (1 - Math.abs(x) / (roomWidth / 2)) &&
    z > -roomDepth / 2 &&
    z < stable.front;
  for (const view of ['inside', 'mirror'] as const) {
    if (!inRoom(...stable.camera[view].eye)) {
      issue(['stable', 'camera', view, 'eye'], 'The camera is outside the room');
    }
  }
  if (!inRoom(...stable.lantern.at)) issue(['stable', 'lantern', 'at'], 'Outside the room');
  if (!inRoom(stable.beam.to[0], 0.01, stable.beam.to[1])) {
    issue(['stable', 'beam', 'to'], 'The beam lands outside the room');
  }
  if (!inRoom(stable.bale.at[0], 0.01, stable.bale.at[1])) {
    issue(['stable', 'bale', 'at'], 'Outside the room');
  }
  if (Math.abs(stable.loft.to) >= roomWidth / 2) issue(['stable', 'loft', 'to'], 'Past the wall');
  if (stable.loft.height >= roomHeight) {
    issue(['stable', 'loft', 'height'], 'The loft is under the eaves');
  }
  // The ladder stands clear of every stall partition (Brandon, Dec 9: it cut through one), and
  // the mirror's arch stays under the tie beams (a rafter ran into it).
  const { ladder } = stable.loft;
  const [length, , partitionThick] = stable.stalls.partition;
  const ladderX = [ladder.x - ladder.width / 2 - 0.05, ladder.x + ladder.width / 2 + 0.05] as const;
  const ladderZ = [
    Math.min(ladder.foot, ladder.top) - 0.05,
    Math.max(ladder.foot, ladder.top) + 0.05,
  ] as const;
  for (const x of stallPartitions(stable.stalls)) {
    const acrossX = ladderX[0] < x + partitionThick / 2 && ladderX[1] > x - partitionThick / 2;
    const acrossZ =
      ladderZ[0] < stable.stalls.z + length / 2 && ladderZ[1] > stable.stalls.z - length / 2;
    if (acrossX && acrossZ) {
      issue(['stable', 'loft', 'ladder'], `It runs into the stall partition at x ${String(x)}`);
    }
  }
  if (ladderX[0] < -roomWidth / 2 || ladderX[1] > roomWidth / 2) {
    issue(['stable', 'loft', 'ladder', 'x'], 'The ladder is through a wall');
  }
  const { mirror } = stable;
  const span = (mirror.size[0] + mirror.frame) / 2;
  const archRadius = span / Math.sin(mirror.arch / 2);
  const archTop =
    my + glassHeight / 2 + mirror.frame + archRadius * (1 - Math.cos(mirror.arch / 2));
  if (archTop >= roomHeight - stable.rafters.size) {
    issue(['stable', 'mirror', 'arch'], 'The mirror reaches the tie beams');
  }
  // A true horseshoe: its band leaves an opening, and its arms rise over its round bottom.
  for (const [path, vent] of [
    [['stable', 'vent'], stable.vent],
    [['ranch', 'spots', 'stable', 'vent'], data.ranch.spots.stable.vent],
  ] as const) {
    if (vent.band * 2 >= vent.width * 0.8) issue([...path, 'band'], 'No opening inside the band');
    if (vent.height <= vent.width / 2 + vent.band) issue([...path, 'height'], 'No arms to it');
  }
  if (stable.vent.y - stable.vent.height / 2 <= roomHeight) {
    issue(['stable', 'vent', 'y'], 'The vent is up in the gable, over the eaves');
  }
  // The barn's doors fit its front, and swing into its doorway without poking out of it.
  const barn = data.ranch.spots.stable;
  const [doorWidth, doorHeight] = barn.doorway.size;
  if (doorWidth >= barn.size[0] - barn.trim * 2 || doorHeight >= barn.size[1]) {
    issue(['ranch', 'spots', 'stable', 'doorway', 'size'], 'The doorway is bigger than the barn');
  }
  if (barn.doorway.depth >= barn.size[2]) {
    issue(['ranch', 'spots', 'stable', 'doorway', 'depth'], 'Deeper than the barn');
  }
  if ((doorWidth / 2) * Math.sin(stable.door.openRad) > barn.doorway.depth) {
    issue(['stable', 'door', 'openRad'], 'An open door pokes out the back of the doorway');
  }
  if (stable.door.stepM <= data.walk.standGap) {
    issue(['stable', 'door', 'stepM'], 'Her step in reaches the doorway (past the stand gap)');
  }
  const { rear } = data.unicorn;
  if (rear.delayS + rear.seconds > swapS) {
    issue(['unicorn', 'rear'], 'Its rear-up is over before the swap');
  }
  if (swapS + levels.shimmer.sweepS > offerS) {
    issue(['levels', 'celebration', 'offerS'], 'The offer comes after a whole gleam from the swap');
  }
  // The card's camera looks from somewhere (not from the middle of what it frames), and its star
  // never covers the window in any frame (the reward's in the window).
  for (const [kind, focus] of Object.entries(levels.card.focus)) {
    if (Math.hypot(...focus.from) < 1e-6) {
      issue(['levels', 'card', 'focus', kind, 'from'], 'A direction to look from, not zero');
    }
  }
  const { framePx, star } = levels.card;
  for (const [name, look] of Object.entries(data.frames)) {
    const window = (look.windowPx * framePx) / look.size / 2;
    const [x, y] = star.at;
    const off = Math.hypot((x - 0.5) * framePx, (y - 0.5) * framePx) - star.px / 2;
    if (off < window) {
      issue(
        ['levels', 'card', 'star'],
        `Its star covers ${name}'s window by ${String(window - off)} px`,
      );
    }
  }
  // The page's tallest stack holds at least the level-up card's frame and the star poking over it
  // (else a phone on its side cuts its star off).
  const overStar = Math.max(0, star.px / 2 - star.at[1] * framePx);
  if (data.scene.page.tallPx < framePx + overStar) {
    issue(
      ['scene', 'page', 'tallPx'],
      `Shorter than the level-up card and its star (${String(framePx + overStar)} px)`,
    );
  }

  // Sideways (a phone on its side): the layouts are drawn for a screen `wide.shortPx` tall and
  // `wide.longPx` wide, so what's laid out from the data must fit one (else it runs off a real
  // phone): the level-up card's frame and star, and the naming card's window, name and ✓ beside
  // its block of names.
  const { wide, turnMe } = data.scene.page;
  if (wide.longPx < wide.shortPx * wide.aspect) {
    issue(['scene', 'page', 'wide', 'longPx'], 'Narrower than the narrowest screen laid out wide');
  }
  if (framePx + 2 * overStar > wide.shortPx) {
    issue(
      ['scene', 'page', 'wide', 'shortPx'],
      `Shorter than the level-up card and its star (${String(framePx + 2 * overStar)} px)`,
    );
  }
  const nameCard = data.naming.card;
  const nameRows = Math.ceil(data.naming.names.length / nameCard.columns.sideways);
  const namesTall = nameRows * nameCard.buttonPx + (nameRows - 1) * nameCard.gapPx;
  const namesWide =
    nameCard.columns.sideways * nameCard.buttonPx +
    (nameCard.columns.sideways - 1) * nameCard.gapPx;
  if (namesTall > wide.shortPx) {
    issue(
      ['naming', 'card', 'columns', 'sideways'],
      `${String(nameRows)} rows of names (${String(namesTall)} px) are taller than a phone on its side`,
    );
  }
  if (nameCard.sidewaysFramePx + namesWide > wide.longPx) {
    issue(
      ['naming', 'card', 'columns', 'sideways'],
      `Its window and names (${String(nameCard.sidewaysFramePx + namesWide)} px) are wider than a phone on its side`,
    );
  }
  if (nameCard.sidewaysFramePx + nameCard.keepPx > wide.shortPx) {
    issue(
      ['naming', 'card', 'sidewaysFramePx'],
      'Its window and ✓ are taller than a phone on its side',
    );
  }
  // A word lesson's pictures, in a column down the side.
  const { look: wordLook } = data.school.words;
  if (data.school.words.choices * wordLook.choicePx > wide.shortPx) {
    issue(
      ['school', 'words', 'look', 'choicePx'],
      'Its pictures in a column are taller than a phone on its side',
    );
  }
  // The barn (queue 10): the "who goes to rest?" card (its little barn over the portraits and
  // their names; upright, the ✗ under them too) and a resting one's 🪞 and ☀️ in a column down the
  // left under the tabs, on a phone on its side and held upright.
  const restCard = data.rest.card;
  const restTall = restCard.barnPx * 0.8 + restCard.framePx + restCard.labelPx * 1.3 + 2 * 16;
  if (restTall > wide.shortPx) {
    issue(
      ['rest', 'card', 'framePx'],
      `The card (${String(restTall)} px) is taller than a phone on its side`,
    );
  }
  if (restTall + restCard.closePx + 16 > data.scene.page.tallPx) {
    issue(['rest', 'card', 'closePx'], 'The card and its ✗ are taller than a phone held upright');
  }
  if (2 * restCard.framePx + restCard.gapPx + 28 + restCard.closePx > wide.longPx) {
    issue(['rest', 'card', 'framePx'], 'The portraits and ✗ are wider than a phone on its side');
  }
  const tabsTall = Math.max(...Object.values(data.frames).map((f) => f.size)) + 32;
  if (2 * data.rest.buttonPx + 12 + 16 + tabsTall > wide.shortPx) {
    issue(['rest', 'buttonPx'], '🪞 and ☀️ under the tabs are taller than a phone on its side');
  }
  // "Turn me" is for phones on their sides only: anything it could show on is laid out wide.
  if (turnMe.belowPx <= wide.shortPx) {
    issue(['scene', 'page', 'turnMe', 'belowPx'], 'No phone on its side is this short');
  }
  for (const key of ['dim'] as const) colour(turnMe[key], ['scene', 'page', 'turnMe', key]);
  for (const [part, key] of Object.entries(turnMe.colours)) {
    colour(key, ['scene', 'page', 'turnMe', 'colours', part]);
  }
  // A view never narrows past what it shows on a tall wide screen (its fit's `verticalDeg`): its
  // own `sidewaysDeg`, and any view's own in `camera.sideways`.
  const fits = { scene: data.scene.fit, school: data.school.room.fit, home: data.home.fit };
  for (const [name, fit] of Object.entries(fits)) {
    if (fit.sidewaysDeg > fit.verticalDeg) {
      const at = name === 'school' ? ['school', 'room', 'fit'] : [name, 'fit'];
      issue(
        [...at, 'sidewaysDeg'],
        'More than it shows up and down on a tall screen (verticalDeg)',
      );
    }
  }
  for (const [mode, own] of Object.entries(data.camera.sideways)) {
    const fit =
      mode === 'school'
        ? fits.school
        : mode === 'home' || mode === 'homeMirror'
          ? fits.home
          : fits.scene;
    if (own.deg !== undefined && own.deg > fit.verticalDeg) {
      issue(['camera', 'sideways', mode, 'deg'], 'More than its view shows on a tall screen');
    }
  }

  // Every colour named anywhere must be in the palette.
  for (const key of ['sky', 'ground', 'shadow'] as const) colour(data.scene[key], ['scene', key]);
  colour(data.scene.fog.colour, ['scene', 'fog', 'colour']);
  // The weather: its colours, its line, and a shower that fits between two.
  const sky = data.weather;
  for (const key of ['colour', 'sky', 'cloud', 'haze'] as const) {
    colour(sky.look[key], ['weather', 'look', key]);
  }
  if (sky.everyS[1] < sky.everyS[0]) issue(['weather', 'everyS'], 'Its most is under its least');
  if (sky.easeS * 2 > sky.rainS) issue(['weather', 'easeS'], 'Longer than half a shower');
  if (sky.sound.highHz <= sky.sound.lowHz)
    issue(['weather', 'sound'], 'Its top is under its bottom');
  if (sky.rainbow.sayAtS > sky.rainbow.fadeInS + sky.rainbow.holdS) {
    issue(['weather', 'rainbow', 'sayAtS'], 'After the rainbow has gone');
  }
  // The skyline: its colours and its trees' models.
  const { skyline } = data;
  colour(skyline.sky.high, ['skyline', 'sky', 'high']);
  colour(skyline.sky.horizon, ['skyline', 'sky', 'horizon']);
  colour(skyline.clouds.colours.top, ['skyline', 'clouds', 'colours', 'top']);
  colour(skyline.clouds.colours.under, ['skyline', 'clouds', 'colours', 'under']);
  for (const [index, hill] of skyline.hills.entries()) {
    colour(hill.colour, ['skyline', 'hills', index, 'colour']);
  }
  for (const [index, model] of skyline.treeline.models.entries()) {
    if (!data.ranch.nature.models.includes(model)) {
      issue(['skyline', 'treeline', 'models', index], `No model called "${model}"`);
    }
  }
  for (const [index, peak] of skyline.peaks.entries()) {
    colour(peak.colour, ['skyline', 'peaks', index, 'colour']);
    colour(peak.snow, ['skyline', 'peaks', index, 'snow']);
  }
  // No two peaks overlap across the sky: they're drawn at one depth, and where two overlapped
  // they'd flicker (which won a pixel would change from frame to frame).
  for (const [index, peak] of skyline.peaks.entries()) {
    for (const [other, next] of skyline.peaks.entries()) {
      if (other <= index) continue;
      const apart = Math.abs(((peak.bearingDeg - next.bearingDeg + 540) % 360) - 180);
      if (apart < (peak.widthDeg + next.widthDeg) / 2) {
        issue(['skyline', 'peaks', other, 'bearingDeg'], `Overlaps peak ${String(index)}`);
      }
    }
  }
  const { rainbow } = skyline;
  for (const [index, key] of rainbow.colours.entries()) {
    colour(key, ['skyline', 'rainbow', 'colours', index]);
  }
  // Past the clouds, so they pass in front of it.
  if (rainbow.distance <= skyline.clouds.distance[1] + skyline.clouds.size[1] / 2) {
    issue(['skyline', 'rainbow', 'distance'], 'Nearer than the clouds');
  }
  if (rainbow.width >= rainbow.radius) {
    issue(['skyline', 'rainbow', 'width'], 'Wider than its arc');
  }
  for (const key of ['distance', 'liftDeg', 'size', 'puffs'] as const) {
    if (skyline.clouds[key][1] < skyline.clouds[key][0]) {
      issue(['skyline', 'clouds', key], 'Its most is under its least');
    }
  }
  // The treeline stands outside where she walks and inside the ground's edge.
  const [treesX, treesZ] = skyline.treeline.at;
  const [acrossM, deepM] = skyline.treeline.radii;
  const treesOut = Math.hypot(treesX, treesZ) + Math.max(acrossM, deepM) + skyline.treeline.spread;
  if (treesOut >= data.scene.groundRadius) {
    issue(['skyline', 'treeline', 'radii'], "Past the ground's edge (scene.groundRadius)");
  }
  for (const [area, { at, radius }] of Object.entries(data.walk.areas)) {
    // Its nearest point to the area's middle is no nearer than its shorter radius, less how far
    // the middles are apart.
    const nearest =
      Math.min(acrossM, deepM) -
      Math.hypot(at[0] - treesX, at[1] - treesZ) -
      skyline.treeline.spread;
    if (nearest <= radius) {
      issue(['skyline', 'treeline', 'radii'], `Its trees reach where she walks (${area})`);
    }
  }
  // The model's materials take a part its traits colour, or a palette colour.
  const parts: readonly string[] = lookParts;
  for (const [material, key] of Object.entries(data.unicorn.materials)) {
    if (!parts.includes(key)) colour(key, ['unicorn', 'materials', material]);
  }
  for (const [hornName, look] of Object.entries(wardrobe.horns)) {
    if (look.kind === 'solid') colour(look.colour, ['wardrobe', 'horns', hornName, 'colour']);
  }
  for (const [shirtName, look] of Object.entries(wardrobe.shirts)) {
    colour(look.colour, ['wardrobe', 'shirts', shirtName, 'colour']);
    // A mark sewn on the front is one of the marks (the unicorns' drawings), in a palette colour;
    // her printed name's colour is one too.
    if (typeof look.patch === 'object' && 'text' in look.patch) {
      colour(look.patch.colour, ['wardrobe', 'shirts', shirtName, 'patch', 'colour']);
    } else if (typeof look.patch === 'object') {
      const at: Path = ['wardrobe', 'shirts', shirtName, 'patch'];
      known(
        Object.fromEntries(data.marks.map((m) => [m, true])),
        look.patch.mark,
        [...at, 'mark'],
        'mark',
      );
      colour(look.patch.colour, [...at, 'colour']);
      if (look.patch.accent !== undefined) colour(look.patch.accent, [...at, 'accent']);
    }
  }
  for (const [index, key] of data.hero.doll.rainbow.arcs.entries()) {
    colour(key, ['hero', 'doll', 'rainbow', 'arcs', index]);
  }

  // The ranch: every part's colour, and every model it sets down, must exist.
  const { ranch } = data;
  for (const [spot, place] of Object.entries(ranch.spots)) {
    if (!('colours' in place)) continue;
    for (const [part, key] of Object.entries(place.colours)) {
      colour(key, ['ranch', 'spots', spot, 'colours', part]);
    }
  }
  colour(ranch.paths.colour, ['ranch', 'paths', 'colour']);
  colour(ranch.paths.look.speckle.colour, ['ranch', 'paths', 'look', 'speckle', 'colour']);
  for (const [material, key] of Object.entries(ranch.nature.materials)) {
    colour(key, ['ranch', 'nature', 'materials', material]);
  }
  const models = Object.fromEntries(ranch.nature.models.map((model) => [model, true]));
  known(models, ranch.spots.field.fence.model, ['ranch', 'spots', 'field', 'fence'], 'model');
  for (const [index, item] of ranch.scenery.entries()) {
    known(models, item.model, ['ranch', 'scenery', index, 'model'], 'model');
  }
  if (data.scene.fog.far <= data.scene.fog.near) {
    issue(['scene', 'fog', 'far'], 'The fog must end farther away than it starts');
  }
  // A unicorn that wants her stands clear of her, and only follows once she's farther than that
  // (or it would set off again the moment it got there).
  const { near, far } = data.attention;
  if (near <= data.walk.unicorn.radius + data.walk.hero.radius) {
    issue(['attention', 'near'], `${near} m from her, it would stand on her`);
  }
  if (far <= near) issue(['attention', 'far'], 'It must follow from farther off than it stands');

  for (const [part, key] of Object.entries(ranch.plots.colours)) {
    colour(key, ['ranch', 'plots', 'colours', part]);
  }
  for (const [index, item] of ranch.spots.grove.trees.entries()) {
    known(models, item.model, ['ranch', 'spots', 'grove', 'trees', index, 'model'], 'model');
  }
  for (const model of Object.keys(ranch.nature.solid)) {
    known(models, model, ['ranch', 'nature', 'solid', model], 'model');
  }
  known(models, ranch.orchardFence.model, ['ranch', 'orchardFence', 'model'], 'model');
  // Her tree stands in one of the orchard's plots, and the plots are in the orchard.
  const { areas, lane } = data.walk;
  const inArea = (p: readonly [number, number], area: keyof typeof areas): boolean =>
    Math.hypot(p[0] - areas[area].at[0], p[1] - areas[area].at[1]) <= areas[area].radius;
  const [tx, tz] = ranch.spots.tree.at;
  if (!ranch.plots.at.some(([x, z]) => Math.hypot(x - tx, z - tz) < 1e-6)) {
    issue(['ranch', 'spots', 'tree', 'at'], `The tree (${tx}, ${tz}) isn't in a plot`);
  }
  for (const [index, plot] of ranch.plots.at.entries()) {
    if (!inArea(plot, 'orchard')) issue(['ranch', 'plots', 'at', index], 'Not in the orchard');
  }
  // Planting: each seed grows apples there are, none the red tree's, one tree of each (so each
  // needs a bare plot), and the looks it grows through come in order, from the start.
  const { planting } = data;
  const bare = ranch.plots.at.length - 1;
  for (const [index, seed] of planting.seeds.entries()) {
    known(data.apples, seed, ['planting', 'seeds', index], 'apple');
    if (seed === ranch.spots.tree.apple) {
      issue(['planting', 'seeds', index], `The red tree already grows ${seed} apples`);
    }
    if (planting.seeds.indexOf(seed) !== index) {
      issue(['planting', 'seeds', index], `${seed} is listed twice: one tree of each`);
    }
  }
  if (planting.seeds.length > bare) {
    issue(
      ['planting', 'seeds'],
      `${String(planting.seeds.length)} seeds, ${String(bare)} bare plots`,
    );
  }
  planting.stages.forEach((stage, index) => {
    const before = planting.stages[index - 1];
    if (index === 0 ? stage.from !== 0 : !before || stage.from <= before.from) {
      issue(['planting', 'stages', index, 'from'], 'The looks start at 0 and go up in order');
    }
  });
  const { plot } = data.scene;
  for (const [part, key] of Object.entries(plot.soil.colours)) {
    colour(key, ['scene', 'plot', 'soil', 'colours', part]);
  }
  colour(plot.sprout.colour, ['scene', 'plot', 'sprout', 'colour']);
  for (const [part, key] of Object.entries(plot.shovel.colours)) {
    colour(key, ['scene', 'plot', 'shovel', 'colours', part]);
  }
  // The hole, its heaps and the mound fit in the plot's bed (inside its edge), and the work
  // reaches the heaps; the smallest clod's no bigger than the biggest, the quickest no slower.
  const bed = Math.min(...ranch.plots.size) / 2;
  const heapsOut = plot.hole.radius * (1 + plot.heaps.width * 2);
  if (heapsOut > bed) issue(['scene', 'plot', 'heaps'], "The heaps spill past the plot's edge");
  if (plot.mound.radius > bed) issue(['scene', 'plot', 'mound', 'radius'], 'Past the edge');
  if (planting.cover.reach < plot.hole.radius * (1 + plot.heaps.width)) {
    issue(['planting', 'cover', 'reach'], "A push from the heaps wouldn't count");
  }
  // A stroke anywhere on the plot digs (Brandon, Dec 9), its corners too.
  if (planting.dig.reach < Math.hypot(...ranch.plots.size) / 2) {
    issue(['planting', 'dig', 'reach'], "Digging at the plot's corners wouldn't count");
  }
  if (plot.clods.size[0] > plot.clods.size[1]) issue(['scene', 'plot', 'clods', 'size'], 'Order');
  if (plot.clods.flightS[0] > plot.clods.flightS[1]) {
    issue(['scene', 'plot', 'clods', 'flightS'], 'Shortest first');
  }
  if (planting.roots > Math.min(...ranch.plots.size) / 2) {
    issue(['planting', 'roots'], "Water landing past the plot's edge would water it");
  }
  // The lane runs from the ranch to the orchard.
  const first = lane.points[0];
  const last = lane.points[lane.points.length - 1];
  if (first && !inArea(first, 'ranch')) {
    issue(['walk', 'lane', 'points', 0], "The lane's first point isn't on the ranch");
  }
  if (last && !inArea(last, 'orchard')) {
    issue(['walk', 'lane', 'points', lane.points.length - 1], "Its last isn't in the orchard");
  }

  // The unicorn's wander points are on the ranch (it stays there: never the orchard).
  for (const [index, [x, z]] of data.walk.wander.entries()) {
    if (!inArea([x, z], 'ranch')) {
      issue(
        ['walk', 'wander', index],
        `(${x}, ${z}) is past the ranch's edge (${areas.ranch.radius} m)`,
      );
    }
  }
  if (data.walk.unicorn.rest[1] < data.walk.unicorn.rest[0]) {
    issue(['walk', 'unicorn', 'rest'], 'The longest rest is shorter than the shortest');
  }
  // Looking for a place she fits round a tap, the first ring must be within the farthest.
  if (data.walk.route.step > data.walk.route.within) {
    issue(
      ['walk', 'route', 'step'],
      'Rings farther apart than the farthest one: none is looked at',
    );
  }
  // Checking she can get to a unicorn's side walks her there a frame at a time: no longer a step
  // than the game ever takes, for longer than one step.
  const { stepS, withinS } = data.care.reach;
  if (stepS > data.timing.maxStepS) {
    issue(
      ['care', 'reach', 'stepS'],
      `Longer than the game's longest step (${data.timing.maxStepS} s)`,
    );
  }
  if (withinS <= stepS) issue(['care', 'reach', 'withinS'], 'Not even one step');

  if (!data.unicorn.clips.includes(data.unicorn.hop.clip)) {
    issue(['unicorn', 'hop', 'clip'], `The hop clip ${data.unicorn.hop.clip} isn't in its clips`);
  }
  if (!data.unicorn.clips.includes(data.unicorn.gait.clip)) {
    issue(
      ['unicorn', 'gait', 'clip'],
      `The walk clip ${data.unicorn.gait.clip} isn't in its clips`,
    );
  }

  colour(data.scene.hearts.colour, ['scene', 'hearts', 'colour']);
  colour(data.scene.thought.colour, ['scene', 'thought', 'colour']);
  colour(data.scene.thought.drop, ['scene', 'thought', 'drop']);
  colour(data.scene.thought.hay, ['scene', 'thought', 'hay']);
  colour(data.scene.thought.twine, ['scene', 'thought', 'twine']);
  colour(data.scene.stream.colour, ['scene', 'stream', 'colour']);
  colour(data.scene.splash.colour, ['scene', 'splash', 'colour']);
  colour(data.scene.hay.puffs.colour, ['scene', 'hay', 'puffs', 'colour']);
  colour(data.scene.glow.colour, ['scene', 'glow', 'colour']);
  colour(data.scene.pause.dim, ['scene', 'pause', 'dim']);
  colour(data.scene.tree.thirsty.colour, ['scene', 'tree', 'thirsty', 'colour']);
  // The apple in her hand, and the tool tray.
  colour(data.scene.treat.stem, ['scene', 'treat', 'stem']);
  colour(data.scene.treat.leaf, ['scene', 'treat', 'leaf']);
  for (const [part, key] of Object.entries(data.scene.tray.colours)) {
    colour(key, ['scene', 'tray', 'colours', part]);
  }
  // Treats are a small boost to hunger (Brandon, Dec 8): a whole harvest mustn't fill it.
  const harvestFood = data.treats.food * data.orchard.harvest;
  if (harvestFood >= 1) {
    issue(
      ['treats', 'food'],
      `A harvest of ${String(data.orchard.harvest)} apples would fill its belly (hay fills it)`,
    );
  }
  const { row } = data.scene.tray;
  if (row.least > row.chip) {
    issue(['scene', 'tray', 'row', 'least'], 'Its apples shrink to fit, never grow');
  }
  if (data.treats.hearts.other > data.treats.hearts.favourite) {
    issue(['treats', 'hearts', 'other'], 'Its favourite apple gives the most hearts');
  }
  colour(data.scene.brush.back, ['scene', 'brush', 'back']);
  colour(data.scene.brush.bristles, ['scene', 'brush', 'bristles']);
  // The tree's apples: a band above and below its middle to grow in, and room between them.
  const { grow, apple } = data.scene.tree;
  if (grow.up[1] <= grow.up[0]) {
    issue(['scene', 'tree', 'grow', 'up'], 'Apples grow from a lower angle up to a higher one');
  }
  if (grow.apart < apple) {
    issue(['scene', 'tree', 'grow', 'apart'], 'Apples this close together would overlap');
  }
  // A whole forkful fits on the hay in the manger, `hay.inside` in from its edges.
  const [mangerLength, , mangerWidth] = data.ranch.spots.feed.size;
  const reach = data.hay.inside + data.scene.hay.forkful.size / 2;
  if (Math.min(mangerLength, mangerWidth) / 2 <= reach) {
    issue(['hay', 'inside'], 'A forkful this far in from its edges would not fit in the manger');
  }
  // Drinking shares its bend between the neck's bones: one share for each, adding up to all of it.
  const { share } = data.unicorn.drink;
  if (share.length !== data.unicorn.nuzzle.bones.length) {
    issue(['unicorn', 'drink', 'share'], 'Drinking needs one share for each neck bone');
  }
  if (Math.abs(share.reduce((a, b) => a + b, 0) - 1) > 1e-6) {
    issue(['unicorn', 'drink', 'share'], "Drinking's shares of the bend must add up to 1");
  }
  colour(data.unicorn.eyes.colour, ['unicorn', 'eyes', 'colour']);
  colour(data.camera.hand.nozzleColour, ['camera', 'hand', 'nozzleColour']);
  if (!parts.includes(data.unicorn.eyes.lid))
    colour(data.unicorn.eyes.lid, ['unicorn', 'eyes', 'lid']);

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

  // Every voice line has its own id (it's also its recording's file name).
  const ids = new Set<string>();
  for (const [index, line] of data.voice.lines.entries()) {
    if (ids.has(line.id)) issue(['voice', 'lines', index, 'id'], `Two lines called "${line.id}"`);
    ids.add(line.id);
  }
  // The hero's name only first or last in a line, set off by a comma (so a recorded name can be
  // spliced on), and no other blanks to fill in.
  // A story sum's line has its number, {n}, once, and its words for one apple; no other line has
  // either.
  // A words lesson's line has its word, {word}, once (asking her to spell it, or as she gets it),
  // or a letter's sound, {sound}, once (asking for a first sound, or a tile she touches); no other
  // line has either.
  const named = /^(\{name\}, [^{}]+|[^{}]+, \{name\}[.!?]?|[^{}]+)$/;
  const counted: readonly string[] = ['sumHave', 'sumMore', 'sumHungry'];
  const fills = [
    { fill: '{word}', on: ['askSpell', 'wordRight'], as: 'cat', what: 'word' },
    { fill: '{sound}', on: ['askSound', 'letterSound'], as: 'cuh', what: 'letter’s sound' },
  ] as const;
  for (const [index, line] of data.voice.lines.entries()) {
    const at: Path = ['voice', 'lines', index];
    const numbers = line.words.split('{n}').length - 1;
    let filled = line.words.replace('{n}', '3');
    for (const { fill, on, as, what } of fills) {
      const times = line.words.split(fill).length - 1;
      const says = (on as readonly string[]).includes(line.on);
      if (says && times !== 1)
        issue([...at, 'words'], `A ${line.on} line says its ${what}, ${fill}, once`);
      // Last (or all of it), so its recording splices on the end, as a name does.
      if (times > 0 && !new RegExp(`(^| )\\${fill.slice(0, -1)}\\}[.!?]?$`).test(line.words)) {
        issue([...at, 'words'], `${fill} ends the line, so its recording can be spliced on`);
      }
      if (!says && times > 0) issue([...at, 'words'], `Only ${on.join(' and ')} lines say ${fill}`);
      filled = filled.replace(fill, as);
    }
    if (line.subject !== undefined && !(lessonTriggers as readonly string[]).includes(line.on)) {
      issue([...at, 'subject'], 'Only a lesson’s lines are for one subject');
    }
    if (!named.test(filled)) {
      issue([...at, 'words'], 'Only {name}, first or last and set off by a comma, is filled in');
    }
    if (counted.includes(line.on)) {
      if (numbers !== 1) issue([...at, 'words'], 'A story sum’s line says its number, {n}, once');
      if (line.one === undefined) issue([...at, 'one'], 'No words for just one apple');
      else if (!named.test(line.one)) issue([...at, 'one'], 'Nothing to fill in, for one apple');
    } else if (numbers > 0 || line.one !== undefined) {
      issue([...at, 'words'], `Only a story sum’s line has a number in it, not one ${line.on}`);
    }
    if (line.likes !== undefined) known(treats, line.likes, [...at, 'likes'], 'treat');
    if (line.fed !== undefined) {
      known(treats, line.fed, [...at, 'fed'], 'treat');
      if (line.on !== 'treat') issue([...at, 'fed'], 'Only a treat line is about what she fed');
    }
    if (line.crop !== undefined) {
      known(data.crops, line.crop, [...at, 'crop'], 'crop');
      if (line.on !== 'cropReady') issue([...at, 'crop'], 'Only a crop-ready line is about a crop');
    }
    if (line.prize !== undefined) {
      if (line.on !== 'prize') issue([...at, 'prize'], 'Only a prize line is about a prize');
      // A fixed row's prize, any prize a random row could give (`everydayPrizes`), or their kind.
      const given = [
        ...data.stickers.prizes.map((p) => prizeKey(p.prize)),
        ...everydayPrizes(data).map(prizeKey),
      ];
      const kinds = [
        ...data.stickers.prizes.map((p) => p.prize.kind as string),
        ...data.stickers.prizesAfter.random,
      ];
      if (!given.includes(line.prize) && !kinds.includes(line.prize)) {
        issue([...at, 'prize'], `No sticker book row gives "${line.prize}"`);
      }
    }
    if (line.about !== undefined) {
      known(data.herd, line.about, [...at, 'about'], 'unicorn in the herd');
    }
  }
  // Each thing a unicorn asks for has lines, said by a unicorn; every unicorn has one to ask for
  // its favourite apple.
  const asks: readonly string[] = askTriggers;
  for (const [index, line] of data.voice.lines.entries()) {
    if (asks.includes(line.on) && line.who !== 'unicorn') {
      issue(['voice', 'lines', index, 'who'], `A unicorn asks when it's ${line.on}`);
    }
  }
  for (const trigger of askTriggers) {
    if (!data.voice.lines.some((line) => line.on === trigger)) {
      issue(['voice', 'lines'], `No line for a unicorn to say when it's ${trigger}`);
    }
  }
  for (const [who, traits] of Object.entries(data.herd)) {
    const asksForIt = data.voice.lines.some(
      (line) =>
        line.on === 'wantsApple' && (line.likes === undefined || line.likes === traits.favourite),
    );
    if (!asksForIt) {
      issue(['voice', 'lines'], `No line for ${who} to ask for its favourite, ${traits.favourite}`);
    }
  }
  // Every unicorn in the herd has its own voice, and no two sound the same.
  const { speech } = data.voice;
  const heard = new Map<string, string>();
  for (const who of Object.keys(data.herd)) {
    const own = speech.unicorns[who];
    if (!own) {
      issue(['voice', 'speech', 'unicorns'], `No voice for ${who}`);
      continue;
    }
    const base = speech.speakers.unicorn;
    const sound = `${String(own.pitch ?? base.pitch)} ${String(own.rate ?? base.rate)}`;
    const same = heard.get(sound);
    if (same !== undefined) {
      issue(['voice', 'speech', 'unicorns', who], `Sounds just like ${same} (pitch and rate)`);
    }
    heard.set(sound, who);
  }
  for (const who of Object.keys(speech.unicorns)) {
    known(data.herd, who, ['voice', 'speech', 'unicorns', who], 'unicorn in the herd');
  }

  // Naming: every name its own (id, name and picture), in a palette colour, said with a line of
  // its own said on a tap of a name; every such line is a name's; and Dad asks with a line said as
  // the card comes up.
  const { naming } = data;
  const lineCalled = (id: string): VoiceLine | undefined =>
    data.voice.lines.find((line) => line.id === id);
  for (const key of ['id', 'name', 'icon', 'line'] as const) {
    const seen = new Set<string>();
    for (const [index, choice] of naming.names.entries()) {
      if (seen.has(choice[key])) {
        issue(['naming', 'names', index, key], `Two names with the ${key} "${choice[key]}"`);
      }
      seen.add(choice[key]);
    }
  }
  for (const [index, choice] of naming.names.entries()) {
    const at = (...path: Path): Path => ['naming', 'names', index, ...path];
    colour(choice.colour, at('colour'));
    const line = lineCalled(choice.line);
    if (!line) issue(at('line'), `No voice line called "${choice.line}"`);
    else if (line.on !== 'name')
      issue(at('line'), `Its line "${choice.line}" isn't said on a name`);
  }
  for (const [index, line] of data.voice.lines.entries()) {
    if (line.on === 'name' && !naming.names.some((choice) => choice.line === line.id)) {
      issue(['voice', 'lines', index, 'id'], `No name is said with "${line.id}"`);
    }
  }
  const ask = lineCalled(naming.ask);
  if (!ask) issue(['naming', 'ask'], `No voice line called "${naming.ask}"`);
  else if (ask.on !== 'nameAsk')
    issue(['naming', 'ask'], `Its line "${naming.ask}" isn't said as the card comes up`);
  colour(naming.card.dim, ['naming', 'card', 'dim']);
  colour(naming.card.ink, ['naming', 'card', 'ink']);
  // The opening (queue 31): each of Dad's lines there and said on 'opening', and every such line
  // one of them. She starts outside the ranch and walks in through the gate (it's on her way),
  // stopping inside, where her unicorn grazes too; the gate waits for the camera's flight to land.
  const { opening } = data;
  for (const [key, id] of Object.entries(opening.lines)) {
    const line = lineCalled(id);
    if (!line) issue(['opening', 'lines', key], `No voice line called "${id}"`);
    else if (line.on !== 'opening') {
      issue(['opening', 'lines', key], `Its line "${id}" isn't said on 'opening'`);
    }
  }
  const openingLines = new Set(Object.values(opening.lines));
  for (const [index, line] of data.voice.lines.entries()) {
    if (line.on === 'opening' && !openingLines.has(line.id)) {
      issue(['voice', 'lines', index, 'id'], `The opening never says "${line.id}"`);
    }
  }
  const yard = data.walk.areas.ranch;
  const fromYard = (p: readonly [number, number]): number =>
    Math.hypot(p[0] - yard.at[0], p[1] - yard.at[1]);
  const way = opening.walk.points;
  const [start] = way;
  const stop = way[way.length - 1];
  if (start && fromYard(start) <= yard.radius) {
    issue(['opening', 'walk', 'points', 0], 'She starts on the ranch: start her outside the gate');
  }
  if (stop && fromYard(stop) > yard.radius - data.walk.hero.radius) {
    issue(['opening', 'walk', 'points', way.length - 1], 'She stops off the ranch');
  }
  if (fromYard(opening.unicorn.at) > yard.radius - data.walk.unicorn.radius) {
    issue(['opening', 'unicorn', 'at'], 'Her unicorn grazes off the ranch');
  }
  const gate = data.ranch.gate;
  const onWay = way.slice(1).some((b, i) => {
    const a = way[i];
    if (!a) return false;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(
      0,
      Math.min(1, ((gate.at[0] - a[0]) * dx + (gate.at[1] - a[1]) * dz) / (dx * dx + dz * dz)),
    );
    return Math.hypot(a[0] + dx * t - gate.at[0], a[1] + dz * t - gate.at[1]) < 0.05;
  });
  if (!onWay) issue(['opening', 'walk', 'points'], "The gate isn't on her way in");
  // Her stop is clear of the gate's swing, so it shuts behind her and never through her (Brandon,
  // Dec 13): beyond its leaf's reach round its hinge, her radius and `clearM` more.
  const swing = gateSwing(gate);
  const clear = swing.radius + data.walk.hero.radius + opening.gate.clearM;
  if (stop && Math.hypot(stop[0] - swing.hinge[0], stop[1] - swing.hinge[1]) < clear) {
    issue(
      ['opening', 'walk', 'points', way.length - 1],
      `She stops within the gate's swing: farther than ${clear.toFixed(2)} m from its hinge`,
    );
  }
  // She waits at the gate on the lane's side of it (it swings open into the yard, away from her),
  // clear of it by her radius and `clearM`, and it opens only once the camera's landed.
  const { wait, afterS } = opening.walk;
  const waitAt = way[wait];
  if (!waitAt || wait >= way.length - 1) {
    issue(['opening', 'walk', 'wait'], 'She waits at a point on her way in, before her stop');
  } else {
    const inward =
      (waitAt[0] - gate.at[0]) * Math.sin(gate.yaw) + (waitAt[1] - gate.at[1]) * Math.cos(gate.yaw);
    const needs = data.walk.hero.radius + opening.gate.clearM;
    if (inward > -needs) {
      issue(
        ['opening', 'walk', 'points', wait],
        `She waits too near the gate, or past it: ${needs.toFixed(2)} m out on the lane's side`,
      );
    }
    let upM = 0;
    for (let i = 1; i <= wait; i++) {
      const a = way[i - 1];
      const b = way[i];
      if (a && b) upM += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const opensS = afterS + upM / data.walk.hero.speed + opening.gate.waitS;
    if (opensS < data.title.play.flyS) {
      issue(
        ['opening', 'gate', 'waitS'],
        'The gate opens before the camera lands (title.play.flyS)',
      );
    }
  }
  if (opening.greet.ranchAfterS >= opening.greet.holdS) {
    issue(
      ['opening', 'greet', 'ranchAfterS'],
      "Its hello's second half comes after the pet's asked for",
    );
  }
  const { pop, inS, holdS, outS } = opening.surprise;
  const surprisedS = Math.max(inS + holdS + outS, pop.inS + pop.holdS + pop.outS);
  if (surprisedS > opening.greet.holdS) {
    issue(
      ['opening', 'surprise'],
      "Her surprise outlasts the hello (greet.holdS): it'd be cut off",
    );
  }
  colour(pop.fill, ['opening', 'surprise', 'pop', 'fill']);
  colour(pop.edge, ['opening', 'surprise', 'pop', 'edge']);
  if (opening.cue.nudged < opening.cue.strength) {
    issue(['opening', 'cue', 'nudged'], 'The cue glows fainter once she is nudged');
  }
  // First-time guides (queue 39): each need once in the order; each line there, said on 'guide'
  // (or the opening's, reused), and every 'guide' line used.
  const { guides } = data;
  if (new Set(guides.order).size !== guides.order.length) {
    issue(['guides', 'order'], 'A need is in the order twice');
  }
  const guideLines = new Set<string>();
  for (const [need, lines] of Object.entries(guides.lines)) {
    for (const [key, id] of Object.entries(lines)) {
      guideLines.add(id);
      const line = lineCalled(id);
      if (!line) issue(['guides', 'lines', need, key], `No voice line called "${id}"`);
      else if (line.on !== 'guide' && line.on !== 'opening') {
        issue(['guides', 'lines', need, key], `Its line "${id}" isn't said on 'guide'`);
      }
    }
  }
  // (And the places', queue 40: each part's line and nudge, and its praise.)
  const guideLine = (path: (string | number)[], id: string): void => {
    guideLines.add(id);
    const line = lineCalled(id);
    if (!line) issue(path, `No voice line called "${id}"`);
    else if (line.on !== 'guide') issue(path, `Its line "${id}" isn't said on 'guide'`);
  };
  for (const [place, guide] of Object.entries(guides.places)) {
    const at = ['guides', 'places', place];
    for (const [part, line] of Object.entries(guide.lines)) {
      guideLine([...at, 'lines', part, 'say'], line.say);
      if (line.nudge !== undefined) guideLine([...at, 'lines', part, 'nudge'], line.nudge);
    }
    if (guide.praise !== undefined) guideLine([...at, 'praise'], guide.praise);
  }
  for (const [building, line] of Object.entries(guides.invites.lines)) {
    const at = ['guides', 'invites', 'lines', building];
    guideLine([...at, 'say'], line.say);
    if (line.nudge !== undefined) guideLine([...at, 'nudge'], line.nudge);
  }
  // Each building once in the invites' order; a reminder comes after it's stopped glowing.
  const { invites } = guides;
  if (new Set(invites.order).size !== invites.order.length) {
    issue(['guides', 'invites', 'order'], 'A building is in the order twice');
  }
  if (invites.againS <= invites.showS) {
    issue(['guides', 'invites', 'againS'], 'Comes again before it has stopped glowing (showS)');
  }
  // A prize's ribbon line waits for its box to come.
  if (guides.places.prize.sayAfterS < data.stickers.feel.prizeAfterS) {
    issue(['guides', 'places', 'prize', 'sayAfterS'], 'Said before its box has come');
  }
  // A crop's first-ready guide is about a crop the greenhouse grows.
  for (const place of ['carrot', 'strawberry'] as const) {
    const { crop } = guides.places[place];
    if (!data.greenhouse.beds.some((bed) => bed.crop === crop) || !(crop in data.crops)) {
      issue(['guides', 'places', place, 'crop'], `No greenhouse bed grows "${crop}"`);
    }
  }
  for (const [index, line] of data.voice.lines.entries()) {
    if (line.on === 'guide' && !guideLines.has(line.id)) {
      issue(['voice', 'lines', index, 'id'], `No guide says "${line.id}"`);
    }
  }
  if (guides.hay.hunger < data.hay.hunger.hungry) {
    issue(['guides', 'hay', 'hunger'], 'Not hungry enough to want hay (hay.hunger.hungry)');
  }
  if (guides.brush.tangles < data.brush.tangles.messy) {
    issue(
      ['guides', 'brush', 'tangles'],
      'Not tangled enough to want brushing (brush.tangles.messy)',
    );
  }
  if (guides.cue.nudged < guides.cue.strength) {
    issue(['guides', 'cue', 'nudged'], 'The cue glows fainter once she is nudged');
  }
  colour(gate.colours.wood, ['ranch', 'gate', 'colours', 'wood']);
  colour(gate.colours.post, ['ranch', 'gate', 'colours', 'post']);
  if (!data.ranch.nature.models.includes(gate.fence.model)) {
    issue(['ranch', 'gate', 'fence', 'model'], `No nature model ${gate.fence.model}`);
  }
  // The "who goes to rest?" card: its colours, and Dad's line as it comes up.
  const { rest } = data;
  colour(rest.card.dim, ['rest', 'card', 'dim']);
  colour(rest.card.ink, ['rest', 'card', 'ink']);
  const restAsk = lineCalled(rest.ask);
  if (!restAsk) issue(['rest', 'ask'], `No voice line called "${rest.ask}"`);
  else if (restAsk.on !== 'restAsk') {
    issue(['rest', 'ask'], `Its line "${rest.ask}" isn't said as the card comes up`);
  }

  // The wedding: its colours, and each of its lines said on the right moment (Dad's as the picker
  // comes up; the owl's through the wedding).
  const { wedding } = data;
  const w = ['wedding'];
  colour(wedding.card.dim, [...w, 'card', 'dim']);
  colour(wedding.card.ink, [...w, 'card', 'ink']);
  colour(wedding.card.picked, [...w, 'card', 'picked']);
  for (const [i, key] of wedding.garland.colours.entries()) {
    colour(key, [...w, 'garland', 'colours', i]);
  }
  colour(wedding.garland.leafColour, [...w, 'garland', 'leafColour']);
  for (const burst of ['petals', 'hearts', 'pop'] as const) {
    colour(wedding[burst].colour, [...w, burst, 'colour']);
  }
  for (const [part, id] of Object.entries(wedding.lines)) {
    const line = lineCalled(id);
    const on = part === 'ask' ? 'weddingAsk' : 'wedding';
    if (!line) issue([...w, 'lines', part], `No voice line called "${id}"`);
    else if (line.on !== on) issue([...w, 'lines', part], `Its line "${id}" isn't said on ${on}`);
  }
  const { arch } = ranch.spots;
  for (const [i, key] of arch.flowers.entries()) {
    colour(key, ['ranch', 'spots', 'arch', 'flowers', i]);
  }
  if (
    wedding.places.couple <= arch.size[2] / 2 ||
    wedding.places.hero[1] <= wedding.places.couple
  ) {
    issue([...w, 'places'], 'The couple stand in front of the arch, and she in front of them');
  }
  // The owl officiates from behind the couple, and fits under the arch's top on his stump.
  if (wedding.places.stump >= wedding.places.couple) {
    issue([...w, 'places', 'stump'], 'The owl’s stump is behind the couple');
  }
  if (wedding.places.perch >= arch.size[1] - data.school.owl.radius * 2) {
    issue([...w, 'places', 'perch'], 'The owl on his stump fits under the arch’s top');
  }
  // Each beat brings them no further apart than they stood for the vows (they step in, then back),
  // and each step, and the rubbing, is over before its part of the wedding is.
  const { beats, nuzzle } = wedding;
  if ([beats.cheek.apart, beats.pop].some((d) => d > wedding.places.apart)) {
    issue(
      [...w, 'beats'],
      'The couple step in from where they stood for the vows, never out past it',
    );
  }
  if (Math.max(beats.stepS, beats.bornS) > data.wild.intro.seconds) {
    issue(
      [...w, 'beats'],
      "They've stepped apart, and their foal's popped up, before its card goes",
    );
  }
  if (nuzzle.afterS + nuzzle.rubs * nuzzle.rubS > wedding.nuzzleS) {
    issue([...w, 'nuzzle'], 'The rubbing is over before the nuzzle is');
  }
  // The garland's flowers are packed: nearer each other along it than they're wide, both waiting
  // as a ring and draped over the couple's necks (at its longest: an oval round both, their necks
  // `both` apart).
  const { garland } = wedding;
  const ring = 2 * Math.PI * garland.radius;
  const long = garland.both / 2 + garland.over;
  const draped = 2 * Math.PI * Math.sqrt((long * long + garland.wide * garland.wide) / 2);
  if (Math.max(ring, draped) / (garland.count * 2) > garland.flower * 2 * garland.small * 0.75) {
    issue([...w, 'garland', 'count'], 'Too few flowers to pack the garland with no gaps');
  }
  // The family photo (Brandon, Dec 11): the snap's colour, the photo's own colours, poses each
  // their own, and the name of each unicorn named in the herd said with a line of its own (else
  // its name under its photo would be silent), every such line a name's.
  colour(wedding.snap.flash, [...w, 'snap', 'flash']);
  if (wedding.snap.flashS >= wedding.snap.showS) {
    issue(
      [...w, 'snap', 'flashS'],
      'The flash is over while the photo shows, before it slides off',
    );
  }
  const { photos } = data;
  const ph = ['photos'];
  for (const [part, field, value] of [
    ['studio', 'sky', photos.studio.sky],
    ['studio', 'grass', photos.studio.grass],
    ['wall', 'frameColour', photos.wall.frameColour],
    ['wall', 'mat', photos.wall.mat],
    ['card', 'frame', photos.card.frame],
    ['card', 'mat', photos.card.mat],
    ['card', 'dim', photos.card.dim],
    ['card', 'ink', photos.card.ink],
  ] as const) {
    colour(value, [...ph, part, field]);
  }
  const poseIds = photos.poses.map((p) => p.id);
  if (new Set(poseIds).size !== poseIds.length) issue([...ph, 'poses'], 'Two poses with one id');
  for (const [look, traits] of Object.entries(data.herd)) {
    if (traits.name === undefined) continue;
    const id = photos.names[look];
    const line = id === undefined ? undefined : lineCalled(id);
    if (!line) issue([...ph, 'names', look], `No line says ${traits.name}'s name`);
    else if (line.on !== 'photoName') {
      issue([...ph, 'names', look], `Its line "${line.id}" isn't said under a photo`);
    }
  }
  for (const [index, line] of data.voice.lines.entries()) {
    if (line.on === 'photoName' && !Object.values(photos.names).includes(line.id)) {
      issue(['voice', 'lines', index, 'id'], `No unicorn's name is said with "${line.id}"`);
    }
  }
  // The photo opened big, in its frame, fits a phone on its side (its names beside it), and held
  // upright with the names under it; and the snap's photo too.
  const bigTall = photos.card.sidewaysPx / photos.picture.aspect + 2 * photos.card.framePx + 32;
  const uprightTall =
    photos.card.px / photos.picture.aspect + 2 * photos.card.framePx + photos.card.namePx * 3 + 32;
  if (
    uprightTall > data.scene.page.tallPx ||
    photos.card.px + 2 * photos.card.framePx + 16 > data.scene.page.shortPx
  ) {
    issue([...ph, 'card', 'px'], 'The photo opened big is bigger than a phone held upright');
  }
  if (bigTall > data.scene.page.wide.shortPx) {
    issue(
      [...ph, 'card', 'sidewaysPx'],
      `The photo opened big (${String(Math.round(bigTall))} px) is taller than a phone on its side`,
    );
  }
  if (wedding.snap.sidewaysCardPx / photos.picture.aspect + 48 > data.scene.page.wide.shortPx) {
    issue([...w, 'snap', 'sidewaysCardPx'], 'The snap’s photo is taller than a phone on its side');
  }
  // A foal beside its parent: closer in only where there's no room further out.
  if (data.foals.follow.tight > data.foals.follow.side) {
    issue(['foals', 'follow', 'tight'], 'Closer in than `side`, where there’s no room for that');
  }
  data.foals.follow.corner.buildings.forEach((spot, i) => {
    if (!(spotNames as readonly string[]).includes(spot)) {
      issue(['foals', 'follow', 'corner', 'buildings', i], `No spot "${spot}" on the ranch`);
    }
  });

  // Growing up: three sizes from the smallest, each bigger, a sensible switch, and Dad's line.
  const { foals } = data;
  const f = ['foals'];
  if (foals.growth.sizes[0] !== foals.small) {
    issue([...f, 'growth', 'sizes', 0], 'A foal starts at its small size (`foals.small`)');
  }
  for (const [i, size] of foals.growth.sizes.entries()) {
    if (i > 0 && size <= (foals.growth.sizes[i - 1] ?? 0)) {
      issue([...f, 'growth', 'sizes', i], 'Each size is bigger than the last');
    }
  }
  if (foals.switchS.min > foals.switchS.max) issue([...f, 'switchS'], 'min is more than max');
  const rainbowLine = lineCalled(data.weather.rainbow.line);
  if (!rainbowLine) {
    issue(['weather', 'rainbow', 'line'], `No voice line called "${data.weather.rainbow.line}"`);
  } else if (rainbowLine.on !== 'rainbow') {
    issue(['weather', 'rainbow', 'line'], "Its line isn't said on rainbow");
  }
  const grownLine = lineCalled(foals.growth.line);
  if (!grownLine) issue([...f, 'growth', 'line'], `No voice line called "${foals.growth.line}"`);
  else if (grownLine.on !== 'grownUp') {
    issue([...f, 'growth', 'line'], `Its line "${foals.growth.line}" isn't said on grownUp`);
  }

  // Each wild unicorn is in the herd (once), with its name and its lines, brought by an apple
  // there is; each apple brings it closer to the rail, and it lands in the yard.
  const { wild } = data;
  const { field } = ranch.spots;
  const lines = data.voice.lines;
  for (const [index, arrival] of wild.arrivals.entries()) {
    const at: Path = ['wild', 'arrivals', index];
    const { look } = arrival;
    known(data.herd, look, [...at, 'look'], 'unicorn in the herd');
    known(treats, arrival.brings, [...at, 'brings'], 'treat (an apple or a crop)');
    if (wild.arrivals.findIndex((other) => other.look === look) !== index) {
      issue([...at, 'look'], `${look} comes to the fence twice`);
    }
    const traits = data.herd[look];
    if (!traits) continue;
    // It comes with its own name (her introduction shows it); only hers are hers to name.
    if (traits.name === undefined)
      issue(['herd', look, 'name'], 'A wild unicorn comes with its name');
    if (look === data.unicorn.start) issue([...at, 'look'], 'Her first is hers from the start');
    // Dad says who's come, and that it's her friend now (each its own, by name).
    for (const on of ['wildArrives', 'joins'] as const) {
      const said = lines.some((line) => line.on === on && (line.about ?? look) === look);
      if (!said) issue(['voice', 'lines'], `No ${on} line for ${look}`);
    }
  }
  const { back } = wild.fence;
  if (back.near >= back.far) issue(['wild', 'fence', 'back'], 'Each apple brings it closer');
  if (back.far > field.size[1])
    issue(['wild', 'fence', 'back', 'far'], 'Past the field’s far side');
  const rail: [number, number] = [field.at[0] + wild.fence.along, field.at[1] - field.size[1] / 2];
  // At the fence where it's on the ranch (inside its edge), so Lara can reach it.
  const ranchArea = data.walk.areas.ranch;
  const across = Math.sqrt(Math.max(0, ranchArea.radius ** 2 - (rail[1] - ranchArea.at[1]) ** 2));
  if (Math.abs(rail[0] - ranchArea.at[0]) > across - data.walk.unicorn.radius) {
    issue(
      ['wild', 'fence', 'along'],
      'It waits at the fence where the ranch is, not past its edge',
    );
  }
  if (data.wild.intro.seconds < data.camera.swoopS * 2) {
    issue(
      ['wild', 'intro', 'seconds'],
      'Too short to swoop in and hold on her before swooping out',
    );
  }
  const card = data.wild.intro.card;
  // Her card's colours: its ink and gold, and each band's (and its dots').
  colour(card.ink, ['wild', 'intro', 'card', 'ink']);
  colour(card.gold, ['wild', 'intro', 'card', 'gold']);
  colour(card.glow.colour, ['wild', 'intro', 'card', 'glow', 'colour']);
  for (const [index, band] of card.bands.entries()) {
    const at: Path = ['wild', 'intro', 'card', 'bands', index];
    band.colours.forEach((key, i) => {
      colour(key, [...at, 'colours', i]);
    });
    if (band.dots) colour(band.dots.colour, [...at, 'dots', 'colour']);
  }
  // Her card is all in place (every band, after the camera's there) before its bands slide out.
  const allIn =
    data.camera.swoopS + Math.max(...card.bands.map((band) => band.delayS)) + card.slideS;
  if (allIn > data.wild.intro.seconds - card.outS) {
    issue(['wild', 'intro', 'card'], 'Its bands are still sliding in when they slide out');
  }
  if (wild.hop.watchS > wild.hop.waitS) {
    issue(['wild', 'hop', 'watchS'], 'She can only watch from the ranch for as long as it waits');
  }
  const land: [number, number] = [rail[0] + wild.hop.land[0], rail[1] - wild.hop.land[1]];
  if (!inArea(land, 'ranch') || wild.hop.land[1] <= data.walk.unicorn.radius) {
    issue(['wild', 'hop', 'land'], `(${land[0]}, ${land[1]}) isn't in the yard`);
  }

  // The owl's school: a line for every moment of a lesson, each said by the owl but the munching
  // (her unicorn's); the ladder's sums fit its bounds, and there are always enough numbers near an
  // answer for the buttons; every colour's in the palette.
  for (const trigger of lessonTriggers) {
    const lines = data.voice.lines.filter((line) => line.on === trigger);
    if (lines.length === 0) issue(['voice', 'lines'], `No line for the lesson's ${trigger}`);
    const who = trigger === 'sumMunch' ? 'unicorn' : 'owl';
    for (const line of lines) {
      if (line.who !== who) {
        const index = data.voice.lines.indexOf(line);
        issue(['voice', 'lines', index, 'who'], `The lesson's ${trigger} is said by the ${who}`);
      }
    }
  }
  // A lesson's moment said in more than one subject has a line for each subject that takes a turn
  // (a hello for words as well as sums).
  const { turns } = data.school;
  for (const trigger of lessonTriggers) {
    const lines = data.voice.lines.filter((line) => line.on === trigger);
    if (lines.every((line) => line.subject === undefined)) continue;
    for (const subject of new Set(turns)) {
      if (!lines.some((line) => line.subject === undefined || line.subject === subject)) {
        issue(['voice', 'lines'], `No ${trigger} line for a ${subject} lesson`);
      }
    }
  }
  // The tile she touches says its sound: one line for it, the owl's.
  const letterLines = data.voice.lines.filter((line) => line.on === 'letterSound');
  if (letterLines.length !== 1) issue(['voice', 'lines'], 'One line says a tile’s letter sound');
  for (const line of letterLines) {
    if (line.who !== 'owl') {
      issue(['voice', 'lines', data.voice.lines.indexOf(line), 'who'], 'The owl says the sounds');
    }
  }
  const { maths, words, room, owl } = data.school;
  const rungIds = new Set<string>();
  for (const [index, rung] of maths.ladder.entries()) {
    const at = (...path: Path): Path => ['school', 'maths', 'ladder', index, ...path];
    if (rungIds.has(rung.id)) issue(at('id'), `Two rungs called "${rung.id}"`);
    rungIds.add(rung.id);
    if (rung.most > maths.highest) {
      issue(at('most'), `More apples (${String(rung.most)}) than the buttons go up to`);
    }
    if (rung.kinds.includes('add') && rung.most < maths.fewest * 2) {
      issue(at('most'), `No adding sum fits in ${String(rung.most)} apples`);
    }
    if (rung.kinds.includes('take') && rung.most < maths.fewest + maths.fewestLeft) {
      issue(at('most'), `No take-away fits in ${String(rung.most)} apples`);
    }
  }
  if (maths.start >= maths.ladder.length) {
    issue(['school', 'maths', 'start'], 'She starts on a rung that isn’t on the ladder');
  }
  // Words: rung ids their own across both ladders (a test hook and the ?lesson link name them);
  // she starts on a rung there is; every word its own, plain letters each with its sound; words
  // kept apart are words there are; enough first letters for a first sound's choices, and enough
  // other letters for spelling's spare tiles; the pictures' folder under public/.
  for (const [index, rung] of words.ladder.entries()) {
    if (rungIds.has(rung.id)) {
      issue(['school', 'words', 'ladder', index, 'id'], `Two rungs called "${rung.id}"`);
    }
    rungIds.add(rung.id);
  }
  if (words.start >= words.ladder.length) {
    issue(['school', 'words', 'start'], 'She starts on a rung that isn’t on the ladder');
  }
  const wordSet = new Set<string>();
  const letters = new Set<string>();
  for (const [index, entry] of words.list.entries()) {
    const at = (...path: Path): Path => ['school', 'words', 'list', index, ...path];
    if (wordSet.has(entry.word)) issue(at('word'), `"${entry.word}" is listed twice`);
    wordSet.add(entry.word);
    if (!entry.word.endsWith(entry.family)) {
      issue(at('family'), `"${entry.word}" doesn't end in "${entry.family}"`);
    }
    for (const letter of entry.word) {
      letters.add(letter);
      if (!(letter in words.sounds)) issue(at('word'), `No sound for its "${letter}"`);
    }
  }
  for (const [index, entry] of words.list.entries()) {
    for (const [i, other] of entry.notWith.entries()) {
      const at: Path = ['school', 'words', 'list', index, 'notWith', i];
      if (!wordSet.has(other)) issue(at, `No word "${other}" in the list`);
      else if (!words.list.find((w) => w.word === other)?.notWith.includes(entry.word)) {
        issue(at, `"${other}" doesn't keep apart from "${entry.word}" too`);
      }
    }
  }
  const firsts = new Set(words.list.map((entry) => entry.word[0]));
  if (firsts.size < words.choices) {
    issue(
      ['school', 'words', 'list'],
      `Too few first letters for ${String(words.choices)} pictures`,
    );
  }
  if (words.list.length < words.choices + 2) {
    issue(['school', 'words', 'list'], `Too few words for ${String(words.choices)} pictures`);
  }
  for (const entry of words.list) {
    const others = [...letters].filter((letter) => !entry.word.includes(letter));
    if (others.length < words.spares) {
      issue(['school', 'words', 'spares'], `Too few other letters to spare beside "${entry.word}"`);
    }
  }
  // An answer at either end (0 or the highest) still has a button's worth of others near it.
  if (maths.near < maths.choices - 1) {
    issue(
      ['school', 'maths', 'near'],
      `Too few numbers near an answer for ${String(maths.choices)} buttons`,
    );
  }
  for (const [part, key] of Object.entries(room.colours))
    colour(key, ['school', 'room', 'colours', part]);
  for (const [part, key] of Object.entries(owl.colours))
    colour(key, ['school', 'owl', 'colours', part]);
  colour(room.background, ['school', 'room', 'background']);
  colour(room.bounce, ['school', 'room', 'bounce']);
  for (const [index, key] of data.school.star.look.sparkles.colours.entries()) {
    colour(key, ['school', 'star', 'look', 'sparkles', 'colours', index]);
  }
  for (const part of ['wall', 'floor', 'board', 'chalk', 'desk', 'deskTop', 'apple'] as const) {
    if (!(part in room.colours)) issue(['school', 'room', 'colours'], `No colour for its ${part}`);
  }
  for (const part of [
    'body',
    'rim',
    'belly',
    'marks',
    'face',
    'eye',
    'pupil',
    'beak',
    'mouth',
    'glasses',
    'tie',
    'feet',
  ] as const) {
    if (!(part in owl.colours)) issue(['school', 'owl', 'colours'], `No colour for his ${part}`);
  }
  // Built past the camera's reach from anywhere on the ranch's ground.
  const roomOff = Math.hypot(...room.at) - Math.hypot(room.size[0], room.size[2]) / 2;
  if (roomOff < data.scene.groundRadius + data.scene.fog.far + 10) {
    issue(['school', 'room', 'at'], 'Close enough to the ranch to be seen from it (or it from in)');
  }

  // The sticker book: every sticker's id its own; enough in the pool that the pick always has its
  // three even with a row all but full (none already in the row); every prize something there is
  // (a seed one planting grows), never what she starts in and never the same twice; every colour
  // in the palette.
  const { stickers } = data;
  const stickerIds = new Set<string>();
  for (const [index, sticker] of stickers.pool.entries()) {
    const at = (...path: Path): Path => ['stickers', 'pool', index, ...path];
    if (stickerIds.has(sticker.id)) issue(at('id'), `Two stickers called "${sticker.id}"`);
    stickerIds.add(sticker.id);
    colour(sticker.stand.colour, at('stand', 'colour'));
    if (sticker.art !== null && (sticker.art.startsWith('/') || sticker.art.includes('..'))) {
      issue(at('art'), `"${sticker.art}" isn't a path under public/`);
    }
  }
  if (stickers.pool.length < stickers.perRow - 1 + stickers.choices) {
    issue(
      ['stickers', 'pool'],
      `${String(stickers.pool.length)} stickers can't always offer ${String(stickers.choices)} ` +
        `with ${String(stickers.perRow - 1)} already in the row`,
    );
  }
  const prizesSeen = new Set<string>();
  const rowsSeen = new Set<number>();
  for (const [index, { row, prize }] of stickers.prizes.entries()) {
    const at = (...path: Path): Path => ['stickers', 'prizes', index, 'prize', ...path];
    if (rowsSeen.has(row)) issue(['stickers', 'prizes', index, 'row'], `Row ${String(row)} twice`);
    rowsSeen.add(row);
    const key = prizeKey(prize);
    if (prizesSeen.has(key)) issue(at(), `The prize "${key}" is given twice`);
    prizesSeen.add(key);
    if (prize.kind === 'seed') {
      known(data.apples, prize.apple, at('apple'), 'apple');
      // Hers to plant: one of the orchard's seeds.
      if (!data.planting.seeds.includes(prize.apple)) {
        issue(at('apple'), `There's no planting a ${prize.apple} seed (planting.seeds)`);
      }
    }
    if (prize.kind === 'crop') {
      known(data.crops, prize.crop, at('crop'), 'crop');
      // Hers to plant: a bed of it with a seed basket for the bench, and Dad's line to say so.
      const bed = data.greenhouse.beds.find((b) => b.crop === prize.crop);
      if (bed?.seeds === undefined) {
        issue(at('crop'), `No greenhouse bed of ${prize.crop} with a seed basket to win`);
      }
    }
    if (prize.kind === 'hair') {
      known(wardrobe.hair, prize.hair, at('hair'), 'hairstyle');
      if (prize.hair === data.hero.hair) issue(at('hair'), 'She starts with that hair style');
    }
    if (prize.kind === 'umbrella') {
      known(wardrobe.umbrellas, prize.umbrella, at('umbrella'), 'umbrella');
      if (wardrobe.starters.umbrellas.includes(prize.umbrella)) {
        issue(at('umbrella'), 'She starts with that umbrella');
      }
    }
    if (prize.kind === 'shirt') {
      known(wardrobe.shirts, prize.shirt, at('shirt'), 'shirt');
      if (prize.shirt === data.hero.shirt) issue(at('shirt'), 'She starts in that shirt');
    }
    // Dad names every prize as it comes out of its box (queue 42): a line for it, or its kind.
    const named = data.voice.lines.some(
      (l) => l.on === 'prize' && (l.prize === key || l.prize === prize.kind),
    );
    if (!named) issue(at(), `No prize line for ${key} (or its kind)`);
  }
  // The random prizes after them (`prizesAfter`): each kind once, and a line of Dad's for the kind
  // (one that comes up can't have a line of its own).
  const randomKinds = new Set<string>();
  for (const [index, kind] of stickers.prizesAfter.random.entries()) {
    const at: Path = ['stickers', 'prizesAfter', 'random', index];
    if (randomKinds.has(kind)) issue(at, `"${kind}" is listed twice`);
    randomKinds.add(kind);
    if (!data.voice.lines.some((l) => l.on === 'prize' && l.prize === kind)) {
      issue(at, `No prize line for ${kind} (a "${kind}" prize line, whichever one comes up)`);
    }
  }
  // Every seed basket on the greenhouse's bench is a prize (queue 41: the bench starts bare, so a
  // crop no row gives could never be planted).
  for (const [index, bed] of data.greenhouse.beds.entries()) {
    if (bed.seeds === undefined) continue;
    if (!prizesSeen.has(`crop:${bed.crop}`)) {
      issue(['greenhouse', 'beds', index, 'crop'], `No sticker book row gives ${bed.crop} seeds`);
    }
  }
  // Unboxing (queue 42): the box opens in order (the ribbon off, the lid, the sides, the prize
  // rising), Dad names it once it's up, and the ✓ comes after.
  const { unbox } = stickers;
  const unboxAt = (...path: Path): Path => ['stickers', 'unbox', ...path];
  // (The ribbon comes off before the box opens: Brandon, Dec 14, "the ribbon unties, each edge of
  // the box falls open".)
  if (unbox.bandsAtS + unbox.bandsS > unbox.lidAtS) {
    issue(unboxAt('lidAtS'), 'The lid pops before the ribbon is off');
  }
  if (unbox.lidAtS > unbox.sidesAtS) {
    issue(unboxAt('sidesAtS'), 'The sides fall before the lid pops');
  }
  // Its loose end lies along the band down the box's front (round 2: the knot where the bands
  // cross, the end on top of its band), never off its edge.
  const halfBand = (unbox.size.across * 0.18) / 2;
  if (Math.abs(unbox.end.across) > halfBand) {
    issue(unboxAt('end', 'across'), 'Not along the band down the box’s front');
  }
  if (unbox.sidesAtS > unbox.riseAtS) issue(unboxAt('riseAtS'), 'It rises before the sides fall');
  if (unbox.sayAfterS < unbox.riseAtS) issue(unboxAt('sayAfterS'), 'Named before it rises');
  if (unbox.takeAtS < unbox.riseAtS + unbox.riseS) {
    issue(unboxAt('takeAtS'), 'The ✓ comes before the prize has risen');
  }
  for (const [part, key] of Object.entries(stickers.look.colours)) {
    colour(key, ['stickers', 'look', 'colours', part]);
  }

  // The title (queue 30): its frame's real, the loading bar's shares fill it exactly, each band
  // runs low to high (and under what a phone hears), and a kick's sizes are in order.
  const { title } = data;
  known(data.frames, title.logo.frame, ['title', 'logo', 'frame'], 'frame');
  for (const [part, key] of Object.entries(title.colours)) colour(key, ['title', 'colours', part]);
  const shares = Object.values(title.loading.shares).reduce((sum, v) => sum + v, 0);
  if (Math.abs(shares - 1) > 1e-6) {
    issue(['title', 'loading', 'shares'], `The bar's shares add up to ${String(shares)}, not 1`);
  }
  for (const band of ['kick', 'sparkle'] as const) {
    const [low, high] = title.beat[band].band;
    if (low >= high)
      issue(['title', 'beat', band, 'band'], `${String(low)} Hz isn't below ${String(high)} Hz`);
    if (high > 20000) issue(['title', 'beat', band, 'band'], 'Past 20 kHz: nothing to hear there');
  }
  const { spring } = title.beat;
  if (spring.least > spring.most || spring.most > spring.cap) {
    issue(['title', 'beat', 'spring'], 'least ≤ most ≤ cap, please');
  }
  const stopIds = title.tour.stops.map((stop) => stop.id);
  if (new Set(stopIds).size !== stopIds.length) {
    issue(['title', 'tour', 'stops'], `Two tour stops share a name (${stopIds.join(', ')})`);
  }

  // The playtest log: a menu pattern that's hard to hit by accident, a frame-rate screen for every
  // camera view (following her, it's the ranch or the orchard), and tour passes that each draw
  // at a pixel ratio the game would.
  const { logs } = data;
  for (const problem of gestureProblems(logs.gesture)) issue(['logs', 'gesture'], problem);
  for (const mode of cameraModes) {
    if (mode !== 'follow' && !(screens as readonly string[]).includes(mode)) {
      issue(['logs'], `No frame-rate screen for the camera's ${mode} view (logs.ts screens)`);
    }
  }
  const passIds = logs.perf.passes.map((pass) => pass.id);
  if (new Set(passIds).size !== passIds.length)
    issue(['logs', 'perf', 'passes'], 'Pass ids repeat');
  for (const [i, pass] of logs.perf.passes.entries()) {
    if (pass.pixelRatioCap !== null && pass.pixelRatioCap > data.scene.maxPixelRatio) {
      issue(
        ['logs', 'perf', 'passes', i, 'pixelRatioCap'],
        `Over the game's own cap (scene.maxPixelRatio ${String(data.scene.maxPixelRatio)})`,
      );
    }
  }
  if (logs.recorder.minS > logs.recorder.sampleS) {
    issue(['logs', 'recorder', 'minS'], "A sample can't need more than sampleS");
  }
  // Every voice that records has an AI voice too (npm run voice:ai says all of them).
  for (const id of [...speakers, ...data.voice.recordings.cast]) {
    if (!(id in data.recorder.ai.cast)) {
      issue(['recorder', 'ai', 'cast'], `No AI voice for ${id}`);
    }
  }
  for (const [id, cut] of Object.entries(data.recorder.ai.sampled)) {
    if (cut.endS <= cut.startS) {
      issue(['recorder', 'ai', 'sampled', id, 'endS'], 'Ends before it starts');
    }
  }

  // The horn roots on the forehead, behind where the face's line is measured to.
  const { horn } = data.unicorn;
  if (horn.face <= horn.at) {
    issue(['unicorn', 'horn', 'face'], `face (${horn.face}) must be past at (${horn.at})`);
  }

  // Sounds: every sample a sound names is one there is, wherever it's named (a stand-in's
  // `sample` anywhere in the data, the moments', the loops', the hooves').
  const { samples } = data.sounds;
  const sampled = (name: string, path: Path): void => {
    if (!(name in samples)) issue(path, `No sound "${name}" in sounds.samples`);
  };
  const walk = (value: unknown, path: Path): void => {
    if (Array.isArray(value)) {
      value.forEach((item, i) => {
        walk(item, [...path, i]);
      });
    } else if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        if (key === 'sample' && typeof inner === 'string' && path[0] !== 'sounds') {
          sampled(inner, [...path, key]);
        } else walk(inner, [...path, key]);
      }
    }
  };
  walk(data, []);
  for (const [moment, name] of Object.entries(data.sounds.on))
    sampled(name, ['sounds', 'on', moment]);
  for (const key of ['overflow', 'pour', 'start'] as const) {
    sampled(data.sounds.loops[key], ['sounds', 'loops', key]);
  }
  for (const [on, name] of Object.entries(data.sounds.loops.hose)) {
    sampled(name, ['sounds', 'loops', 'hose', on]);
  }
  // The trough's water rises in pitch as it fills, never falls.
  const { filling } = data.sounds.loops;
  if (filling.to < filling.from) {
    issue(['sounds', 'loops', 'filling', 'to'], 'The water rises in pitch as the trough fills');
  }
  sampled(data.sounds.hooves.sample, ['sounds', 'hooves', 'sample']);
  // The whinny (queue 45): its sound there is; she comes up within `nearM` from further than
  // `farM`; its gaps in order; every unicorn in the herd has its own pitch (no two the same), and
  // only unicorns in the herd.
  const { whinny } = data.sounds;
  sampled(whinny.sample, ['sounds', 'whinny', 'sample']);
  if (whinny.farM <= whinny.nearM) {
    issue(
      ['sounds', 'whinny', 'farM'],
      `farM (${whinny.farM}) must be past nearM (${whinny.nearM})`,
    );
  }
  if (whinny.everyS.max < whinny.everyS.min) {
    issue(['sounds', 'whinny', 'everyS', 'max'], 'max must be at least min');
  }
  const pitches = new Map<number, string>();
  for (const who of Object.keys(data.herd)) {
    const pitch = whinny.pitch[who];
    if (pitch === undefined) {
      issue(['sounds', 'whinny', 'pitch', who], `No whinny pitch for ${who}`);
      continue;
    }
    const same = pitches.get(pitch);
    if (same) issue(['sounds', 'whinny', 'pitch', who], `${who} whinnies at ${same}'s pitch`);
    pitches.set(pitch, who);
  }
  for (const who of Object.keys(whinny.pitch)) {
    if (!(who in data.herd)) issue(['sounds', 'whinny', 'pitch', who], `No ${who} in the herd`);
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
