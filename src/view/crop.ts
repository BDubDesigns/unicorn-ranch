import * as THREE from 'three';
import type { Crop, GameData } from '../data';
import { carrotLeaves, carrotModel } from './carrot';
import type { Materials } from './materials';
import { berrySpots, strawberryBush, strawberryModel } from './strawberry';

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
 * (a carrot: the ready carrot itself; a bush: its berries, each on its own). `fruitAt` is where
 * each fruit sits from the spot's middle on the soil. A stage the model has no drawing of shows the
 * one before it.
 */
export interface CropDrawing {
  stages: Map<string, THREE.Group>;
  fruit: THREE.Group[];
  fruitAt: THREE.Vector3[];
}

export function cropDrawing(crop: Crop, data: GameData, materials: Materials): CropDrawing {
  const { plant } = data.greenhouse;
  const stages = new Map<string, THREE.Group>();
  if (crop.model === 'strawberry') {
    const { bush } = plant;
    stages.set('sprout', strawberryBush(bush.size * 0.4, crop, bush, materials, { leaves: 2 }));
    stages.set('leaves', strawberryBush(bush.size * 0.85, crop, bush, materials));
    stages.set('flowers', strawberryBush(bush.size, crop, bush, materials, { flowers: true }));
    const ready = strawberryBush(bush.size, crop, bush, materials);
    const fruitAt = berrySpots(crop.picks, bush).map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const fruit = fruitAt.map((at) => {
      const berry = strawberryModel(bush.berry, crop, materials);
      berry.position.copy(at);
      // Lolling out from the bush, its tip toward the camera, so its red face shows from above.
      berry.rotation.order = 'YXZ';
      berry.rotation.set(-bush.lollDeg * (Math.PI / 180), Math.atan2(-at.x, at.z), 0);
      ready.add(berry);
      return berry;
    });
    stages.set('ready', ready);
    return { stages, fruit, fruitAt };
  }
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
