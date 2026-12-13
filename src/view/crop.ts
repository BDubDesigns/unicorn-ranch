import * as THREE from 'three';
import type { Crop, GameData } from '../data';
import { carrotLeaves, carrotModel } from './carrot';
import type { Materials } from './materials';
import { Parts } from './parts';
import { berryStalk, strawberryModel, strawberryPlant } from './strawberry';

/**
 * A crop as drawn, whatever it is (queue 35: carrots and strawberries): the one thing picked off it
 * (a whole carrot, one berry), and a spot's drawing through its stages. A new crop's model is one
 * more case in each.
 */

/**
 * What's picked off a crop, `size` m long: a carrot (its leaves `leaves` m tall), or a strawberry.
 * The same model in her hand, flying to her basket and in it.
 */
export function pickedModel(
  crop: Crop,
  size: number,
  materials: Materials,
  leaves = size * 0.9,
): THREE.Group {
  if (crop.model === 'strawberry') return strawberryModel(size * 0.62, crop, materials);
  return carrotModel(size, crop, materials, leaves);
}

/**
 * A spot's drawing through a crop's life: a group for each of its stages (by id: `sprout`, its
 * leaves, a strawberry's `flowers`, and `ready`), and the `fruit` that's picked off it when ready
 * (a carrot: the ready carrot itself; a strawberry jar: its berries, each on its own). `fruitAt` is
 * where each fruit rests in its parent (a stage's group, or a pocket's plant in it). A stage the
 * model has no drawing of shows the one before it. A strawberry jar's stage groups hold a plant
 * for its top and one for each pocket, each its own child (so each pops in from where it grows).
 */
export interface CropDrawing {
  stages: Map<string, THREE.Group>;
  fruit: THREE.Group[];
  fruitAt: THREE.Vector3[];
}

/**
 * Where a strawberry jar's plants grow, from its spot's middle on its soil: its lip's edge (how far
 * out from the middle and up from the soil), and each pocket's plant (where, facing `turn` radians
 * round from the camera, its rim `rim` m out from the plant).
 */
export interface CropMount {
  lip: { out: number; up: number };
  /** Its pockets on the other sides, and the top plant's berry with them. */
  mirrored: boolean;
  pockets: { at: THREE.Vector3; turn: number; rim: number }[];
}

export function cropDrawing(
  crop: Crop,
  data: GameData,
  materials: Materials,
  mount: CropMount | null = null,
): CropDrawing {
  const { plant } = data.greenhouse;
  const stages = new Map<string, THREE.Group>();
  if (crop.model === 'strawberry') return strawberryDrawing(crop, data, materials, mount);
  stages.set(
    'sprout',
    carrotLeaves(plant.ready * plant.sprout, crop.colours.leaf, crop.colours.light, materials, 2),
  );
  stages.set(
    'leaves',
    carrotLeaves(plant.ready * plant.leaves, crop.colours.leaf, crop.colours.light, materials),
  );
  const carrot = carrotModel(plant.carrot, crop, materials, plant.ready);
  const ready = new THREE.Group();
  ready.add(carrot);
  stages.set('ready', ready);
  return { stages, fruit: [carrot], fruitAt: [new THREE.Vector3(0, plant.carrot * 0.25, 0)] };
}

/**
 * Strawberries (Brandon, Dec 13: "the side pockets would have strawberries? One on each side and
 * one on top"): a plant in the jar's top and a smaller one in each pocket, growing together through
 * their stages; ripe, each has a berry hanging on a thin stalk (the top plant's the rest of
 * `picks`), the top one's over the jar's lip `bush.topDeg` round from facing the camera, each
 * pocket's out over its rim. Berries in order: the top plant's, then each pocket's.
 */
function strawberryDrawing(
  crop: Crop,
  data: GameData,
  materials: Materials,
  mount: CropMount | null,
): CropDrawing {
  const { bush } = data.greenhouse.plant;
  const pockets = mount?.pockets ?? [];
  const small = bush.size * bush.pocket;
  // A pocket's plant fans out of its pocket, never back into the jar.
  const fan = 1.25;
  const looks: [string, { top: number; pocket: number; leaves?: number; flowers?: number }][] = [
    ['sprout', { top: 0.42, pocket: 0.45, leaves: 2 }],
    ['leaves', { top: 0.85, pocket: 0.85 }],
    ['flowers', { top: 1, pocket: 1, flowers: 2 }],
    ['ready', { top: 1, pocket: 1 }],
  ];
  const stages = new Map<string, THREE.Group>();
  const clumps = new Map<string, THREE.Group[]>();
  for (const [id, look] of looks) {
    const stage = new THREE.Group();
    const top = strawberryPlant(bush.size * look.top, crop, bush, materials, {
      ...(look.leaves === undefined ? {} : { leaves: look.leaves }),
      ...(look.flowers === undefined ? {} : { flowers: look.flowers }),
    });
    stage.add(top);
    const all = [top];
    for (const pocket of pockets) {
      const own = strawberryPlant(small * look.pocket, crop, bush, materials, {
        leaves: look.leaves ?? Math.max(2, bush.leaves - 2),
        fan,
        ...(look.flowers === undefined ? {} : { flowers: 1 }),
      });
      own.position.copy(pocket.at);
      own.rotation.y = pocket.turn;
      stage.add(own);
      all.push(own);
    }
    stages.set(id, stage);
    clumps.set(id, all);
  }
  // The ripe berries, each on a stalk from its plant's crown (the stalk goes with it when picked).
  const ripe = clumps.get('ready') ?? [];
  const fruit: THREE.Group[] = [];
  const fruitAt: THREE.Vector3[] = [];
  const hang = (parent: THREE.Group, at: THREE.Vector3, turn: number, crown: number): void => {
    const berry = strawberryModel(bush.berry, crop, materials);
    berry.position.copy(at);
    // Hanging, lolling out the way it hangs, so its red face shows from above.
    berry.rotation.order = 'YXZ';
    berry.rotation.set(-bush.lollDeg * (Math.PI / 180), turn, 0);
    berry.updateMatrix();
    const toLocal = berry.matrix.clone().invert();
    const from = new THREE.Vector3(0, crown, 0).applyMatrix4(toLocal);
    const stalk = new Parts().add(
      berryStalk(from, new THREE.Vector3(0, bush.berry * 0.1, 0), bush.berry * 0.035, 0.35),
      crop.colours.leaf,
    );
    for (const mesh of stalk.merge(materials)) {
      mesh.raycast = () => undefined;
      berry.add(mesh);
    }
    parent.add(berry);
    fruit.push(berry);
    fruitAt.push(at.clone());
  };
  const topPlant = ripe[0];
  const onTop = Math.max(0, crop.picks - pockets.length);
  const lip = mount?.lip ?? { out: bush.size * 0.35, up: bush.berry * 0.6 };
  for (let i = 0; topPlant && i < onTop; i++) {
    const deg = bush.topDeg + (i - (onTop - 1) / 2) * 50;
    const turn = ((mount?.mirrored ? -deg : deg) * Math.PI) / 180;
    const out = lip.out + bush.berry * 0.3;
    const at = new THREE.Vector3(Math.sin(turn) * out, lip.up, Math.cos(turn) * out);
    hang(topPlant, at, turn, bush.stem * 0.3);
  }
  for (const [i, pocket] of pockets.entries()) {
    const own = ripe[i + 1];
    if (!own) continue;
    // Out over its rim, in the pocket plant's own frame (+z out of the pocket).
    const at = new THREE.Vector3(0, bush.berry * 0.15, pocket.rim + bush.berry * 0.25);
    hang(own, at, 0, bush.stem * bush.pocket * 0.3);
  }
  return { stages, fruit, fruitAt };
}
