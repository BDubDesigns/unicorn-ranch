import * as THREE from 'three';
import type { Thought } from '../core/mood';
import type { Point } from '../core/walk';
import type { GameData } from '../data';
import type { Materials } from './materials';
import { Pops } from './pops';
import { Portrait } from './portrait';
import { Stage } from './stage';
import { blobShadow } from './shadow';
import { ThoughtBubble } from './thought';
import { SparkleTrail } from './trail';
import type { Unicorn } from './unicorn';

/** Someone on the ranch as drawn: their model and soft shadow, turning smoothly to their heading. */
export class Character {
  #heading: number | undefined;

  constructor(readonly root: THREE.Object3D) {}

  /**
   * Stands them where the state says (`lift` m off the ground: hopping a fence); returns how far
   * they moved over the ground (m).
   */
  place(at: Point, heading: number, dtS: number, lift = 0): number {
    const moved = Math.hypot(at[0] - this.root.position.x, at[1] - this.root.position.z);
    this.root.position.set(at[0], lift, at[1]);
    // Turn the short way round, quickly but not in one frame.
    const current = this.#heading ?? heading;
    const turn = Math.atan2(Math.sin(heading - current), Math.cos(heading - current));
    this.#heading = current + turn * Math.min(1, dtS * 10);
    this.root.rotation.y = this.#heading;
    return moved;
  }
}

/**
 * One unicorn as drawn on the ranch: its model, standing and turning where the state says, its
 * shadow, its thought bubble, its sparkles (bursts in its own colour: petting it full of love, and
 * brushing it smooth; wisps of hair brushing it while it's tangled; a rainbow's for its rainbow horn; the trail of them it wears from level 2), its live
 * portrait for its tab, and the bigger one for its level-up card.
 * Each of the (at most two) unicorns out has one, and so does a wild one at the fence (the same one,
 * once it joins: it's the same unicorn).
 */
export class Figure {
  readonly body: Character;
  readonly bubble: ThoughtBubble;
  readonly sparkles: Pops;
  /** A burst in rainbow colours (going up to the level that gives the rainbow horn). */
  readonly rainbow: Pops;
  /** The sparkles it wears from level 2, drifting off it all the time. */
  readonly trail: SparkleTrail;
  /** The sparkles brushing it throws once it's smooth (its own colour too), and its shimmer brushed full. */
  readonly brushed: Pops;
  /** The wisps of hair brushing it throws while it's tangled (its coat's or its mane's colour). */
  readonly tufts: Pops;
  readonly portrait: Portrait;
  /** Its level-up card's view of it, framed on the new thing. */
  readonly stage: Stage;
  /** How long (s) its needs have lasted, for the bubble's turns (-1 while it needs nothing). */
  needS = -1;
  /** What its thought bubble shows now. */
  thinking: Thought | null = null;
  /** Its pace as last drawn: when it rises, it's setting off to meet her. */
  pace = 1;

  /**
   * `layer`: the 3D layer only its portrait's camera sees (one for each figure, so each tab shows
   * only its own unicorn); `whole`: one more, for its level-up card's camera alone (all of it).
   */
  constructor(
    readonly model: Unicorn,
    data: GameData,
    materials: Materials,
    her: THREE.Texture,
    window: number,
    lights: THREE.Object3D[],
    readonly layer: number,
    whole: number,
  ) {
    const { scene } = data;
    model.root.add(blobShadow(scene.blobShadow.unicorn, data, materials));
    this.body = new Character(model.root);
    const traits = data.herd[model.look];
    if (!traits) throw new Error(`No unicorn ${model.look} in the herd`);
    this.sparkles = new Pops({ ...scene.sparkles, colour: traits.sparkle }, 'sparkle', materials);
    const { rainbow } = data.levels.celebration;
    this.rainbow = new Pops(
      { ...scene.sparkles, colour: rainbow[0] ?? traits.sparkle },
      'sparkle',
      materials,
      rainbow,
    );
    this.trail = new SparkleTrail(data.levels.sparkles, traits.sparkle, materials);
    // The apple it loves best, for its bubble while it's wild (as the tray draws apples).
    const favourite = data.apples[traits.favourite];
    if (!favourite) throw new Error(`No apple ${traits.favourite}`);
    const apple = {
      colour: materials.colour(favourite.colour),
      stem: materials.colour(scene.treat.stem),
      leaf: materials.colour(scene.treat.leaf),
    };
    const brush = {
      back: materials.colour(scene.brush.back),
      bristles: materials.colour(scene.brush.bristles),
    };
    this.bubble = new ThoughtBubble(
      scene.thought,
      scene.fit.horizontalDeg,
      materials,
      her,
      apple,
      brush,
    );
    // Brushing throws them thick and fast, and a shimmer of them sweeps through it when it's
    // brushed full: room for both at once.
    const { sparkles, shimmer } = scene.brush;
    const room = sparkles.count * Math.ceil(sparkles.seconds / sparkles.everyS + 1);
    this.brushed = new Pops(
      { ...sparkles, colour: traits.sparkle },
      'sparkle',
      materials,
      [traits.sparkle],
      room + shimmer.count * (shimmer.path.length + 2),
    );
    // Wisps of hair tumble down (a rise below zero), each burst in its coat's colour or one of its
    // mane's (see tuftColour).
    const { tufts } = scene.brush;
    this.tufts = new Pops(
      {
        count: tufts.count,
        size: tufts.size,
        seconds: tufts.seconds,
        spread: tufts.spread,
        wisp: tufts.wisp,
        shade: tufts.shade,
        rise: -tufts.fall,
        colour: traits.coat,
      },
      'tuft',
      materials,
      [...new Set([traits.coat, ...traits.mane])],
      tufts.count * Math.ceil(tufts.seconds / tufts.everyS + 1),
    );
    this.portrait = new Portrait(scene.portrait, window, model, lights, layer);
    this.stage = new Stage(window, model, lights, layer, whole);
    // Its sparkles show in its portrait and on its card too.
    this.sparkles.layer(layer);
    this.rainbow.layer(layer);
    this.trail.layer(layer);
  }

  /** Everything of it to add to the scene. */
  get objects(): THREE.Object3D[] {
    return [
      this.model.root,
      this.bubble.group,
      this.sparkles.group,
      this.brushed.group,
      this.tufts.group,
      this.rainbow.group,
      this.trail.mesh,
    ];
  }

  /** Whether it's on the ranch (or at the fence) now. */
  set shown(shown: boolean) {
    this.model.root.visible = shown;
    if (!shown) this.bubble.group.visible = false;
  }

  get shown(): boolean {
    return this.model.root.visible;
  }
}
