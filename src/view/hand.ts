import * as THREE from 'three';
import type { GameData } from '../data';
import { BrushTool } from './brush';
import type { Materials } from './materials';
import { ShovelTool } from './shovel';

/** What she can hold in her hand: the brush, or at a seed plot her shovel. */
export type HandTool = 'brush' | 'shovel';

/**
 * Lara's own hand in the care view: a round mitten tucked into a rainbow cuff and a short stub of
 * her sleeve (rounded off, no arm), floating where she reaches. On the unicorn it lies on its coat, palm flat
 * against it, so a stroke over its neck rolls the hand over the curve; it eases there and turns
 * smoothly, so it glides over the model's flat faces rather than snapping from one to the next.
 *
 * Its own frame: the fingers point +y, the back of the hand faces +z (the palm, -z, is what
 * touches), the thumb is to -x. Holding the brush, the brush's bristles touch instead, her hand
 * that much farther off the coat; holding her shovel (at a seed plot), its blade's tip is what's
 * placed, her hand back along it.
 */
export class CareHand {
  readonly group = new THREE.Group();
  /**
   * Where it was last aimed: the way along her fingers (the brush's head is that way from her
   * hand), and the way the back of her hand faces (out from the coat), in the world.
   */
  readonly fingers = new THREE.Vector3(0, 1, 0);
  readonly back = new THREE.Vector3(0, 0, 1);
  readonly #config: GameData['camera']['hand'];
  readonly #materials: Materials;
  readonly #sleeve: THREE.Mesh;
  /** Where her sleeve starts (below her cuff, along her fingers) and how long it is (m). */
  readonly #sleeveFrom: number;
  readonly #sleeveLength: number;
  #tilt = Number.NaN;
  readonly #down = new THREE.Vector3();
  readonly #along = new THREE.Vector3(0, -1, 0);
  readonly #mitten: THREE.Mesh;
  readonly #to = new THREE.Vector3();
  readonly #turnTo = new THREE.Quaternion();
  readonly #x = new THREE.Vector3();
  readonly #y = new THREE.Vector3();
  readonly #z = new THREE.Vector3();
  readonly #basis = new THREE.Matrix4();
  /** How much it's pressing on the coat (0 to 1, eased): the mitten squashes a little. */
  #press = 0;
  #pressing = false;
  #placed = false;
  #shirt = '';
  readonly #tools: Record<HandTool, { group: THREE.Group; touch: number; reach: number }>;
  #held: HandTool | null = null;

  constructor(
    config: GameData['camera']['hand'],
    rainbow: string[],
    brush: GameData['scene']['brush'],
    shovel: GameData['scene']['plot']['shovel'],
    materials: Materials,
  ) {
    this.#config = config;
    this.#materials = materials;
    const { size } = config;
    const skin = materials.get('skin');
    // The mitten (round, flat front to back) with its thumb, centred on where it touches.
    this.#mitten = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 20, 14), skin);
    this.#mitten.scale.set(1, 1.2, 0.75);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(size * 0.22, 12, 8), skin);
    thumb.position.set(-size * 0.47, -size * 0.2, size * 0.08);
    this.group.add(this.#mitten, thumb);
    // The cuff, the rim of her sleeve: rainbow rings that come up over the bottom of the mitten
    // (wide enough that it sits inside them without poking through), with her wrist inside.
    const cuff = -size * 0.5;
    const ring = size * 0.09;
    for (const [index, key] of rainbow.entries()) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(size * 0.44, size * 0.07, 6, 18),
        materials.get(key, { rim: false }),
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = cuff - index * ring;
      this.group.add(mesh);
    }
    const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(size * 0.28, size * 0.5, 4, 12), skin);
    wrist.position.y = cuff - size * 0.2;
    this.group.add(wrist);
    // The sleeve on from the cuff, tipped up off the coat toward her, its far end rounded.
    const length = size * config.sleeve;
    this.#sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(size * 0.45, length, 6, 14),
      materials.get('shirt'),
    );
    this.#sleeveFrom = cuff - (rainbow.length - 0.5) * ring;
    this.#sleeveLength = length;
    this.tilt(config.tilt);
    this.group.add(this.#sleeve);
    // The brush and the shovel, in her palm (the mitten's flattened front, toward -z).
    const palm = size * 0.55 * 0.75;
    this.#tools = {
      brush: new BrushTool(brush, palm, materials),
      shovel: new ShovelTool(shovel, palm, materials),
    };
    for (const tool of Object.values(this.#tools)) this.group.add(tool.group);
    this.group.visible = false;
  }

  /**
   * How her sleeve leaves her wrist: back along her arm (0), or tipped `tilt` toward the back of her
   * hand (up off the coat, toward her, as in the care view).
   */
  tilt(tilt: number): void {
    if (tilt === this.#tilt) return;
    this.#tilt = tilt;
    const down = this.#down.set(0, -1, tilt).normalize();
    this.#sleeve.quaternion.setFromUnitVectors(this.#along, down);
    this.#sleeve.position.set(0, this.#sleeveFrom, 0).addScaledVector(down, this.#sleeveLength / 2);
  }

  /** What she's holding (the brush, or her shovel), or nothing (her bare hand). */
  hold(tool: HandTool | null): void {
    if (tool === this.#held) return;
    this.#held = tool;
    for (const [name, it] of Object.entries(this.#tools)) it.group.visible = name === tool;
  }

  /**
   * Where the hose's nozzle sits when she holds it, in the world: in her fist, pointing along her
   * fingers (the nozzle's own frame, +y along it, from where the hose joins it).
   */
  grip(target: THREE.Matrix4): THREE.Matrix4 {
    const { size } = this.#config;
    this.group.updateMatrixWorld();
    return target.multiplyMatrices(
      this.group.matrixWorld,
      new THREE.Matrix4().makeTranslation(0, size * 0.2, size * 0.1),
    );
  }

  /** Her sleeve is her shirt's colour (a palette name). */
  wear(colour: string): void {
    if (colour === this.#shirt) return;
    this.#sleeve.material = this.#materials.get(colour);
    this.#shirt = colour;
  }

  /**
   * Where the hand goes: centred at `at`, its back facing `out` (away from the coat, toward her),
   * its fingers as near `up` as that allows; `pressing` when it's on the unicorn. Holding a tool,
   * `at` is where the tool touches (the brush's bristles, the shovel's tip).
   */
  place(at: THREE.Vector3, out: THREE.Vector3, up: THREE.Vector3, pressing: boolean): void {
    // (In scratch vectors: it's placed every frame.)
    const z = this.#z.copy(out).normalize();
    const y = this.#y.copy(up).addScaledVector(z, -up.dot(z));
    if (y.lengthSq() < 1e-6) y.set(0, 0, -1).addScaledVector(z, z.z);
    y.normalize();
    const x = this.#x.crossVectors(y, z);
    this.fingers.copy(y);
    this.back.copy(z);
    this.#turnTo.setFromRotationMatrix(this.#basis.makeBasis(x, y, z));
    // Its palm just on the coat: the mitten's half-thickness out from the point. Holding a tool,
    // the tool there instead: her hand back from it along her fingers, and out.
    const tool = this.#held === null ? null : this.#tools[this.#held];
    this.#to
      .copy(at)
      .addScaledVector(z, tool ? tool.touch : this.#config.size * 0.4)
      .addScaledVector(y, tool ? -tool.reach : 0);
    this.#pressing = pressing;
    if (!this.#placed) {
      this.group.position.copy(this.#to);
      this.group.quaternion.copy(this.#turnTo);
      this.#placed = true;
    }
  }

  /** Puts it straight where it's aimed next time (after it's been away). */
  jump(): void {
    this.#placed = false;
  }

  update(dtS: number): void {
    const { ease, turnEase, press } = this.#config;
    this.group.position.lerp(this.#to, 1 - Math.pow(1 - ease, dtS));
    this.group.quaternion.slerp(this.#turnTo, 1 - Math.pow(1 - turnEase, dtS));
    // Holding a tool, it's the tool that presses, not her mitten.
    const toward = this.#pressing && this.#held === null ? 1 : 0;
    this.#press += (toward - this.#press) * Math.min(1, dtS * 12);
    this.#mitten.scale.set(1 + this.#press * press * 0.5, 1.2, 0.75 * (1 - this.#press * press));
  }
}
