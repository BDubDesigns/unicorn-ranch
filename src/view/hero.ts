import * as THREE from 'three';
import type { HairStyle, Hero, Wardrobe } from '../data';
import type { Materials } from './materials';

/** Her shirt's shape (a capsule, squashed front to back), shared by the shirt and its rainbow. */
const shirt = { radius: 0.16, length: 0.12, y: 0.42, depth: 0.85 };

/**
 * The hero as a plush doll, built from round shapes (no pack has a child; the base characters are
 * teens and adults). Her look is all palette names, and her hairstyle and shirt come from the
 * wardrobe and can change while the game runs, so she can unlock new ones (and a customer's kid is
 * a data change).
 */
export class HeroDoll {
  readonly root = new THREE.Group();
  readonly #config: Hero['doll'];
  readonly #wardrobe: Pick<Wardrobe, 'hair' | 'shirts'>;
  readonly #materials: Materials;
  readonly #body = new THREE.Group();
  readonly #head = new THREE.Group();
  readonly #eyes: THREE.Object3D[] = [];
  /** The hairstyle's own pieces (the cap and bangs stay), and the ones that swing. */
  readonly #hair = new THREE.Group();
  #swinging: THREE.Object3D[] = [];
  #swing: HairStyle['swing'] = { amount: 0, hz: 1 };
  #hairWorn = '';
  #shirtWorn = '';
  /** The shirt's cloth (body and sleeves) and the patch on its front. */
  readonly #cloth: THREE.Mesh[] = [];
  readonly #patch = new THREE.Group();
  /** Legs and arms, each hung from its hip or shoulder so it can swing when she walks. */
  readonly #legs: THREE.Group[] = [];
  readonly #arms: THREE.Group[] = [];
  /** How far through her stride she is (radians: a full turn is a step with each foot). */
  #stride = 0;
  /** How much she's walking (0 standing, 1 walking), eased so she starts and stops softly. */
  #walking = 0;
  /** How far through reaching up to pet (s left); her near arm lifts and comes back down. */
  #reachS = 0;

  constructor(hero: Hero, wardrobe: Wardrobe, materials: Materials) {
    this.#config = hero.doll;
    this.#wardrobe = wardrobe;
    this.#materials = materials;
    const config = hero.doll;
    const m = (key: string): THREE.Material => materials.get(key);

    this.root.add(this.#body);

    // Legs (her unicorn pants) and shoes, hung from the hip.
    const hip = 0.27;
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.075, hip, 0);
      this.#body.add(leg);
      add(leg, capsule(0.075, 0.14), m('pants'), [0, 0.17 - hip, 0]);
      add(leg, sphere(0.085), m('shoes'), [side * 0.003, 0.055 - hip, 0.03], [1, 0.65, 1.35]);
      this.#legs.push(leg);
    }
    // Body: a soft, round shirt, with a patch sewn on the front.
    this.#cloth.push(
      add(
        this.#body,
        capsule(shirt.radius, shirt.length),
        m('shirt'),
        [0, shirt.y, 0],
        [1, 1, shirt.depth],
      ),
    );
    this.#body.add(this.#patch);
    for (const [index, key] of config.rainbow.arcs.entries()) {
      const { radius, thickness, centreY } = config.rainbow;
      const arc = new THREE.Mesh(
        rainbowArc(radius - index * thickness, thickness, centreY),
        materials.get(key, { rim: false }),
      );
      this.#patch.add(arc);
    }
    // Arms hang a little out from her sides, with round mitten hands.
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.15, 0.53, 0);
      arm.rotation.z = side * 0.38;
      this.#body.add(arm);
      this.#arms.push(arm);
      this.#cloth.push(add(arm, capsule(0.052, 0.13), m('shirt'), [0, -0.1, 0]));
      add(arm, sphere(0.058), m('skin'), [0, -0.21, 0]);
    }

    // The head: big and round, as plush toys are.
    this.#head.position.set(0, 0.79, 0);
    this.#body.add(this.#head);
    add(this.#head, sphere(0.27), m('skin'), [0, 0, 0], [1, 0.95, 0.95]);
    // Hair: a cap over the top and back and bangs in front, whatever the style.
    const cap = new THREE.SphereGeometry(0.285, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    add(this.#head, cap, m('hair'), [0, 0.01, -0.01], [1, 1, 1], [-0.42, 0, 0]);
    add(this.#head, sphere(0.2), m('hair'), [0, 0.15, 0.13], [1.2, 0.42, 0.62], [0.35, 0, 0]);
    this.#head.add(this.#hair);
    // Face: brown oval eyes with a white glint, pink cheeks and a small smile.
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.09, -0.01, 0.235);
      this.#head.add(eye);
      add(
        eye,
        sphere(0.036),
        materials.get('eyeBrown', { rim: false }),
        [0, 0, 0],
        [0.8, 1.1, 0.5],
      );
      add(eye, sphere(0.012), materials.get('eyeLight', { rim: false }), [0.01, 0.016, 0.015]);
      this.#eyes.push(eye);
      add(
        this.#head,
        sphere(0.045),
        materials.get('cheeks', { rim: false }),
        [side * 0.155, -0.075, 0.2],
        [1, 0.6, 0.35],
      );
    }
    const smile = new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI);
    add(
      this.#head,
      smile,
      materials.get('eyeDark', { rim: false }),
      [0, -0.1, 0.245],
      [1, 1, 1],
      [0, 0, Math.PI],
    );

    this.wearHair(hero.hair);
    this.wearShirt(hero.shirt);
    this.root.scale.setScalar(config.scale);
  }

  /** The hairstyle and shirt she has on (names in the wardrobe). */
  get hair(): string {
    return this.#hairWorn;
  }

  get shirt(): string {
    return this.#shirtWorn;
  }

  /** Puts on a hairstyle from the wardrobe. */
  wearHair(name: string): void {
    const style = this.#wardrobe.hair[name];
    if (!style) throw new Error(`No hairstyle ${name} in the wardrobe`);
    for (const piece of [...this.#hair.children]) {
      piece.traverse((part) => {
        if (part instanceof THREE.Mesh) (part.geometry as THREE.BufferGeometry).dispose();
      });
      this.#hair.remove(piece);
    }
    this.#swing = style.swing;
    this.#swinging = style.kind === 'pigtails' ? this.#pigtails(style) : this.#loose(style);
    for (const piece of this.#swinging) this.#hair.add(piece);
    this.#hairWorn = name;
  }

  /** Puts on a shirt from the wardrobe. */
  wearShirt(name: string): void {
    const look = this.#wardrobe.shirts[name];
    if (!look) throw new Error(`No shirt ${name} in the wardrobe`);
    const cloth = this.#materials.get(look.colour);
    for (const mesh of this.#cloth) mesh.material = cloth;
    this.#patch.visible = look.patch === 'rainbow';
    this.#shirtWorn = name;
  }

  /** Breathes, sways her head a little, swings her hair, and blinks. */
  /**
   * Moves her stride on by how far she walked this frame (m): her legs and arms swing in time with
   * the ground going by, so her feet don't slide. She eases into walking and out of it.
   */
  walk(distance: number, dtS: number): void {
    const moving = distance > 1e-4 ? 1 : 0;
    this.#walking += (moving - this.#walking) * Math.min(1, dtS * 10);
    this.#stride =
      (this.#stride + (distance / this.#config.walk.stride) * Math.PI * 2) % (Math.PI * 2);
  }

  /** Reaches up to pet a unicorn. */
  reach(): void {
    this.#reachS = this.#config.reach.seconds;
  }

  update(timeS: number, dtS = 0): void {
    const config = this.#config;
    this.#reachS = Math.max(0, this.#reachS - dtS);
    // Walking: legs and arms swing opposite ways, and she bobs up on each step.
    const { legSwing, armSwing, bob } = config.walk;
    const swing = Math.sin(this.#stride) * this.#walking;
    for (const [index, leg] of this.#legs.entries())
      leg.rotation.x = swing * legSwing * (index === 0 ? 1 : -1);
    // Petting: one arm lifts forward to the unicorn, her shoulder leaning in, and comes back down
    // (a sine's hump).
    const { reach } = config;
    const lift = this.#reachS > 0 ? Math.sin((1 - this.#reachS / reach.seconds) * Math.PI) : 0;
    for (const [index, arm] of this.#arms.entries()) {
      const near = index === 1 ? lift : 0;
      arm.rotation.x = swing * armSwing * (index === 0 ? -1 : 1) - near * reach.lift;
      arm.position.z = near * reach.forward;
    }
    this.#body.position.y = Math.abs(Math.sin(this.#stride)) * bob * this.#walking;
    const breathe = Math.sin(timeS * Math.PI * 2 * config.breathe.hz);
    this.#body.scale.set(
      1 - breathe * config.breathe.amount * 0.5,
      1 + breathe * config.breathe.amount,
      1,
    );
    this.#head.rotation.z = Math.sin(timeS * 0.9) * 0.06;
    this.#head.rotation.x = Math.sin(timeS * 0.6) * 0.04;
    // The hair swings a beat behind the head's sway, the way loose hair does.
    const { amount, hz } = this.#swing;
    for (const [index, piece] of this.#swinging.entries()) {
      piece.rotation.z = Math.sin(timeS * Math.PI * 2 * hz - 0.8 + index * 0.4) * amount;
    }
    const blinking = timeS % config.blink.everyS < config.blink.forS;
    for (const eye of this.#eyes) eye.scale.y = blinking ? 0.12 : 1;
  }

  /** Twin pigtails: each a pink tie and a chain of puffs that starts out sideways and curls down. */
  #pigtails(style: Extract<HairStyle, { kind: 'pigtails' }>): THREE.Object3D[] {
    const hair = this.#materials.get('hair');
    const tie = this.#materials.get('shoes');
    return [-1, 1].map((side) => {
      const tail = new THREE.Group();
      tail.position.set(side * style.at[0], style.at[1], style.at[2]);
      add(tail, sphere(style.tie), tie, [0, 0, 0]);
      let angle = style.out;
      let x = 0;
      let y = 0;
      for (const [index, radius] of style.puffs.entries()) {
        const step = index === 0 ? style.tie + radius * 0.6 : style.step;
        x += Math.sin(angle) * step * side;
        y -= Math.cos(angle) * step;
        add(tail, sphere(radius), hair, [x, y, 0], [1, 1.1, 1]);
        angle = Math.max(0, angle - style.curl);
      }
      return tail;
    });
  }

  /** Long hair down her back: columns of puffs hanging from round the back of her head. */
  #loose(style: Extract<HairStyle, { kind: 'loose' }>): THREE.Object3D[] {
    const hair = this.#materials.get('hair');
    return style.columns.map((angle) => {
      const column = new THREE.Group();
      column.position.set(Math.sin(angle) * style.ring, style.top, -Math.cos(angle) * style.ring);
      for (const [index, radius] of style.puffs.entries()) {
        add(column, sphere(radius), hair, [0, -index * style.step, 0], [1, 1.1, 0.8]);
      }
      return column;
    });
  }
}

function sphere(r: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(r, 20, 14);
}

function capsule(r: number, length: number): THREE.CapsuleGeometry {
  return new THREE.CapsuleGeometry(r, length, 6, 14);
}

/** Adds a mesh to a parent at a position, scale and turn. */
function add(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number],
  scale: readonly [number, number, number] = [1, 1, 1],
  rotation: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

/**
 * One arc of the shirt's rainbow: half a ring, laid onto the front of the shirt so it hugs the
 * curve like a sewn-on patch instead of floating in front of it.
 */
function rainbowArc(radius: number, thickness: number, centreY: number): THREE.BufferGeometry {
  const tube = thickness / 2;
  const geometry = new THREE.TorusGeometry(radius - tube, tube, 6, 28, Math.PI);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) + centreY;
    // The shirt's front surface here: the capsule's round ends above and below its straight middle.
    const dy = Math.max(0, Math.abs(y - shirt.y) - shirt.length / 2);
    const front = shirt.depth * Math.sqrt(Math.max(0, shirt.radius ** 2 - x * x - dy * dy));
    // Flattened, and raised just off the cloth so it never flickers into it.
    position.setXYZ(i, x, y, front + 0.002 + (position.getZ(i) + tube) * 0.4);
  }
  geometry.computeVertexNormals();
  return geometry;
}
