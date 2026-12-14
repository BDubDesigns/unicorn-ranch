import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Thought } from '../core/mood';
import type { GameData } from '../data';
import { brushTexture } from './brush';
import { strawberryTexture } from './strawberryPicture';
import { acrossScreen } from './fit';
import type { Materials } from './materials';

/** The big cloud's puffs round its middle one: [x, y, radius], in shares of its middle's radius. */
const billows: [number, number, number][] = [
  [0, 0, 1],
  [-0.95, -0.15, 0.72],
  [0.95, -0.12, 0.75],
  [-0.5, 0.62, 0.7],
  [0.48, 0.6, 0.72],
  [-0.45, -0.6, 0.66],
  [0.45, -0.62, 0.66],
];

/** How far over a pop overshoots before it settles (a soft, bouncy "pop"). */
const overshoot = 1.7;

/**
 * A unicorn's thought bubble: the classic one, a couple of small puffs leading up from its head to a
 * big billowy cloud with a picture in it (never words: Lara is only starting to read). It's laid
 * out toward the screen each frame, up and to the side of its head nearer the middle, so it reads the same however
 * the camera looks; the puffs pop in one after another, then the cloud. Four draws while it shows
 * (each puff, the cloud's billows merged into one, and the picture), none while it's gone.
 */
export class ThoughtBubble {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['thought'];
  /** What a phone held upright shows across (degrees: `scene.fit`), for its spot while petting. */
  readonly #acrossDeg: number;
  readonly #puffs: THREE.Mesh[] = [];
  readonly #cloud: THREE.Mesh;
  readonly #icon: THREE.Sprite;
  /** Each picture's material (Lara's own, as its edges are premultiplied). */
  readonly #pictures: Record<Thought, THREE.SpriteMaterial>;
  /** How far in it's popped (s since it began showing, or going: s left of its pop out). */
  #popS = 0;
  #showing = false;
  #timeS = 0;
  /** Where it's anchored (its head, followed with easing), in the world. */
  #anchor: THREE.Vector3 | null = null;
  /** Which side of its head it floats (1 the screen's right, -1 its left), eased between. */
  #side = 1;

  /**
   * `her` is the picture of Lara as she looks now, for when it wants her (a `Likeness`); `treat`
   * the picture of the treat it loves best (`treatTexture`), for when it's wild and wants one;
   * `brush` the brush's (as she holds it), for when it wants brushing. `acrossDeg` is what a phone
   * held upright shows across (`scene.fit.horizontalDeg`).
   */
  constructor(
    config: GameData['scene']['thought'],
    acrossDeg: number,
    materials: Materials,
    her: THREE.Texture,
    treat: THREE.Texture,
    brush: { back: number; bristles: number },
  ) {
    this.#config = config;
    this.#acrossDeg = acrossDeg;
    const white = materials.get(config.colour);
    for (const radius of config.puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), white);
      this.#puffs.push(puff);
      this.group.add(puff);
    }
    const cloud = mergeGeometries(
      billows.map(([x, y, r]) =>
        new THREE.SphereGeometry(config.cloud * r, 16, 12).translate(
          x * config.cloud,
          y * config.cloud,
          0,
        ),
      ),
    );
    // Flattened front to back, so it reads as a cloud and the picture sits close in front of it.
    this.#cloud = new THREE.Mesh(cloud.scale(1, 1, 0.55), white);
    this.group.add(this.#cloud);
    const picture = (map: THREE.Texture, premultipliedAlpha = false): THREE.SpriteMaterial =>
      new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, premultipliedAlpha });
    this.#pictures = {
      water: picture(dropTexture(materials.colour(config.drop))),
      hay: picture(hayTexture(materials.colour(config.hay), materials.colour(config.twine))),
      attention: picture(her, true),
      treat: picture(treat),
      brush: picture(brushTexture(brush.back, brush.bristles)),
    };
    this.#icon = new THREE.Sprite(this.#pictures.water);
    this.#icon.renderOrder = 1;
    this.#cloud.add(this.#icon);
    this.group.visible = false;
  }

  /** The treat's picture it shows from now on (the greenhouse's, as a different crop's ready). */
  treatPicture(map: THREE.Texture): void {
    const material = this.#pictures.treat;
    if (material.map === map) return;
    material.map = map;
    material.needsUpdate = true;
  }

  /**
   * Shows `what` over a head at `head` (its forehead, in the world), or puts the bubble away
   * (null), seen from `camera`. `placement` is how: `pinned` petting it (smaller, at a set spot on
   * the screen, as its head is a metre from the camera); `near` in the other close-up views
   * (still over its head in the world, but smaller and lower, so a unicorn standing right there
   * keeps its bubble on the screen); `far` on the ranch. `scale` makes it bigger (the
   * greenhouse's, seen from across the orchard).
   */
  update(
    what: Thought | null,
    head: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    placement: 'pinned' | 'near' | 'far',
    dtS: number,
    scale = 1,
  ): void {
    const { popS, staggerS, puffs, bob, hz, followS, cloud, icon, side } = this.#config;
    const close = placement === 'pinned';
    const near = placement === 'near';
    const size = scale * (close ? this.#config.close.size : near ? this.#config.near.size : 1);
    const above = near ? this.#config.near.above : this.#config.above;
    const start = near ? this.#config.start * size : this.#config.start;
    this.#timeS += dtS;
    const showing = what !== null;
    if (showing !== this.#showing) {
      this.#showing = showing;
      this.#popS = 0;
    } else this.#popS += dtS;
    if (what) this.#icon.material = this.#pictures[what];
    // Popping in: each puff after the one before, then the cloud. Going: all together.
    if (!showing && this.#popS >= popS) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const scaleOf = (index: number): number =>
      showing ? popIn((this.#popS - staggerS * index) / popS) : 1 - this.#popS / popS;
    // Follows its head with a little lag, so a nod doesn't shake it.
    if (!this.#anchor) this.#anchor = head.clone();
    else this.#anchor.lerp(head, 1 - Math.exp(-dtS / followS));
    // Laid out toward the screen: up, and to the side of its head nearer the screen's middle (so it
    // never runs off the edge), eased over, so it doesn't jump when the head crosses the middle.
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    right.y = 0;
    right.normalize();
    const onRight = this.#anchor.clone().project(camera).x > 0;
    this.#side += ((onRight ? -1 : 1) - this.#side) * (1 - Math.exp(-dtS / followS));
    const lift = bob * Math.sin(this.#timeS * Math.PI * 2 * hz);
    // Petting it, the camera's a metre from its head, and anywhere above it is off the screen or
    // under the corner buttons: the cloud sits at a set spot on the screen instead, a set way in
    // front. Everywhere else it's over its head in the world, so it's seen only when the unicorn is.
    const top = close
      ? this.#onScreen(camera).add(new THREE.Vector3(0, lift * size, 0))
      : this.#anchor
          .clone()
          .addScaledVector(right, side * size * this.#side)
          .add(new THREE.Vector3(0, above + lift * size, 0));
    // The puffs, spaced along the gap from clear of its horn to the cloud's edge, smallest first.
    const from = this.#anchor
      .clone()
      .add(new THREE.Vector3(0, close ? this.#config.close.start : start, 0));
    // Petting it with its head off the screen, the line to it could pass right by the camera (a puff
    // filling the screen): they trail a little way toward it instead, flat to the screen.
    if (close && !onScreen(from, camera))
      from.copy(trailToward(from, top, camera, this.#config.close.trail));
    const edge = top
      .clone()
      .addScaledVector(from.clone().sub(top).normalize(), cloud * size * 1.15);
    for (const [index, puff] of this.#puffs.entries()) {
      puff.position.lerpVectors(from, edge, (index + 1) / (puffs.length + 0.6));
      puff.scale.setScalar(Math.max(0.0001, scaleOf(index) * size));
    }
    this.#cloud.position.copy(top);
    this.#cloud.quaternion.copy(camera.quaternion);
    this.#cloud.scale.setScalar(Math.max(0.0001, scaleOf(puffs.length) * size));
    // The picture just in front of the cloud, toward the camera.
    this.#icon.position.set(0, 0, cloud * 0.6);
    this.#icon.scale.setScalar(icon);
  }

  /**
   * Petting it: the cloud's spot, `close.at` across and down the screen (across as a phone held
   * upright puts it: on a wide screen, as near its head), `close.depth` m away.
   */
  #onScreen(camera: THREE.PerspectiveCamera): THREE.Vector3 {
    const { at, depth } = this.#config.close;
    const across = acrossScreen(at[0], camera, this.#acrossDeg);
    const ndc = new THREE.Vector3(across, 1 - at[1] * 2, 0.5).unproject(camera);
    const eye = camera.getWorldPosition(new THREE.Vector3());
    return eye.clone().addScaledVector(ndc.sub(eye).normalize(), depth);
  }
}

/** Whether a point's in front of the camera and inside the screen. */
function onScreen(point: THREE.Vector3, camera: THREE.Camera): boolean {
  const ahead = point.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
  const ndc = point.clone().project(camera);
  return ahead && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1;
}

/**
 * A point `length` m from `from`, flat to the screen (as far from the camera), the way toward
 * `to` looks on the screen (or would, were it behind the camera): down, if that can't be told.
 */
function trailToward(
  to: THREE.Vector3,
  from: THREE.Vector3,
  camera: THREE.Camera,
  length: number,
): THREE.Vector3 {
  const view = camera.matrixWorldInverse;
  const a = from.clone().applyMatrix4(view);
  const b = to.clone().applyMatrix4(view);
  // Behind the camera, its side and height on the screen are the way to it (no projection).
  const at = (p: THREE.Vector3): THREE.Vector2 =>
    p.z < -1e-3
      ? new THREE.Vector2(p.x / -p.z, p.y / -p.z)
      : new THREE.Vector2(p.x, p.y).multiplyScalar(1e3);
  const way = at(b).sub(at(a));
  if (way.lengthSq() < 1e-9) way.set(0, -1);
  way.normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  return from
    .clone()
    .addScaledVector(right, way.x * length)
    .addScaledVector(up, way.y * length);
}

/** A soft pop: up from nothing, a little past full size, and back (0 before it starts). */
function popIn(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

/**
 * A hay bale, drawn once on a canvas: the picture for "hungry". A rounded golden block with
 * straw lines along it, two bands of twine round it, and a few straws poking out of the top (the
 * bale kids know from farm books; a loose bundle read as an hourglass).
 */
function hayTexture(colour: number, twine: number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  if (draw) {
    const base = new THREE.Color(colour);
    const deep = base.clone().multiplyScalar(0.78);
    const line = `#${deep.clone().multiplyScalar(0.78).getHexString()}`;
    const [x, y, w, h, r] = [size * 0.1, size * 0.3, size * 0.8, size * 0.52, size * 0.12];
    // Straws poking out of the top, behind the bale.
    draw.strokeStyle = line;
    draw.lineWidth = size * 0.025;
    draw.lineCap = 'round';
    for (const [from, to] of [
      [0.3, 0.12],
      [0.45, 0.08],
      [0.58, 0.14],
      [0.72, 0.1],
    ] as const) {
      draw.beginPath();
      draw.moveTo(size * from, y + size * 0.06);
      draw.lineTo(size * (from + 0.04), size * to + size * 0.06);
      draw.stroke();
    }
    // The bale.
    draw.beginPath();
    draw.roundRect(x, y, w, h, r);
    const fill = draw.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, `#${base.getHexString()}`);
    fill.addColorStop(1, `#${deep.getHexString()}`);
    draw.fillStyle = fill;
    draw.fill();
    draw.lineWidth = size * 0.035;
    draw.stroke();
    // Straw lines along it.
    draw.lineWidth = size * 0.015;
    for (let i = 1; i <= 4; i++) {
      const ly = y + (h * i) / 5;
      draw.beginPath();
      draw.moveTo(x + size * 0.06, ly);
      draw.lineTo(x + w - size * 0.06, ly + (i % 2 === 0 ? 2 : -2));
      draw.stroke();
    }
    // Two bands of twine round it.
    draw.fillStyle = `#${new THREE.Color(twine).getHexString()}`;
    for (const at of [0.32, 0.62]) draw.fillRect(x + w * at, y, size * 0.06, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The picture of a treat (a name in the apples or the crops), drawn once on a canvas as the tray
 * draws it: an apple of its colour, a carrot, or a strawberry. The picture for the treat a wild unicorn loves
 * best, and for the greenhouse's bubble while its crops are ready.
 */
export function treatTexture(
  treat: string,
  data: GameData,
  materials: Pick<Materials, 'colour'>,
): THREE.Texture {
  const crop = data.crops[treat];
  if (crop?.model === 'strawberry') {
    return strawberryTexture(crop, (key) => materials.colour(key));
  }
  if (crop) {
    const { fruit: root, deep, leaf, light } = crop.colours;
    return carrotTexture(
      materials.colour(root),
      materials.colour(deep),
      materials.colour(leaf),
      materials.colour(light),
    );
  }
  const apple = data.apples[treat];
  if (!apple) throw new Error(`No treat ${treat}`);
  const { stem, leaf } = data.scene.treat;
  return appleTexture(
    materials.colour(apple.colour),
    materials.colour(stem),
    materials.colour(leaf),
  );
}

/**
 * A plump carrot, its point down and a little to the left, with three feathery leaves out of its
 * top and a few lines across it: drawn once on a canvas, as the tray draws one.
 */
function carrotTexture(root: number, deep: number, leaf: number, light: number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  const css = (c: number): string => `#${new THREE.Color(c).getHexString()}`;
  if (draw) {
    const s = size / 64;
    // Its leaves: three soft fronds fanning up from its top.
    for (const [angle, colour] of [
      [-28, leaf],
      [0, light],
      [28, leaf],
    ] as const) {
      draw.save();
      draw.translate(38 * s, 20 * s);
      draw.rotate((angle * Math.PI) / 180);
      draw.beginPath();
      draw.ellipse(0, -9 * s, 4.5 * s, 11 * s, 0, 0, Math.PI * 2);
      draw.fillStyle = css(colour);
      draw.fill();
      draw.restore();
    }
    // The root: a rounded cone from its shoulders to its tip, down and left.
    draw.save();
    draw.translate(36 * s, 22 * s);
    draw.rotate((28 * Math.PI) / 180);
    const fill = draw.createLinearGradient(-9 * s, 0, 9 * s, 0);
    fill.addColorStop(0, css(root));
    fill.addColorStop(1, css(deep));
    draw.beginPath();
    draw.moveTo(-10 * s, 2 * s);
    draw.quadraticCurveTo(-10 * s, -4 * s, 0, -4 * s);
    draw.quadraticCurveTo(10 * s, -4 * s, 10 * s, 2 * s);
    draw.quadraticCurveTo(6 * s, 26 * s, 0, 40 * s);
    draw.quadraticCurveTo(-6 * s, 26 * s, -10 * s, 2 * s);
    draw.fillStyle = fill;
    draw.fill();
    draw.strokeStyle = css(deep);
    draw.lineWidth = 1.6 * s;
    draw.lineCap = 'round';
    for (const [y, w] of [
      [9, 5],
      [17, 4],
      [25, 3],
    ] as const) {
      draw.beginPath();
      draw.moveTo(-w * s, y * s);
      draw.lineTo((w - 2) * s, (y + 1) * s);
      draw.stroke();
    }
    draw.beginPath();
    draw.ellipse(-4.5 * s, 6 * s, 2 * s, 6 * s, 0, 0, Math.PI * 2);
    draw.fillStyle = 'rgba(255, 255, 255, 0.4)';
    draw.fill();
    draw.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A round apple with a stem, a leaf and a shine, drawn once on a canvas (as the tray's apples look). */
function appleTexture(colour: number, stem: number, leaf: number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  const css = (c: number): string => `#${new THREE.Color(c).getHexString()}`;
  if (draw) {
    const s = size / 64;
    draw.save();
    draw.translate(32 * s, 14 * s);
    draw.rotate((12 * Math.PI) / 180);
    draw.fillStyle = css(stem);
    draw.fillRect(-2 * s, -6 * s, 4 * s, 12 * s);
    draw.restore();
    draw.save();
    draw.translate(42 * s, 13 * s);
    draw.rotate((-25 * Math.PI) / 180);
    draw.beginPath();
    draw.ellipse(0, 0, 9 * s, 4.5 * s, 0, 0, Math.PI * 2);
    draw.fillStyle = css(leaf);
    draw.fill();
    draw.restore();
    const deep = new THREE.Color(colour).multiplyScalar(0.72);
    const fill = draw.createLinearGradient(0, 20 * s, 0, 58 * s);
    fill.addColorStop(0, css(colour));
    fill.addColorStop(1, `#${deep.getHexString()}`);
    draw.fillStyle = fill;
    for (const x of [24, 40]) {
      draw.beginPath();
      draw.arc(x * s, 38 * s, 18 * s, 0, Math.PI * 2);
      draw.fill();
    }
    draw.beginPath();
    draw.ellipse(22 * s, 30 * s, 5 * s, 7 * s, (25 * Math.PI) / 180, 0, Math.PI * 2);
    draw.fillStyle = 'rgba(255, 255, 255, 0.45)';
    draw.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A plump water drop, drawn once on a canvas: the picture for "thirsty". */
export function dropTexture(colour: number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  if (draw) {
    const base = new THREE.Color(colour);
    const deep = base.clone().multiplyScalar(0.72);
    // A teardrop: a round bottom, its sides sweeping up to a point.
    const cx = size / 2;
    const cy = size * 0.62;
    const r = size * 0.3;
    draw.beginPath();
    draw.moveTo(cx, size * 0.08);
    draw.bezierCurveTo(cx + r * 0.35, size * 0.26, cx + r, cy - r * 0.55, cx + r, cy);
    draw.arc(cx, cy, r, 0, Math.PI);
    draw.bezierCurveTo(cx - r, cy - r * 0.55, cx - r * 0.35, size * 0.26, cx, size * 0.08);
    draw.closePath();
    const fill = draw.createLinearGradient(0, size * 0.1, 0, size * 0.95);
    fill.addColorStop(0, `#${base.getHexString()}`);
    fill.addColorStop(1, `#${deep.getHexString()}`);
    draw.fillStyle = fill;
    draw.fill();
    draw.lineWidth = size * 0.04;
    draw.strokeStyle = `#${deep.clone().multiplyScalar(0.8).getHexString()}`;
    draw.stroke();
    // A shine, top left.
    draw.beginPath();
    draw.ellipse(cx - r * 0.42, cy - r * 0.2, r * 0.16, r * 0.3, -0.4, 0, Math.PI * 2);
    draw.fillStyle = 'rgba(255, 255, 255, 0.85)';
    draw.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
