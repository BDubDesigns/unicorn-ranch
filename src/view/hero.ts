import * as THREE from 'three';
import type { UmbrellaFrame, UmbrellaPlace } from '../core/umbrella';
import type { HairStyle, Hero, Joints, Limb, UmbrellaData, Wardrobe } from '../data';
import { hairLayout } from './hairLayout';
import { markDetailGeometry, markGeometry } from './mark';
import type { Materials } from './materials';
import { UmbrellaView } from './umbrella';

/** Her shirt's shape (a capsule, squashed front to back), shared by the shirt and its rainbow. */
const shirt = { radius: 0.16, length: 0.12, y: 0.42, depth: 0.85 };

/**
 * An arm or a leg: hung from its shoulder or hip, where the walk swings it (`root`) and a pose
 * raises it (`socket`: swung forward first, then raised, so `forward` is always how far in front
 * of her side it is, however high it's raised); turned about its own length (`twist`), and bent at
 * its elbow or knee (`joint`). With the pose at rest, it's the one swinging piece it always was.
 */
interface Jointed {
  readonly root: THREE.Group;
  readonly socket: THREE.Group;
  readonly twist: THREE.Group;
  readonly joint: THREE.Group;
  /** Which way it bends at its joint at no twist: 1 back (a knee), −1 forward (an elbow). */
  readonly bends: 1 | -1;
}

const degrees = Math.PI / 180;

/**
 * The hero as a plush doll, built from round shapes (no pack has a child; the base characters are
 * teens and adults). Her look is all palette names, and her hairstyle and shirt come from the
 * wardrobe and can change while the game runs, so she can unlock new ones (and a customer's kid is
 * a data change).
 */
export class HeroDoll {
  readonly root = new THREE.Group();
  readonly #config: Hero['doll'];
  readonly #wardrobe: Pick<Wardrobe, 'hair' | 'shirts' | 'umbrellas'>;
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
  /** The shirt's cloth (body and sleeves), and what's sewn on its front: her rainbow, or a mark. */
  readonly #cloth: THREE.Mesh[] = [];
  readonly #rainbow = new THREE.Group();
  #mark: THREE.Mesh | null = null;
  /** What's drawn over a holiday mark, in its accent colour (a tree's star, a ghost's face). */
  #accent: THREE.Mesh | null = null;
  /** Her name (hero.ts), for the name tee's lettering. */
  readonly #name: string;
  /**
   * Legs and arms (her right first, then her left), each hung from its hip or shoulder so it can
   * swing when she walks, and bent at its knee or elbow for a pose.
   */
  readonly #legs: Jointed[] = [];
  readonly #arms: Jointed[] = [];
  /** How her arms and legs are set now (as they hang, unless she's striking a pose). */
  #joints: Joints;
  /** How far through her stride she is (radians: a full turn is a step with each foot). */
  #stride = 0;
  /** How much she's walking (0 standing, 1 walking), eased so she starts and stops softly. */
  #walking = 0;
  /** Her umbrella, and how it's held now (null: she isn't holding it). */
  readonly #umbrella: UmbrellaView;
  readonly #umbrellaData: UmbrellaData;
  #held: UmbrellaFrame | null = null;
  readonly #heldLimb: Limb = { out: 0, forward: 0, twist: 0, bend: 0 };

  constructor(hero: Hero, wardrobe: Wardrobe, umbrella: UmbrellaData, materials: Materials) {
    this.#config = hero.doll;
    this.#umbrellaData = umbrella;
    this.#name = hero.name;
    this.#wardrobe = wardrobe;
    this.#materials = materials;
    const config = hero.doll;
    const m = (key: string): THREE.Material => materials.get(key);

    this.root.add(this.#body);
    const { arm: restArm, leg: restLeg } = config.rest;
    this.#joints = {
      arms: { left: restArm, right: restArm },
      legs: { left: restLeg, right: restLeg },
    };

    // Legs (her unicorn pants) and shoes, hung from the hip, with a knee halfway down: the thigh's
    // and the shin's round ends meet at the knee, so the leg is one smooth piece however it bends.
    const [hip, knee] = [0.27, 0.1];
    for (const side of [-1, 1]) {
      const leg = jointed(this.#body, [side * 0.075, hip, 0], knee, 1);
      const pants = m('pants');
      add(leg.twist, capsule(0.075, 0.07), pants, [0, -0.065, 0]);
      add(leg.joint, capsule(0.075, 0.07), pants, [0, -0.035, 0]);
      const shoe: [number, number, number] = [side * 0.003, 0.055 - hip + knee, 0.03];
      add(leg.joint, sphere(0.085), m('shoes'), shoe, [1, 0.65, 1.35]);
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
    this.#body.add(this.#rainbow);
    for (const [index, key] of config.rainbow.arcs.entries()) {
      const { radius, thickness, centreY } = config.rainbow;
      const arc = new THREE.Mesh(
        rainbowArc(radius - index * thickness, thickness, centreY),
        materials.get(key, { rim: false }),
      );
      this.#rainbow.add(arc);
    }
    // Arms hang a little out from her sides (`rest`), with round mitten hands, and an elbow halfway
    // down, made as the knees are.
    for (const side of [-1, 1]) {
      const arm = jointed(this.#body, [side * 0.15, 0.53, 0], 0.1, -1);
      this.#arms.push(arm);
      this.#cloth.push(add(arm.twist, capsule(0.052, 0.065), m('shirt'), [0, -0.0675, 0]));
      this.#cloth.push(add(arm.joint, capsule(0.052, 0.065), m('shirt'), [0, -0.0325, 0]));
      add(arm.joint, sphere(0.058), m('skin'), [0, -0.11, 0]);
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
    // Her umbrella, held out at her side (it's only shown while she has it up).
    this.#umbrella = new UmbrellaView(umbrella, wardrobe.umbrellas, materials);
    this.#body.add(this.#umbrella.root);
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

  /** Shows or hides her head (with its hair): a picture of her shirt alone, for her mirror's buttons. */
  set headShown(shown: boolean) {
    this.#head.visible = shown;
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
    this.#swinging = this.#strands(style);
    for (const piece of this.#swinging) this.#hair.add(piece);
    this.#hairWorn = name;
  }

  /** Puts on a shirt from the wardrobe. */
  wearShirt(name: string): void {
    const look = this.#wardrobe.shirts[name];
    if (!look) throw new Error(`No shirt ${name} in the wardrobe`);
    const cloth = this.#materials.get(look.colour);
    for (const mesh of this.#cloth) mesh.material = cloth;
    this.#rainbow.visible = look.patch === 'rainbow';
    if (this.#mark) {
      this.#mark.geometry.dispose();
      // (Printed lettering has a material of its own, and its picture.)
      const printed = this.#mark.material;
      if (printed instanceof THREE.MeshBasicMaterial) {
        printed.map?.dispose();
        printed.dispose();
      }
      this.#body.remove(this.#mark);
      this.#mark = null;
    }
    if (this.#accent) {
      this.#accent.geometry.dispose();
      this.#body.remove(this.#accent);
      this.#accent = null;
    }
    if (typeof look.patch === 'object' && 'text' in look.patch) {
      const { width, height, centreY } = this.#config.name;
      this.#mark = new THREE.Mesh(
        printedOn(width, height, centreY),
        lettering(
          look.patch.text === 'name' ? this.#name : look.patch.text,
          width / height,
          this.#materials.colour(look.patch.colour),
        ),
      );
      this.#body.add(this.#mark);
    } else if (typeof look.patch === 'object') {
      const { centreY } = this.#config.patch;
      const size = this.#config.patch.size * (look.patch.scale ?? 1);
      const geometry = sewnOn(markGeometry(look.patch.mark, size), centreY);
      this.#mark = new THREE.Mesh(geometry, this.#materials.get(look.patch.colour, { rim: false }));
      this.#body.add(this.#mark);
      // A holiday mark's second colour, sewn on over the first.
      const detail = markDetailGeometry(look.patch.mark, size);
      if (detail && look.patch.accent !== undefined) {
        this.#accent = new THREE.Mesh(
          sewnOn(detail, centreY, patchLift * 2),
          this.#materials.get(look.patch.accent, { rim: false }),
        );
        this.#body.add(this.#accent);
      }
    }
    this.#shirtWorn = name;
  }

  /**
   * Sets her arms and legs at their joints (a dance pose, part way into one, or as they hang): the
   * walk still swings them from her shoulders and hips.
   */
  pose(joints: Joints): void {
    this.#joints = joints;
  }

  /**
   * Holds her umbrella (`design`, a name in the wardrobe) as `frame` says, or puts it away (null):
   * her arm comes up to hold it, and doesn't swing while she does. `place`: how it's turned
   * about its stick and leant in at her mirror.
   */
  holdUmbrella(design: string, frame: UmbrellaFrame | null, place?: UmbrellaPlace): void {
    this.#held = frame !== null && frame.scale > 0 ? frame : null;
    this.#umbrella.show(design, this.#held, place);
  }

  /** Whether she has her umbrella out now (however far open). */
  get holdingUmbrella(): boolean {
    return this.#held !== null;
  }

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

  /** Breathes, sways her head a little, swings her hair, and blinks. */
  update(timeS: number): void {
    const config = this.#config;
    // Walking: legs and arms swing opposite ways, and she bobs up on each step.
    const { legSwing, armSwing, bob } = config.walk;
    const swing = Math.sin(this.#stride) * this.#walking;
    const { arms, legs } = this.#joints;
    for (const [index, leg] of this.#legs.entries()) {
      const right = index === 0;
      setLimb(
        leg,
        right ? legs.right : legs.left,
        right ? -1 : 1,
        swing * legSwing * (right ? 1 : -1),
      );
    }
    const held = this.#held;
    const holding = this.#umbrellaData.hold;
    for (const [index, arm] of this.#arms.entries()) {
      const right = index === 0;
      const limb = right ? arms.right : arms.left;
      const swings = swing * armSwing * (right ? -1 : 1);
      // The arm that holds her umbrella comes up to its pose and stops swinging as it does.
      if (held && right === (holding.arm === 'right')) {
        const mine = this.#heldLimb;
        const w = held.arm;
        mine.out = limb.out + (holding.pose.out - limb.out) * w;
        mine.forward = limb.forward + (holding.pose.forward - limb.forward) * w;
        mine.twist = limb.twist + (holding.pose.twist - limb.twist) * w;
        mine.bend = limb.bend + (holding.pose.bend - limb.bend) * w;
        setLimb(arm, mine, right ? -1 : 1, swings * (1 - w));
      } else setLimb(arm, limb, right ? -1 : 1, swings);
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

  /**
   * The style's strands (`hairLayout`): twin pigtails, each a pink tie and a chain of puffs;
   * columns of puffs hanging down her back; or a braid. Each strand swings from where it hangs.
   */
  #strands(style: HairStyle): THREE.Object3D[] {
    const tie = this.#materials.get(style.ribbon ?? 'shoes');
    return hairLayout(style).map((strand) => {
      const group = new THREE.Group();
      group.position.set(...strand.from);
      // Leaning in toward her back: its bottom swings forward (+z), toward her.
      group.rotation.x = -strand.lean;
      for (const puff of strand.puffs) {
        add(
          group,
          sphere(puff.r),
          puff.tie ? tie : this.#materials.get(puff.tint ?? 'hair'),
          [puff.x, puff.y, puff.z],
          puff.scale,
          [0, 0, puff.tilt],
        );
      }
      return group;
    });
  }
}

/**
 * An arm or leg hung from `at` on `parent`, its elbow or knee `jointAt` m down it (pieces go on its
 * `twist` above the joint, on its `joint` below).
 */
function jointed(
  parent: THREE.Object3D,
  at: readonly [number, number, number],
  jointAt: number,
  bends: 1 | -1,
): Jointed {
  const root = new THREE.Group();
  root.position.set(...at);
  parent.add(root);
  const socket = new THREE.Group();
  socket.rotation.order = 'ZYX';
  root.add(socket);
  const twist = new THREE.Group();
  socket.add(twist);
  const joint = new THREE.Group();
  joint.position.y = -jointAt;
  twist.add(joint);
  return { root, socket, twist, joint, bends };
}

/**
 * Sets an arm or leg at its joints (see `limbSchema`), on her left (`side` 1) or mirrored on her
 * right (−1), swung forward or back by the walk's `swing` (radians).
 */
function setLimb(limb: Jointed, joints: Limb, side: 1 | -1, swing: number): void {
  limb.root.rotation.x = swing;
  limb.socket.rotation.set(-joints.forward * degrees, 0, side * joints.out * degrees);
  limb.twist.rotation.y = side * joints.twist * degrees;
  limb.joint.rotation.x = limb.bends * joints.bend * degrees;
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

/** How far a sewn-on mark sits off the cloth (m); what's sewn over it sits twice as far. */
const patchLift = 0.003;

/** How far forward the shirt's front is at this point on it (m): where a patch is sewn on. */
function shirtFront(x: number, y: number): number {
  // The capsule's round ends above and below its straight middle.
  const dy = Math.max(0, Math.abs(y - shirt.y) - shirt.length / 2);
  return shirt.depth * Math.sqrt(Math.max(0, shirt.radius ** 2 - x * x - dy * dy));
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
    // Flattened, and raised just off the cloth so it never flickers into it.
    position.setXYZ(i, x, y, shirtFront(x, y) + 0.002 + (position.getZ(i) + tube) * 0.4);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A panel `width` by `height` m printed onto the front of the shirt with its middle `centreY` up:
 * a grid that bends round the shirt's curve, each point just off the cloth, its picture's
 * coordinates kept (for the lettering).
 */
function printedOn(width: number, height: number, centreY: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(width, height, 12, 4);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) + centreY;
    position.setXYZ(i, x, y, shirtFront(x, y) + 0.003);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Her name as printed lettering (a picture drawn once, see-through round the letters): big rounded
 * bold letters in `colour`, shrunk to fit a long name, on a panel `aspect` wide for its height.
 */
function lettering(name: string, aspect: number, colour: number): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.height = 128;
  canvas.width = Math.round(128 * aspect);
  const draw = canvas.getContext('2d');
  if (draw) {
    let size = canvas.height * 0.82;
    const font = (px: number): string => `800 ${String(px)}px system-ui, sans-serif`;
    draw.font = font(size);
    const room = canvas.width * 0.94;
    const wide = draw.measureText(name).width;
    if (wide > room) size *= room / wide;
    draw.font = font(size);
    draw.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
    draw.textAlign = 'center';
    draw.textBaseline = 'middle';
    draw.fillText(name, canvas.width / 2, canvas.height / 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

/**
 * A flat mark (facing +z, centred on the origin) sewn onto the front of the shirt with its middle
 * `centreY` up: cut into small triangles so it bends round the shirt's curve, each point laid just
 * off the cloth (a big flat triangle would cut into the cloth in its middle).
 */
function sewnOn(
  flat: THREE.BufferGeometry,
  centreY: number,
  lift = patchLift,
): THREE.BufferGeometry {
  const geometry = subdivided(flat.index ? flat.toNonIndexed() : flat, 3);
  flat.dispose();
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) + centreY;
    position.setXYZ(i, x, y, shirtFront(x, y) + lift);
  }
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  return geometry;
}

/** A triangle soup with each triangle cut into four (by its edges' middles), `times` over. */
export function subdivided(geometry: THREE.BufferGeometry, times: number): THREE.BufferGeometry {
  type Point = [number, number, number];
  const source = geometry.getAttribute('position');
  let triangles: [Point, Point, Point][] = [];
  for (let i = 0; i + 2 < source.count; i += 3) {
    const at = (j: number): Point => [source.getX(j), source.getY(j), source.getZ(j)];
    triangles.push([at(i), at(i + 1), at(i + 2)]);
  }
  const mid = (p: Point, q: Point): Point => [
    (p[0] + q[0]) / 2,
    (p[1] + q[1]) / 2,
    (p[2] + q[2]) / 2,
  ];
  for (let pass = 0; pass < times; pass++) {
    triangles = triangles.flatMap(([a, b, c]) => {
      const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
      return [
        [a, ab, ca],
        [ab, b, bc],
        [ca, bc, c],
        [ab, bc, ca],
      ] satisfies [Point, Point, Point][];
    });
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.dispose();
  return out;
}
