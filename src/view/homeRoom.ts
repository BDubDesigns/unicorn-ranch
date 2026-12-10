import * as THREE from 'three';
import type { Home } from '../data';
import { box } from './buildings';
import type { Materials } from './materials';
import { Mirror } from './mirror';
import { Parts } from './parts';
import { instanced, slat, softDot } from './roomKit';

/**
 * Lara's room, drawn (queue item 21): a cosy low-poly bedroom in the barn's family. Soft pink walls
 * over cream painted planks, a honey board floor, beams across the ceiling, a window full of
 * daylight between lilac curtains, rainbow bunting along the back wall, her lilac wardrobe with a
 * heart on top, her bed with a patchwork quilt, a little table with a glowing lamp, a round rug, and
 * the big gold-framed mirror she stands at (the stable's mirror: one piece serves both). The walls,
 * floor and ceiling run on to the front wall behind the camera, with her door in it (it shows in
 * the mirror). Built far off the ranch (`home.at`), so none of the ranch is drawn from in here: the
 * furniture merged into one mesh per colour, the planks and boards each one instanced mesh, the
 * lamp's glow and the daylight unlit (no real lights: they cost nothing). The mirror shows the room
 * and her in it, drawn only while she's in here.
 */
export class HomeRoom {
  readonly group = new THREE.Group();
  /** The mirror's glass (a tap on it goes up to the mirror). */
  readonly glass: THREE.Mesh;
  readonly #home: Home;
  readonly #mirror: Mirror;

  constructor(home: Home, materials: Materials) {
    this.#home = home;
    const [width, height, depth] = home.size;
    const { colours } = home;
    const back = -depth / 2;
    const front = home.front;
    const long = front - back;
    const middle = (front + back) / 2;
    const half = width / 2;
    const parts = new Parts();

    // The shell: floor (under the boards), ceiling, and four walls, each a plain slab without the
    // plush rim (seen edge on, it would glow white).
    const shell = new Parts();
    const thick = 0.12;
    shell.add(box(width + 0.4, 0.1, long + 0.4, 0.02), colours.seam, [0, -0.05, middle]);
    shell.add(box(width + 0.4, thick, long + 0.4, 0.02), colours.ceiling, [
      0,
      height + thick / 2,
      middle,
    ]);
    for (const side of [-1, 1]) {
      shell.add(box(thick, height, long + 0.2, 0.02), colours.wall, [
        side * (half + thick / 2),
        height / 2,
        middle,
      ]);
    }
    for (const z of [back - thick / 2, front + thick / 2]) {
      shell.add(box(width + 0.2, height, thick, 0.02), colours.wall, [0, height / 2, z]);
    }
    for (const mesh of shell.merge(materials, { rim: false })) this.group.add(mesh);

    // Painted planks round the bottom of the walls (every other one a shade darker), under a
    // white rail; the boards underfoot.
    const { planks } = home;
    const tall = planks.wainscot;
    const slats: THREE.Matrix4[] = [];
    const across = Math.ceil(width / planks.wall);
    for (let i = 0; i < across; i++) {
      const x = -half + planks.wall * (i + 0.5);
      for (const [z, out] of [
        [back + 0.02, 1],
        [front - 0.02, -1],
      ] as const) {
        slats.push(slat([x, tall / 2, z + out * 0.01], [planks.wall - planks.seam, tall, 0.04]));
      }
    }
    const along = Math.ceil(long / planks.wall);
    for (const side of [-1, 1]) {
      for (let i = 0; i < along; i++) {
        const z = back + planks.wall * (i + 0.5);
        slats.push(
          slat([side * (half - 0.02), tall / 2, z], [0.04, tall, planks.wall - planks.seam]),
        );
      }
    }
    this.group.add(instanced(slats, materials, colours.plank, colours.plankDark));
    for (const side of [-1, 1]) {
      parts.add(box(0.07, 0.06, long, 0.02), colours.rail, [side * (half - 0.04), tall, middle]);
    }
    for (const z of [back + 0.04, front - 0.04]) {
      parts.add(box(width, 0.06, 0.07, 0.02), colours.rail, [0, tall, z]);
    }
    const boards: THREE.Matrix4[] = [];
    const count = Math.ceil(width / planks.floor);
    for (let i = 0; i < count; i++) {
      const x = -half + planks.floor * (i + 0.5);
      boards.push(slat([x, 0.015, middle], [planks.floor - planks.seam, 0.03, long]));
    }
    this.group.add(instanced(boards, materials, colours.floor, colours.floorDark));

    // Beams across the ceiling.
    const b = home.beams.size;
    for (const z of home.beams.at) {
      parts.add(box(width, b, b, 0.03), colours.beam, [0, height - b / 2, z]);
    }

    // The window in the back wall: daylight in a white frame with a cross of glazing bars, a
    // sill, and a lilac curtain either side on a rod.
    const { window: win } = home;
    const [wx, wy] = win.at;
    const [ww, wh] = win.size;
    const daylight = new THREE.Mesh(
      new THREE.PlaneGeometry(ww, wh),
      new THREE.MeshBasicMaterial({ color: materials.colour(colours.daylight), fog: false }),
    );
    daylight.position.set(wx, wy, back + 0.01);
    this.group.add(daylight);
    const bar = 0.06;
    for (const side of [-1, 1]) {
      parts.add(box(bar, wh + bar * 2, 0.06, 0.02), colours.sill, [
        wx + side * (ww / 2 + bar / 2),
        wy,
        back + 0.04,
      ]);
      parts.add(box(ww + bar * 2, bar, 0.06, 0.02), colours.sill, [
        wx,
        wy + side * (wh / 2 + bar / 2),
        back + 0.04,
      ]);
    }
    parts.add(box(0.035, wh, 0.04, 0.01), colours.sill, [wx, wy, back + 0.035]);
    parts.add(box(ww, 0.035, 0.04, 0.01), colours.sill, [wx, wy, back + 0.035]);
    parts.add(box(ww + 0.3, 0.05, 0.16, 0.02), colours.sill, [wx, wy - wh / 2 - bar, back + 0.08]);
    const drop = wh + 0.32;
    const rodY = wy + wh / 2 + 0.14;
    parts.add(box(ww + win.curtain * 2 + 0.2, 0.035, 0.035, 0.015), colours.beam, [
      wx,
      rodY,
      back + 0.1,
    ]);
    for (const side of [-1, 1]) {
      parts.add(box(win.curtain, drop, 0.07, 0.03), colours.curtain, [
        wx + side * (ww / 2 + win.curtain / 2 - 0.02),
        rodY - drop / 2,
        back + 0.1,
      ]);
    }

    // Bunting along the back wall: little flags in the rainbow's colours on a sagging string.
    const { bunting } = home;
    const from = -half + 0.15;
    const to = half - 0.15;
    const sagAt = (x: number): number => {
      const t = (x - from) / (to - from);
      return bunting.y - bunting.sag * 4 * t * (1 - t);
    };
    const flag = new THREE.Shape();
    flag.moveTo(-bunting.size * 0.5, 0);
    flag.lineTo(bunting.size * 0.5, 0);
    flag.lineTo(0, -bunting.size);
    flag.closePath();
    for (let i = 0; i < bunting.flags; i++) {
      const x = from + ((i + 0.5) * (to - from)) / bunting.flags;
      const key = bunting.colours[i % bunting.colours.length] ?? colours.curtain;
      parts.add(new THREE.ShapeGeometry(flag), key, [x, sagAt(x), back + 0.05]);
    }
    const strings = 12;
    for (let i = 0; i < strings; i++) {
      const x0 = from + (i * (to - from)) / strings;
      const x1 = from + ((i + 1) * (to - from)) / strings;
      const [y0, y1] = [sagAt(x0), sagAt(x1)];
      const length = Math.hypot(x1 - x0, y1 - y0);
      parts.add(
        box(length + 0.01, 0.012, 0.012, 0.005),
        colours.sill,
        [(x0 + x1) / 2, (y0 + y1) / 2, back + 0.05],
        [0, 0, Math.atan2(y1 - y0, x1 - x0)],
      );
    }

    // Her wardrobe against the back wall: a lilac cupboard on little feet, white trim round its
    // two doors, round brass knobs, a white top with a red heart on it.
    const wardrobe = home.wardrobe;
    const [ax, az] = wardrobe.at;
    const [aw, ah, ad] = wardrobe.size;
    const lift = 0.08;
    const bodyH = ah - lift;
    parts.add(box(aw, bodyH, ad, 0.05), colours.wardrobe, [ax, lift + bodyH / 2, az]);
    const face = az + ad / 2;
    for (const side of [-1, 1]) {
      parts.add(box(0.06, 0.06, 0.06, 0.02), colours.beam, [
        ax + side * (aw / 2 - 0.08),
        lift / 2,
        az + ad / 2 - 0.08,
      ]);
      parts.add(box(0.06, 0.06, 0.06, 0.02), colours.beam, [
        ax + side * (aw / 2 - 0.08),
        lift / 2,
        az - ad / 2 + 0.08,
      ]);
      // A door: a raised panel in white trim, and its knob by the middle.
      const doorX = ax + (side * aw) / 4;
      const doorW = aw / 2 - 0.09;
      const doorH = bodyH - 0.3;
      const doorY = lift + 0.1 + doorH / 2;
      parts.add(box(doorW, doorH, 0.03, 0.02), colours.wardrobeTrim, [doorX, doorY, face + 0.005]);
      parts.add(box(doorW - 0.08, doorH - 0.08, 0.03, 0.02), colours.wardrobe, [
        doorX,
        doorY,
        face + 0.02,
      ]);
      const knob = new THREE.SphereGeometry(0.035, 12, 8);
      parts.add(knob, colours.knob, [ax + side * 0.07, doorY, face + 0.05]);
    }
    parts.add(box(aw + 0.08, 0.08, ad + 0.06, 0.03), colours.wardrobeTrim, [ax, ah + 0.03, az]);
    parts.add(heart(wardrobe.heart), colours.heart, [ax, ah + 0.07 + wardrobe.heart * 0.5, az]);

    // Her bed along the left wall: a wooden frame with a taller, rounded headboard at the back,
    // a white mattress, a pink quilt over most of it with pastel patches, and a plump pillow.
    const bed = home.bed;
    const [bx, bz] = bed.at;
    const [bw, bh, bl] = bed.size;
    parts.add(box(bw, bh * 0.5, bl, 0.04), colours.bed, [bx, bh * 0.25 + 0.06, bz]);
    for (const end of [-1, 1]) {
      const z = bz + end * (bl / 2 - 0.04);
      const tallEnd = end < 0 ? bh + 0.32 : bh + 0.14;
      parts.add(box(bw + 0.06, tallEnd, 0.08, 0.04), colours.bed, [bx, tallEnd / 2, z]);
      if (end < 0) {
        const top = new THREE.CylinderGeometry(
          bw / 2 + 0.03,
          bw / 2 + 0.03,
          0.08,
          24,
          1,
          false,
          -Math.PI / 2,
          Math.PI,
        );
        parts.add(top, colours.bed, [bx, tallEnd - 0.02, z], [Math.PI / 2, 0, 0], [1, 1, 0.45]);
      }
    }
    parts.add(box(bw - 0.06, 0.14, bl - 0.16, 0.06), colours.pillow, [bx, bh * 0.5 + 0.12, bz]);
    const quiltL = bl * 0.68;
    const quiltZ = bz + bl / 2 - 0.08 - quiltL / 2;
    parts.add(box(bw + 0.02, 0.08, quiltL, 0.04), colours.quilt, [bx, bh * 0.5 + 0.2, quiltZ]);
    const rows = 3;
    const cols = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r + c) % 2 === 1) continue;
        const key = home.quiltPatches[(r * cols + c) % home.quiltPatches.length] ?? colours.pillow;
        parts.add(box(bw / cols - 0.1, 0.02, quiltL / rows - 0.1, 0.01), key, [
          bx - bw / 2 + (bw / cols) * (c + 0.5),
          bh * 0.5 + 0.245,
          quiltZ - quiltL / 2 + (quiltL / rows) * (r + 0.5),
        ]);
      }
    }
    parts.add(box(bw * 0.7, 0.14, 0.34, 0.07), colours.pillow, [
      bx,
      bh * 0.5 + 0.24,
      bz - bl / 2 + 0.3,
    ]);

    // A little table by the bed with a lamp on it: its shade glows, with a soft halo round it.
    const table = home.table;
    const [tx, tz] = table.at;
    const [tw, th, td] = table.size;
    parts.add(box(tw, 0.05, td, 0.02), colours.bed, [tx, th, tz]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add(box(0.04, th, 0.04, 0.01), colours.bed, [
          tx + sx * (tw / 2 - 0.04),
          th / 2,
          tz + sz * (td / 2 - 0.04),
        ]);
      }
    }
    const lamp = home.lamp;
    parts.add(new THREE.CylinderGeometry(0.06, 0.08, 0.05, 16), colours.wardrobeTrim, [
      tx,
      th + 0.05,
      tz,
    ]);
    parts.add(box(0.025, lamp.size, 0.025, 0.01), colours.wardrobeTrim, [
      tx,
      th + 0.05 + lamp.size / 2,
      tz,
    ]);
    const shadeY = th + 0.08 + lamp.size;
    const glow = new THREE.MeshBasicMaterial({ color: materials.colour(colours.lamp), fog: false });
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(lamp.size * 0.45, lamp.size * 0.7, lamp.size * 0.75, 16),
      glow,
    );
    shade.position.set(tx, shadeY, tz);
    this.group.add(shade);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softDot(),
        color: materials.colour(colours.lamp),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    );
    halo.position.set(tx, shadeY, tz);
    halo.scale.setScalar(lamp.halo);
    this.group.add(halo);

    // A round rag rug in the middle: rings of colour from its edge in, each a little higher.
    const rug = home.rug;
    for (const [i, key] of rug.rings.entries()) {
      const r = rug.radius * (1 - i / rug.rings.length);
      parts.add(new THREE.CylinderGeometry(r, r, 0.02, 40), key, [
        rug.at[0],
        0.035 + i * 0.004,
        rug.at[1],
      ]);
    }

    // Her door in the front wall, the way she came in (it shows in the mirror).
    parts.add(box(0.8, 1.9, 0.06, 0.03), colours.door, [half * 0.35, 0.95, front - 0.05]);
    const doorKnob = new THREE.SphereGeometry(0.04, 12, 8);
    parts.add(doorKnob, colours.knob, [half * 0.35 + 0.28, 0.95, front - 0.1]);

    // The mirror's stand: a post either side of the frame down to the floor, on long feet.
    const look = home.mirror;
    const [mx, my, mz] = look.at;
    const acrossX = Math.cos(look.yaw);
    const acrossZ = -Math.sin(look.yaw);
    const outX = Math.sin(look.yaw);
    const outZ = Math.cos(look.yaw);
    const bottom = my - look.size[1] / 2 - look.frame;
    for (const side of [-1, 1]) {
      const reach = side * (look.size[0] / 2 + look.frame / 2);
      const [px, pz] = [mx + acrossX * reach - outX * 0.03, mz + acrossZ * reach - outZ * 0.03];
      const post = bottom + 0.08;
      parts.add(
        box(0.06, post, 0.06, 0.02),
        look.frameColour,
        [px, post / 2, pz],
        [0, look.yaw, 0],
      );
      parts.add(
        box(0.07, 0.05, home.stand.foot, 0.02),
        look.frameColour,
        [px, 0.025, pz],
        [0, look.yaw, 0],
      );
    }

    for (const mesh of parts.merge(materials)) this.group.add(mesh);
    this.#mirror = new Mirror(look, materials, this.group, home.at);
    this.glass = this.#mirror.glass;
    this.group.position.set(...home.at);
  }

  /** A point in the room's own frame, in the world. */
  point(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [ax, ay, az] = this.#home.at;
    return target.set(ax + x, ay + y, az + z);
  }

  /** A place in the room (x, z in the room's frame), as the ranch's ground takes one. */
  ground(at: readonly [number, number]): [number, number] {
    const [ax, , az] = this.#home.at;
    return [ax + at[0], az + at[1]];
  }

  /** How high the room's floor is in the world. */
  get floor(): number {
    return this.#home.at[1];
  }

  /** Which way (a heading on the ground) she faces, standing at her place, to look into the mirror. */
  get facingMirror(): number {
    const [sx, sz] = this.#home.spot;
    const [mx, , mz] = this.#home.mirror.at;
    return Math.atan2(mx - sx, mz - sz);
  }

  /** Draws her room, and her in it, into the mirror's picture (see `Mirror.reflect`). */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.#mirror.reflect(renderer, scene, 0);
  }
}

/** A plump heart, standing up and facing the room, `size` m across. */
function heart(size: number): THREE.BufferGeometry {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s);
  shape.bezierCurveTo(s * 0.2, -s * 0.55, s, -s * 0.2, s, s * 0.3);
  shape.bezierCurveTo(s, s * 0.85, s * 0.3, s * 1.0, 0, s * 0.55);
  shape.bezierCurveTo(-s * 0.3, s * 1.0, -s, s * 0.85, -s, s * 0.3);
  shape.bezierCurveTo(-s, -s * 0.2, -s * 0.2, -s * 0.55, 0, -s);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.25,
    bevelEnabled: true,
    bevelThickness: size * 0.06,
    bevelSize: size * 0.06,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -size * 0.125);
  return geometry;
}
